import { createMcpHandler } from 'mcp-handler';
import { z } from 'zod';
import { comToken } from '../../../lib/auth';
import { listar, pegar, SemBanco } from '../../../lib/banco';
import { baixarImagens, corrigir, ErroDeSpec, exemplos, guia, lerJson, lerReferencia, lerSpec, montar, recursos, TEMAS, textoDaSpec } from '../../../lib/bigorna';
import { CATEGORIAS } from '../../../lib/categorias';
import { publicar } from '../../../lib/galeria';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** A Vercel corta a resposta em 4,5 MB. Base64 cresce um terço; sobra folga pro resto do JSON. */
const LIMITE_B64 = 4_200_000;

const spec = z.union([z.record(z.string(), z.any()), z.string()]).describe('Spec da Bigorna: objeto {"nome","materiais","partes"} ou o mesmo em texto JSON');
/** A spec vem em {"spec": ...}; quem manda a spec solta (com "partes" na raiz) também é atendido, em vez de levar um "Invalid input" sem explicação. */
const daSpec = (a: any) => {
  if (a.spec !== undefined) return a.spec;
  if (a.partes !== undefined) { const { tamanho, incluir_glb, foco, camera, imagem, giro, altura, lente, patch, titulo, categoria, substituir, ...s } = a; return s; }
  throw new ErroDeSpec('Faltou a spec. Mande os argumentos como {"spec": {"nome": "...", "partes": [...]}}; a ferramenta guia mostra o formato da spec.');
};
const texto = (t: unknown) => ({ type: 'text' as const, text: typeof t === 'string' ? t : JSON.stringify(t, null, 1) });

/** Erro do usuário vira resposta que a IA consegue ler e corrigir. */
async function tentar(fn: () => any) {
  try {
    return await fn();
  } catch (e) {
    if (!(e instanceof ErroDeSpec || e instanceof SemBanco)) console.error(e);
    return { isError: true, content: [texto(e instanceof Error ? e.message : String(e))] };
  }
}

