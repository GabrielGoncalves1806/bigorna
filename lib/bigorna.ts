import { deflateSync } from 'node:zlib';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as TRES from 'three';
import Motor from '../public/motor/bigorna.js';
import Guia from '../public/motor/guia.js';
import Validar from '../public/motor/validar.js';
import Vistas from '../public/motor/vistas.js';

// three r128 é UMD: dependendo de quem empacota, vem direto ou em .default
const THREE: any = (TRES as any).default ?? TRES;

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

/** Motor novo a cada pedido: os materiais de uma spec não podem vazar pra outra. */
export function motor() {
  return Motor.criar(THREE);
}

export function montar(spec: Spec) {
  const M = motor();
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
    vistas: (lado?: number) => {
      const f = Vistas.criar(THREE).folha(r.root, lado);
      if (!f) throw new ErroDeSpec('Nenhuma peça foi desenhada, não há o que mostrar.');
      return { quadro_m: f.quadro_m as number, png: M.pngBytes(f.largura, f.altura, f.rgba, (b: Uint8Array) => deflateSync(b)) as Uint8Array };
    },
  };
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

export function guia(): string {
  const G = Guia.criar(motor());
  return `Paleta de materiais: ${G.palText()}.\n\n${G.KIT}\n${G.RULES}\nFormato da spec: {"nome":"...","materiais":{...},"partes":[...]}\n\nPra corrigir um modelo use aplicar_patch com {"mudar":{"grupo/peca":{"campo":valor}},"remover":["peca"],"adicionar":[{"em":"grupo","partes":[...]}]}. null apaga o campo.`;
}

const PASTA = join(process.cwd(), 'exemplos');
export function exemplos() {
  return readdirSync(PASTA).filter((f) => f.endsWith('.spec.json')).sort().map((f) => {
    const texto = readFileSync(join(PASTA, f), 'utf8');
    return { nome: f.replace('.spec.json', ''), texto, spec: JSON.parse(texto) as Spec };
  });
}
