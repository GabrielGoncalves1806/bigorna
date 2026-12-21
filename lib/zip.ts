import { CATEGORIAS } from './categorias';

export type Achado = { arquivo: string; spec: any; titulo: string; categoria: string; foto?: Blob };
type Arquivo = { nome: string; dados: Blob };

/** Vale no navegador e no Node: lê o índice do fim do arquivo e descompacta só o que interessa. */
async function abrirZip(zip: File): Promise<Arquivo[]> {
  const v = new DataView(await zip.arrayBuffer()), quer = /\.(json|png)$/i;
  let fim = v.byteLength - 22;
  while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
  if (fim < 0) throw new Error('não é um zip válido');
  const saida: Arquivo[] = [];
  let total = 0;
  let p = v.getUint32(fim + 16, true);
  for (let i = v.getUint16(fim + 10, true); i > 0 && v.getUint32(p, true) === 0x02014b50; i--) {
    const metodo = v.getUint16(p + 10, true), tamanho = v.getUint32(p + 20, true), aberto = v.getUint32(p + 24, true), n = v.getUint16(p + 28, true), local = v.getUint32(p + 42, true);
    const nome = new TextDecoder().decode(new Uint8Array(v.buffer, p + 46, n));
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!quer.test(nome) || nome.includes('__MACOSX')) continue;
    if ((total += aberto) > 60_000_000) throw new Error('aberto, o zip passa de 60 MB');
    const ini = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), cru = new Blob([new Uint8Array(v.buffer, ini, tamanho)]);
    if (metodo !== 0 && metodo !== 8) throw new Error(`o zip usa uma compressão que não leio (${nome})`);
    saida.push({ nome, dados: metodo ? await new Response(cru.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : cru });
  }
  return saida;
}

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const PISTAS: [string, RegExp][] = [
  ['Armas', /espada|escudo|machado|\barco\b|\bfaca|lanca|martelo|adaga|canhao|pistola|rifle/],
  ['Veículos', /carro|barco|navio|drone|aviao|moto|caminhao|trem|nave|empilhadeira|bicicleta|foguete|helicoptero/],
  ['Móveis', /cadeira|mesa|sofa|cama|estante|armario|banco|bancada|poltrona|escrivaninha/],
  ['Natureza', /arvore|planta|flor|girassol|cogumelo|pedra|rocha|cristal|arbusto|cacto|pinheiro/],
  ['Cenário', /casa|cabana|torre|ponte|moinho|poco|fonte|poste|placa|castelo|templo|cerca|igreja|fogueira/],
  ['Personagens', /robo|raposa|gato|cachorro|dragao|homem|mulher|monstro|passaro|urso|peixe|tigre/],
  ['Máquinas', /maquina|motor|gerador|bateria|triturador|turbina|bomba|forno|perfuradora/],
];

/** Título e categoria vêm da spec, se a IA escreveu ("titulo", "categoria"); senão, do nome do arquivo. */
function achar(arquivo: string, spec: any, foto?: Blob): Achado {
  const { titulo, categoria, _salvo, ...resto } = spec, base = arquivo.split('/').pop()!.replace(/(\.spec)?\.json$/i, '').split('__')[0];
  const nome = base.replace(/^\d+[-_ ]+/, '').replace(/[-_]+/g, ' ').trim() || String(spec.nome ?? '');
  return {
    arquivo, spec: resto, foto,
    titulo: String(titulo || nome.charAt(0).toUpperCase() + nome.slice(1)).slice(0, 80),
    categoria: CATEGORIAS.find((c) => simples(c) === simples(String(categoria ?? ''))) ?? PISTAS.find(([, r]) => r.test(simples(nome)))?.[0] ?? 'Objetos',
  };
}

export async function ler(arquivos: File[]): Promise<{ achados: Achado[]; erros: string[] }> {
  const soltos: Arquivo[] = [], erros: string[] = [], achados: Achado[] = [];
  for (const f of arquivos) {
    try {
      if (/\.zip$/i.test(f.name)) soltos.push(...(await abrirZip(f)));
      else if (/\.(json|png)$/i.test(f.name)) soltos.push({ nome: f.name, dados: f });
      else if (/\.glb$/i.test(f.name)) erros.push(`${f.name}: a galeria guarda a spec, não o GLB. Mande o .spec.json dele.`);
    } catch (e) { erros.push(`${f.name}: ${(e as Error).message}`); }
  }
  for (const a of soltos.filter((x) => /\.json$/i.test(x.nome))) {
    try {
      const spec = JSON.parse(await a.dados.text()), base = a.nome.replace(/(\.spec)?\.json$/i, '');
      if (!Array.isArray(spec?.partes) || !spec.partes.length) { erros.push(`${a.nome}: não é uma spec (falta a lista "partes").`); continue; }
      achados.push(achar(a.nome, spec, soltos.find((x) => /\.png$/i.test(x.nome) && x.nome.startsWith(base))?.dados));
    } catch { erros.push(`${a.nome}: o JSON está quebrado.`); }
  }
  if (!achados.length && !erros.length) erros.push('Não achei nenhum .spec.json aí dentro.');
  return { achados: achados.sort((a, b) => a.arquivo.localeCompare(b.arquivo)), erros };
}
