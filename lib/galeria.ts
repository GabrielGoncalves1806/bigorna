import { guardar } from './banco';
import { baixarImagens, ErroDeSpec, lerSpec, montar } from './bigorna';
import { CATEGORIAS } from './categorias';

const LIMITE_SPEC = 4_000_000;
export class JaExiste extends ErroDeSpec {}

const legivel = (nome: string) => { const t = nome.replace(/[_\s]+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };

/** Confere a spec, desenha a capa e guarda. O endereço do modelo sai do título. */
export async function publicar(p: { spec: unknown; titulo?: unknown; categoria?: unknown; substituir?: unknown }) {
  const spec = lerSpec(p.spec), titulo = (typeof p.titulo === 'string' && p.titulo.trim()) || legivel(String(spec.nome ?? ''));
  if (!titulo) throw new ErroDeSpec('Faltou o título do modelo.');
  if (titulo.length > 80) throw new ErroDeSpec('O título passa de 80 letras.');
  const categoria = p.categoria ?? 'Objetos';
  if (!CATEGORIAS.includes(categoria as any)) throw new ErroDeSpec(`Não existe a categoria "${categoria}". Tem: ${CATEGORIAS.join(', ')}.`);
  const texto = JSON.stringify(spec); // antes de montar: a spec guardada mantém os links de imagem
  if (texto.length > LIMITE_SPEC) throw new ErroDeSpec('A spec passa de 4 MB. Troque as imagens embutidas por links.');
  const m = montar(await baixarImagens(structuredClone(spec))), capa = m.capa(), id = m.M.slug(titulo) as string;
  const r = await guardar({ id, titulo, categoria: categoria as string, spec: texto, capa, triangulos: Math.round(m.resumo.triangulos), animado: Object.keys(spec.animacoes ?? {}).length > 0 }, p.substituir === true);
  if (!r) throw new JaExiste(`Já existe um modelo publicado em "${id}". Mande substituir: true pra trocar, ou use outro título.`);
  return { ...r, problemas: m.problemas() };
}
