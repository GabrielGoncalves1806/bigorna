import { deflateSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as TRES from 'three';
import Manifold from 'manifold-3d';
import Motor from '../public/motor/bigorna.js';
import Humano from '../public/motor/humano.js';
import Rosto from '../public/motor/rosto.js';
import Guia from '../public/motor/guia.js';
import Validar from '../public/motor/validar.js';
import Vistas from '../public/motor/vistas.js';
import Comparar from '../public/motor/comparar.js';

// three r128 é UMD: dependendo de quem empacota, vem direto ou em .default
const THREE: any = (TRES as any).default ?? TRES;

/** Biblioteca de sólidos (cortar, unir): carrega uma vez por processo, e depois tudo é síncrono. */
const solidos = await Manifold();
solidos.setup();

/** Câmera livre: giro 0 = frente, 90 = lado +X, 180 = costas. */
export type Camera = { giro?: number; altura?: number; lente?: number; ponto?: number[]; raio?: number };
export type Spec = { nome?: string; partes: any[]; [k: string]: any };
export class ErroDeSpec extends Error {}

/** Aceita objeto ou texto JSON (com ou sem cerca de código em volta). */
export function lerJson(v: unknown, oque: string): any {
  if (v && typeof v === 'object' && !Array.isArray(v)) return structuredClone(v);
  if (typeof v !== 'string') throw new ErroDeSpec(`${oque} precisa ser um objeto JSON.`);
  try {
    return JSON.parse(v.slice(v.indexOf('{'), v.lastIndexOf('}') + 1));
  } catch (e) {
    throw new ErroDeSpec(`${oque} não é um JSON válido: ${(e as Error).message}`);
  }
}

export function lerSpec(v: unknown): Spec {
  const s = lerJson(v, 'A spec');
  if (!Array.isArray(s.partes) || !s.partes.length) throw new ErroDeSpec('A spec precisa da lista "partes" com pelo menos uma peça. Chame a ferramenta guia pra ver o formato.');
  return s;
}

(Humano as any).rosto = Rosto;

/** Motor novo a cada pedido: os materiais de uma spec não podem vazar pra outra. */
export function motor() {
  return Motor.criar(THREE, { manifold: solidos, humano: Humano });
}

/** Fotos já decodificadas de cada spec, deixadas por baixarImagens pra montar usar. */
type Foto = { w: number; h: number; rgba: Uint8Array; bytes: Uint8Array; mime: string };
const FOTOS = new WeakMap<Spec, Record<string, Foto>>();

export function montar(spec: Spec) {
  const M = motor();
  Object.assign(M.IMAGENS, FOTOS.get(spec));
  const avisos: string[] = M.registerSpecMaterials(spec);
  M.ensureNames(spec.partes);
  const r = M.buildSpec(spec);
  const clips = M.buildClips(spec, r.root, r.warns);
  avisos.push(...r.warns);
  const V = Validar.criar(THREE, M);
  return {
    M,
    root: r.root,
    resumo: V.resumo(spec, r.root),
    problemas: () => V.validar(spec, r.root, avisos) as { nivel: 'erro' | 'aviso'; texto: string; peca?: string }[],
    glb: () => M.toGlb(r.root, clips.map((c: any) => c.clip).filter((c: any) => c.tracks.length)) as Uint8Array,
    capa: (lado = 640) => {
      const c = Vistas.criar(THREE).capa(r.root, lado);
      if (!c) throw new ErroDeSpec('Nenhuma peça foi desenhada, não há o que mostrar.');
      return M.pngBytes(c.largura, c.altura, c.rgba, (b: Uint8Array) => deflateSync(b)) as Uint8Array;
    },
    cena: (o: Camera & { lado?: number }) => {
      const f = Vistas.criar(THREE).cena(r.root, o);
      if (!f) throw new ErroDeSpec('Nenhuma peça foi desenhada, não há o que mostrar.');
      return M.pngBytes(f.largura, f.altura, f.rgba, (b: Uint8Array) => deflateSync(b)) as Uint8Array;
    },
    comparar: (foto: Referencia, o: Camera = {}) => {
      const C = Comparar.criar(THREE, Vistas.criar(THREE)), nome = (k: string) => { const n = M.nodeRef(spec, k.split('.').map(Number))?.n; return n && M.addrOf(spec, n); }, c = C.comparar(r.root, foto, { ...o, nome });
      if (!c) throw new ErroDeSpec('Nenhuma peça foi desenhada, não há o que comparar.');
      return { leia: C.texto(c) as string, semelhanca: c.semelhanca as number | null, camera: c.camera, diferencas: c.diferencas.map(({ caixa, ...d }: any) => d), png: M.pngBytes(c.largura, c.altura, c.rgba, (b: Uint8Array) => deflateSync(b)) as Uint8Array };
    },
    vistas: (lado?: number, foco?: string) => {
      const f = Vistas.criar(THREE).folha(r.root, lado, foco ? { caixa: caixaDe(M, spec, r.root, foco) } : undefined);
      if (!f) throw new ErroDeSpec('Nenhuma peça foi desenhada, não há o que mostrar.');
      return { quadro_m: f.quadro_m as number, regua_m: f.regua_m as number, png: M.pngBytes(f.largura, f.altura, f.rgba, (b: Uint8Array) => deflateSync(b)) as Uint8Array };
    },
  };
}

/** Caixa no mundo de uma peça ou grupo pelo endereço ("grupo/peca"), com cópias de repetir e espelhar. */
function caixaDe(M: any, spec: Spec, root: any, foco: string) {
  const alvo = foco.replace(/^\/+|\/+$/g, ''), caixa = new THREE.Box3(), nomes = new Set<string>();
  root.updateMatrixWorld(true);
  root.traverse((o: any) => {
    if (o.userData.pkey == null) return;
    const n = M.nodeRef(spec, o.userData.pkey.split('.').map(Number)).n, end = n && M.addrOf(spec, n);
    if (!end) return;
    nomes.add(end.split('/')[0]);
    if (n.tipo !== 'grupo' && (end === alvo || end.startsWith(alvo + '/'))) caixa.union(new THREE.Box3().setFromObject(o));
  });
  if (caixa.isEmpty()) throw new ErroDeSpec(`Não achei "${foco}" pra enquadrar. Use o endereço da peça ou do grupo, como "grupo/peca". No primeiro nível tem: ${[...nomes].join(', ')}.`);
  return caixa;
}

/** Decalque com "imagem" por link: o servidor baixa o PNG e põe no lugar como data URL (o motor só lê bytes que já estão na spec). */
const LIMITE_IMAGEM = 4_000_000;
const LIMITE_FOTO = 12_000_000;
const daCasa = new Map<string, Promise<Foto>>();

/** Mapa de material fotográfico. O arquivo original vai pro GLB; pra desenhar as vistas basta 1024. */
async function lerFoto(url: string): Promise<Foto> {
  let bytes: Uint8Array;
  if (url.startsWith('/')) {
    if (!/^\/texturas\/[\w-]+\.(jpg|png|webp)$/.test(url)) throw new ErroDeSpec(`Não existe a textura ${url}. Use uma de /texturas/ ou um link https.`);
    bytes = await readFile(join(process.cwd(), 'public', 'texturas', url.slice(10))).catch(() => { throw new ErroDeSpec(`Não existe a textura ${url}.`); });
  } else {
    const r = await fetch(url, { signal: AbortSignal.timeout(15_000) }).catch(() => { throw new ErroDeSpec(`Não consegui baixar a textura ${url}.`); });
    if (!r.ok) throw new ErroDeSpec(`A textura ${url} respondeu ${r.status}.`);
    if (Number(r.headers.get('content-length')) > LIMITE_FOTO) throw new ErroDeSpec(`A textura ${url} passa de 12 MB.`);
    bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > LIMITE_FOTO) throw new ErroDeSpec(`A textura ${url} passa de 12 MB.`);
  }
  try {
    const { format } = await sharp(bytes).metadata();
    if (format !== 'jpeg' && format !== 'png') bytes = await sharp(bytes).jpeg({ quality: 92 }).toBuffer(); // o glTF puro só leva JPG e PNG
    const { data, info } = await sharp(bytes).resize(1024, 1024, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { w: info.width, h: info.height, rgba: new Uint8Array(data), bytes: new Uint8Array(bytes), mime: format === 'png' ? 'image/png' : 'image/jpeg' };
  } catch {
    throw new ErroDeSpec(`A textura ${url} não é uma imagem que dê pra ler.`);
  }
}

/** Foto de referência, por link ou data URL, em pixels. Qualquer formato que o sharp leia. */
export type Referencia = { w: number; h: number; rgba: Uint8Array };
export async function lerReferencia(v: unknown): Promise<Referencia> {
  const s = typeof v === 'string' ? v.trim() : '';
  let bytes: Uint8Array;
  if (/^data:image\//i.test(s)) bytes = Buffer.from(s.slice(s.indexOf(',') + 1), 'base64');
  else if (/^https?:\/\//i.test(s)) {
    const r = await fetch(s, { signal: AbortSignal.timeout(15_000) }).catch(() => { throw new ErroDeSpec(`Não consegui baixar a imagem ${s}.`); });
    if (!r.ok) throw new ErroDeSpec(`A imagem ${s} respondeu ${r.status}.`);
    if (Number(r.headers.get('content-length')) > LIMITE_FOTO) throw new ErroDeSpec(`A imagem ${s} passa de 12 MB.`);
    bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > LIMITE_FOTO) throw new ErroDeSpec(`A imagem ${s} passa de 12 MB.`);
  } else throw new ErroDeSpec('Faltou a "imagem": mande o link https da foto ou "data:image/...;base64,...". Sem link, use renderizar_vistas com "camera" no ângulo da foto e compare no olho.');
  try {
    const { data, info } = await sharp(bytes).rotate().resize(900, 900, { fit: 'inside', withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { w: info.width, h: info.height, rgba: new Uint8Array(data) };
  } catch {
    throw new ErroDeSpec('Não consegui ler a imagem. Mande um PNG, JPG ou WebP.');
  }
}

export async function baixarImagens(spec: Spec): Promise<Spec> {
  const M = motor(), urls: string[] = M.fotosDe(spec);
  if (urls.length > 24) throw new ErroDeSpec('São mais de 24 imagens de textura. Repita os materiais.');
  if (urls.length) FOTOS.set(spec, Object.fromEntries(await Promise.all(urls.map(async (u) => {
    if (!u.startsWith('/')) return [u, await lerFoto(u)];
    if (!daCasa.has(u)) { const p = lerFoto(u); daCasa.set(u, p); p.catch(() => daCasa.delete(u)); }
    return [u, await daCasa.get(u)];
  }))));
  const foto = new Set(urls);
  const pegos = new Map<string, Promise<string>>();
  const baixa = async (url: string, peca: string) => {
    let r: Response;
    try {
      r = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: 'follow' });
    } catch (e) {
      throw new ErroDeSpec(`Imagem de "${peca}": não consegui baixar ${url} (${(e as Error).name === 'TimeoutError' ? 'demorou mais de 10 s' : (e as Error).message}).`);
    }
    if (!r.ok) throw new ErroDeSpec(`Imagem de "${peca}": o link ${url} respondeu ${r.status}.`);
    if (Number(r.headers.get('content-length')) > LIMITE_IMAGEM) throw new ErroDeSpec(`Imagem de "${peca}": a imagem passa de 4 MB.`);
    const b = new Uint8Array(await r.arrayBuffer());
    if (b.length > LIMITE_IMAGEM) throw new ErroDeSpec(`Imagem de "${peca}": a imagem passa de 4 MB.`);
    try { motor().readPng(b, 8); } catch (e) { throw new ErroDeSpec(`Imagem de "${peca}": ${(e as Error).message}.`); }
    return 'data:image/png;base64,' + Buffer.from(b).toString('base64');
  };
  const anda = async (l: any[]) => {
    for (const p of l ?? []) {
      if (!p || typeof p !== 'object') continue;
      if (p.tipo === 'grupo') await anda(p.partes);
      else if (p.tipo === 'decalque' && typeof p.imagem === 'string' && /^https?:\/\//i.test(p.imagem.trim())) {
        const url = p.imagem.trim();
        if (!pegos.has(url)) pegos.set(url, baixa(url, p.nome ?? 'decalque'));
        p.imagem = await pegos.get(url);
      }
    }
  };
  await anda(spec.partes);
  /* textura de material por link: em "materiais" e no material escrito dentro da peça */
  const mat = async (m: any, nome: string) => {
    if (!m || typeof m !== 'object' || !m.textura) return;
    /* "textura": "https://..." ou "textura": {"tipo": "https://...", ...} */
    const [dono, campo] = typeof m.textura === 'object' ? [m.textura, 'tipo'] : [m, 'textura'];
    if (typeof dono[campo] !== 'string' || !/^https?:\/\//i.test(dono[campo].trim())) return;
    const url = dono[campo].trim();
    if (foto.has(url)) return;
    if (!pegos.has(url)) pegos.set(url, baixa(url, nome));
    dono[campo] = await pegos.get(url);
  };
  for (const [k, m] of Object.entries(spec.materiais ?? {})) await mat(m, `material ${k}`);
  const porPeca = async (l: any[]) => { for (const p of l ?? []) { if (!p || typeof p !== 'object') continue; await mat(p.material, p.nome ?? 'peça'); if (p.tipo === 'grupo') { await porPeca(p.partes); } for (const c of [p.cortar, p.intersectar]) if (c) await porPeca([c].flat());  } };
  await porPeca(spec.partes);
  return spec;
}

export function corrigir(spec: Spec, patch: any) {
  const M = motor();
  if (!M.isPatch(patch)) throw new ErroDeSpec('O patch precisa de "mudar", "remover", "adicionar", "materiais" ou "animacoes".');
  const r = M.applyPatch(spec, patch);
  return { spec: r.spec as Spec, mudancas: r.n as number, avisos: r.warns as string[] };
}

export function textoDaSpec(spec: Spec): string {
  return motor().fmtSpec(spec);
}

/** Temas do guia, na ordem de guia/base.md. "tudo" é o guia inteiro. */
export const TEMAS: string[] = [...Guia.TEMAS.map((t: { id: string }) => t.id), 'tudo'];

/** Sem tema, só a base e a lista de temas. */
export function guia(temas: string[] = []): string {
  const G = Guia.criar(motor());
  return `${temas.length ? G.manual(temas) : G.apresenta()}\nFormato da spec: {"nome":"...","materiais":{...},"partes":[...]}\n\nPra corrigir um modelo use aplicar_patch com {"mudar":{"grupo/peca":{"campo":valor}},"remover":["peca"],"adicionar":[{"em":"grupo","partes":[...]}]}. null apaga o campo.`;
}

/** O que um exemplo ensina: operadores e texturas que ele usa, pra IA escolher qual abrir. */
const OPERADORES = ['pelo', 'tufos', 'pintura', 'cortar', 'intersectar', 'unir', 'distribuir', 'deformar', 'voxelizar', 'subtrair', 'repetir', 'espelhar', 'facetado', 'variar_cor', 'manchas'];
export function recursos(spec: Spec): string[] {
  const r = new Set<string>();
  const anda = (l: any) => {
    for (const p of [l ?? []].flat()) {
      if (!p || typeof p !== 'object') continue;
      for (const k of OPERADORES) if (p[k]) r.add(k);
      if (['varredura', 'massa', 'humano', 'pano', 'decalque', 'rachada', 'aneis', 'lamina'].includes(p.tipo)) r.add(p.tipo);
      for (const k of ['partes', 'cortar', 'intersectar']) anda(p[k]);
    }
  };
  anda([spec, ...spec.partes]);
  if (Object.values(spec.materiais ?? {}).some((m: any) => m?.textura)) r.add('textura');
  if (Object.values(spec.materiais ?? {}).some((m: any) => m?.arranhoes)) r.add('arranhoes');
  if (Object.keys(spec.animacoes ?? {}).length) r.add('animacoes');
  return [...r];
}

const PASTA = join(process.cwd(), 'exemplos');
export function exemplos() {
  return readdirSync(PASTA).filter((f) => f.endsWith('.spec.json')).sort().map((f) => {
    const texto = readFileSync(join(PASTA, f), 'utf8');
    return { nome: f.replace('.spec.json', ''), texto, spec: JSON.parse(texto) as Spec };
  });
}