const handler = createMcpHandler(
  (server) => {
    server.registerTool('guia', {
      title: 'Guia da Bigorna',
      description: 'Peças, materiais, regras e receita pra escrever uma spec. Leia antes de criar o primeiro modelo, já com o tema do que vai modelar: pessoa, bicho, maquina, construcao, natureza ou objeto. Vale mais de um: samurai com espada é ["pessoa","objeto"].',
      inputSchema: z.object({ tema: z.union([z.enum(TEMAS), z.array(z.enum(TEMAS))]).optional().describe('um tema ou uma lista. "tudo" traz o guia inteiro; sem tema, vem só a base e a lista de temas') }),
      annotations: { readOnlyHint: true },
    }, async (a) => ({ content: [texto(guia([a.tema ?? []].flat()))] }));

    server.registerTool('validar_spec', {
      title: 'Validar spec',
      description: 'Lista problemas de uma spec sem gerar arquivo: tipo ou material desconhecido, peça flutuando, enterrada ou escondida, escala absurda, triângulos demais.',
      inputSchema: z.object({ spec: spec.optional() }).loose(),
      annotations: { readOnlyHint: true },
    }, async (a) => tentar(async () => {
      const m = montar(await baixarImagens(lerSpec(daSpec(a)))), problemas = m.problemas();
      return { content: [texto({ ok: !problemas.some((p) => p.nivel === 'erro'), problemas, resumo: m.resumo })] };
    }));

    server.registerTool('criar_modelo', {
      title: 'Criar modelo',
      description: 'Monta a spec e devolve resumo, problemas e o GLB em base64. Use incluir_glb=false enquanto estiver ajustando, e renderizar_vistas pra ver o resultado.',
      inputSchema: z.object({ spec: spec.optional(), incluir_glb: z.boolean().default(true).describe('false devolve só o resumo e os problemas') }).loose(),
      annotations: { readOnlyHint: true },
    }, async (a) => tentar(async () => {
      const m = montar(await baixarImagens(lerSpec(daSpec(a)))), problemas = m.problemas(), glb = m.glb(), arquivo = `${m.M.slug(m.resumo.nome)}.glb`;
      const b64 = Math.ceil(glb.length / 3) * 4, cabe = b64 <= LIMITE_B64, r: any = { resumo: m.resumo, problemas, glb: { arquivo, bytes: glb.length } };
      if (a.incluir_glb && !cabe) r.glb.aviso = `O GLB daria ${(b64 / 1e6).toFixed(1)} MB em base64 e a resposta aceita até 4,5 MB. Reduza os triângulos ou divida o modelo em partes.`;
      const content: any[] = [texto(r)];
      if (a.incluir_glb && cabe) content.push({ type: 'resource', resource: { uri: `bigorna://modelo/${arquivo}`, mimeType: 'model/gltf-binary', blob: Buffer.from(glb).toString('base64') } });
      return { content };
    }));

    server.registerTool('aplicar_patch', {
      title: 'Aplicar correção',
      description: 'Aplica só o que muda numa spec e devolve a spec corrigida. Endereço de peça dentro de grupo é "grupo/peca". Peça com "travado":true não é alterada.',
      inputSchema: z.object({
        spec: spec.optional(),
        patch: z.union([z.record(z.string(), z.any()), z.string()]).describe('{"mudar":{"funil":{"pos":[0,1.8,0]}},"remover":["cano"],"adicionar":[{"em":"rolo","partes":[...]}]}; null apaga o campo'),
      }).loose(),
      annotations: { readOnlyHint: true },
    }, async (a) => tentar(async () => {
      const r = corrigir(lerSpec(daSpec(a)), lerJson(a.patch, 'O patch'));/* a spec devolvida guarda o link; só a montagem do resumo usa a imagem baixada */
      if (!r.mudancas) throw new ErroDeSpec('Nada foi aplicado. ' + r.avisos.join(' '));
      if (!r.spec.partes.length) throw new ErroDeSpec('A correção removeria todas as peças.');
      const spec = textoDaSpec(r.spec), m = montar(await baixarImagens(structuredClone(r.spec)));
      return { content: [texto({ mudancas: r.mudancas, avisos: r.avisos, resumo: m.resumo, problemas: m.problemas() }), texto(spec)] };
    }));

    server.registerTool('renderizar_vistas', {
      title: 'Renderizar vistas',
      description: 'Imagem 2x2 do modelo (FRENTE, LADO, TOPO, 3/4) pra comparar com a referência e corrigir. As vistas retas trazem uma régua com a medida. Use foco pra enquadrar só uma peça ou grupo (peça pequena perto de outra grande), e camera pra ver do mesmo ângulo da foto de referência ou bem de perto.',
      inputSchema: z.object({
        spec: spec.optional(),
        tamanho: z.number().int().min(256).max(1536).default(1024).describe('lado da imagem em pixels'),
        foco: z.string().optional().describe('endereço da peça ou do grupo a enquadrar, como "cracha" ou "grupo/peca"; o que fica na frente dele é cortado'),
        camera: z.object({ giro: z.number().default(30).describe('graus em volta: 0 = de frente, 90 = do lado +X, 180 = de costas, -90 = do lado -X'), altura: z.number().min(-89).max(89).default(15).describe('graus acima do chão; 90 = de cima'), lente: z.number().min(5).max(90).default(30).describe('graus de abertura; menor achata, maior distorce'), ponto: z.array(z.number()).length(3).optional().describe('[x,y,z] pra olhar de perto, com raio'), raio: z.number().positive().optional().describe('quanto cabe em volta do ponto, em metros') }).optional().describe('uma vista só, deste ângulo, no lugar das quatro'),
      }).loose(),
      annotations: { readOnlyHint: true },
    }, async (a) => tentar(async () => {
      const m = montar(await baixarImagens(lerSpec(daSpec(a))));
      if (a.camera) return { content: [{ type: 'image', data: Buffer.from(m.cena({ ...a.camera, lado: a.tamanho })).toString('base64'), mimeType: 'image/png' }, texto({ resumo: m.resumo, camera: a.camera })] };
      const v = m.vistas(a.tamanho, a.foco);
      return { content: [{ type: 'image', data: Buffer.from(v.png).toString('base64'), mimeType: 'image/png' }, texto({ resumo: m.resumo, quadro_m: v.quadro_m, regua_m: v.regua_m, ...(a.foco ? { foco: a.foco } : {}) })] };
    }));

    server.registerTool('comparar', {
      title: 'Comparar com a foto',
      description: 'Compara o modelo com a foto de referência: acha de que ângulo ela foi tirada, põe foto e modelo lado a lado e mede onde a silhueta não bate, peça por peça, em cm (vermelho = falta no modelo, azul = sobra). Use depois de montar e a cada correção, até as diferenças grandes sumirem. Mede só o contorno: cor e rosto, confira na imagem. Fundo liso ou transparente funciona melhor.',
      inputSchema: z.object({
        spec: spec.optional(),
        imagem: z.string().optional().describe('link https da foto, ou data:image/...;base64,...'),
        giro: z.number().optional().describe('só se o ângulo achado estiver errado: 0 = de frente, 90 = lado +X, 180 = costas'),
        altura: z.number().min(-89).max(89).optional().describe('só se o ângulo achado estiver errado: graus acima do chão'),
        lente: z.number().min(5).max(90).optional(),
      }).loose(),
      annotations: { readOnlyHint: true },
    }, async (a) => tentar(async () => {
      const foto = await lerReferencia(a.imagem), m = montar(await baixarImagens(lerSpec(daSpec(a)))), { png, ...r } = m.comparar(foto, { giro: a.giro, altura: a.altura, lente: a.lente });
      return { content: [{ type: 'image', data: Buffer.from(png).toString('base64'), mimeType: 'image/png' }, texto(r)] };
    }));

    server.registerTool('listar_exemplos', {
      title: 'Listar exemplos',
      description: 'Specs prontas que servem de referência. O campo "usa" diz o que cada uma ensina: abra a que usa os recursos do que você vai modelar.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    }, async () => ({ content: [texto(exemplos().map((e) => ({ nome: e.nome, usa: recursos(e.spec), pecas: e.spec.partes.length, caracteres: e.texto.length, animacoes: Object.keys(e.spec.animacoes ?? {}) })))] }));

    server.registerTool('pegar_exemplo', {
      title: 'Pegar exemplo',
      description: 'Devolve a spec completa de um exemplo.',
      inputSchema: z.object({ nome: z.string() }),
      annotations: { readOnlyHint: true },
    }, async (a) => tentar(() => {
      const l = exemplos(), e = l.find((x) => x.nome === a.nome);
      if (!e) throw new ErroDeSpec(`Não existe o exemplo "${a.nome}". Tem: ${l.map((x) => x.nome).join(', ')}.`);
      return { content: [texto(e.texto)] };
    }));

    server.registerTool('publicar_modelo', {
      title: 'Publicar na galeria',
      description: 'Guarda a spec no banco e põe o modelo na galeria pública do site, com capa gerada sozinha. Publique só quando a pessoa pedir, e depois de conferir em renderizar_vistas.',
      inputSchema: z.object({
        spec: spec.optional(),
        titulo: z.string().max(80).optional().describe('nome que aparece na galeria, como "Baú de madeira"; sem ele, usa o nome da spec'),
        categoria: z.enum(CATEGORIAS).default('Objetos'),
        substituir: z.boolean().default(false).describe('true troca o modelo já publicado com o mesmo título'),
      }).loose(),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false },
    }, async (a) => tentar(async () => ({ content: [texto(await publicar({ spec: daSpec(a), titulo: a.titulo, categoria: a.categoria, substituir: a.substituir }))] })));

    server.registerTool('listar_publicados', {
      title: 'Listar publicados',
      description: 'Modelos da galeria: id, título, categoria, triângulos e se tem animação.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    }, async () => tentar(async () => ({ content: [texto((await listar()).map(({ versao, ...m }) => m))] })));

    server.registerTool('pegar_publicado', {
      title: 'Pegar publicado',
      description: 'Devolve a spec completa de um modelo da galeria, pra continuar a partir dela.',
      inputSchema: z.object({ id: z.string().describe('id que veio em listar_publicados') }),
      annotations: { readOnlyHint: true },
    }, async (a) => tentar(async () => {
      const m = await pegar(a.id);
      if (!m) throw new ErroDeSpec(`Não existe modelo publicado com o id "${a.id}". Veja os ids em listar_publicados.`);
      return { content: [texto(textoDaSpec(JSON.parse(m.spec)))] };
    }));
  },
  { serverInfo: { name: 'bigorna', version: '0.2.0' } },
);

const fechado = comToken(handler);
export { fechado as DELETE, fechado as GET, fechado as POST };
