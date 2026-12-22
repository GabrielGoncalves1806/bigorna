// Bancada: carrega o motor da Bigorna no Node e tira foto de qualquer ângulo
import { createRequire } from 'node:module'; 
export const R = new URL('../../', import.meta.url).pathname, req = createRequire(R + 'x.js'), T = req('three'), sharp = req('sharp'), m = n => req(R + 'public/motor/' + n + '.js');
const H = m('humano'); H.rosto = m('rosto'); export const M = m('bigorna').criar(T, { humano: H }), V = m('vistas').criar(T);
export function monta(s) { s = structuredClone(s); const w = M.registerSpecMaterials(s); M.ensureNames(s.partes); const r = M.buildSpec(s); let h; r.root.traverse(o => { if (o.userData.pontos) h = o }); r.root.updateMatrixWorld(true); return { root: r.root, h, w: w.concat(r.warns).filter(a => !/^Subi/.test(a)), cab: h.matrixWorld.clone().multiply(h.userData.cab?.m ?? new T.Matrix4()) } }
export const foto = (a, o) => { const q = V.cena(a.root, { lado: 700, lente: 10, ...o }); return { input: Buffer.from(q.rgba), raw: { width: q.largura, height: q.altura, channels: 4 } } };
