// Fotos pra conferir: node modelos/gerador_basaltot/ver.mjs saida.png [ficha.png]
// Em cima as 5 vistas (com o recorte da ficha, se vier), embaixo o rosto de perto. A barriga é vista com o bicho virado, senão fica sem luz.
import { M, T, foto, sharp, R } from './base.mjs'; import { readFileSync } from 'node:fs';
const [, , saida = 'basaltot.png', ficha] = process.argv, s = JSON.parse(readFileSync(R + 'modelos/basaltot.spec.json')), w = M.registerSpecMaterials(s); M.ensureNames(s.partes);
const r = M.buildSpec(s), W = 480, H = 300, c = []; r.root.updateMatrixWorld(true); console.log(M.countTris(r.root), 'triângulos', w.concat(r.warns));
const recorte = { lado: [180, 125, 350, 200], frente: [640, 450, 260, 245], tres: [715, 85, 520, 300], topo: [175, 355, 330, 195], baixo: [180, 560, 320, 185] }; // na ficha de 1344 x 756
const perto = [[0, 3, .2], [40, 12, .15], [90, 3, .15]]; for (const [i, [giro, altura, z]] of perto.entries()) c.push({ ...foto(r, { giro, altura, lado: W, lente: 14, ponto: [0, .098, z], raio: .085 }), left: i * W, top: H + W });
for (const [i, [n, giro, altura]] of [['lado', 90, 2], ['frente', 0, 4], ['tres', 38, 20], ['topo', 90, 89], ['baixo', 90, 89]].entries()) {
  if (n === 'baixo') { r.root.rotation.z = Math.PI; r.root.updateMatrixWorld(true) }
  c.push({ ...foto(r, { giro, altura, lado: W, lente: 14 }), left: i * W, top: H });
  if (ficha) { const e = (await sharp(ficha).metadata()).width / 1344, [left, top, width, height] = recorte[n].map(v => Math.round(v * e)); c.push({ input: await sharp(ficha).extract({ left, top, width, height }).resize({ width: W, height: H, fit: 'contain', background: '#f6f1e4' }).png().toBuffer(), left: i * W, top: 0 }) }
}
await sharp({ create: { width: W * 5, height: H + W * 2, channels: 3, background: '#9299a4' } }).composite(c).png().toFile(saida);
