// Empacota o rosto anime do VRoid (HairSample_Male, CC0) em public/motor/rosto.js.
// Uso: node scripts/rosto.mjs HairSample_Male.vrm   (de https://github.com/madjin/vrm-samples, pasta vroid/beta)
// Só serve modelo com licenseName "CC0" escrito no próprio arquivo: os AvatarSample_A/B/C têm outra licença e o script recusa.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
const b = readFileSync(process.argv[2]), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), B = b.subarray(28 + n), meta = j.extensions.VRM.meta;
if (meta.licenseName !== 'CC0' || meta.commercialUssageName !== 'Allow') throw new Error('Este modelo não é CC0: ' + meta.licenseName);
const TAM = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }, LE = { 5121: 'readUInt8', 5123: 'readUInt16LE', 5125: 'readUInt32LE', 5126: 'readFloatLE' }, K = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const acc = i => { const a = j.accessors[i], k = K[a.type], s = TAM[a.componentType], v = j.bufferViews[a.bufferView]; if (!v) return Array.from({ length: a.count }, () => Array(k).fill(0)); const o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), st = v.byteStride ?? k * s; return Array.from({ length: a.count }, (_, q) => Array.from({ length: k }, (_, c) => B[LE[a.componentType]](o + q * st + c * s))) };
const face = j.meshes.find(m => m.name.startsWith('Face')), nomes = (face.primitives[0].extras ?? face.extras).targetNames.map(s => s.split('Fcl_')[1]), usa = nomes.map((s, i) => [s, i]).filter(([s]) => !s.startsWith('ALL_'));
const QX = 1.4965, ESC = 60000, partes = [], cab = { esc: ESC, partes: {}, alvos: usa.map(a => a[0]), img: {} }, i16 = l => { const m = l.length, o = Buffer.alloc(m * 2); l.forEach((v, i) => { v &= 65535; o[i] = v & 255; o[m + i] = v >> 8 }); partes.push(o) }, dif = l => i16(l.map((v, i) => v - (i ? l[i - 1] : 0)));
const pega = (re, k = 0) => face.primitives.filter(p => re.test(j.materials[p.material].name))[k];
for (const [nome, ps, uv] of [['pele', [pega(/Face_00_SKIN/, 0), pega(/Face_00_SKIN/, 1)], 0], ['branco', [pega(/EyeWhite/)], 0], ['iris', [pega(/EyeIris/)], 1], ['linha', [pega(/Eyeline/)], 1], ['cilio', [pega(/Eyelash/)], 1], ['boca', [pega(/FaceMouth/)], 1], ['sobr', [pega(/FaceBrow/)], 0]]) {
  const V = [], U = [], I = [], D = usa.map(() => []), mp = new Map();
  for (const p of ps) { const P = acc(p.attributes.POSITION), T = acc(p.attributes.TEXCOORD_0), A = usa.map(([, i]) => acc(p.targets[i].POSITION)); for (const [o] of acc(p.indices)) { const c = P[o].map(v => Math.round(v * 2e5)).join() + (uv ? '|' + T[o].map(v => Math.round(v * 4e3)).join() : ''); if (!mp.has(c)) { mp.set(c, V.length); V.push([-P[o][0], P[o][1] - QX, -P[o][2]]); U.push(T[o]); A.forEach((a, k) => D[k].push([-a[o][0], a[o][1], -a[o][2]])) } I.push(mp.get(c)) } }
  const q = v => Math.round(v * ESC); for (let k = 0; k < 3; k++) dif(V.map(v => q(v[k]))); if (uv) for (let k = 0; k < 2; k++) dif(U.map(v => Math.round(v[k] * 20000))); dif(I);
  const al = D.map(d => { const ix = [], X = [[], [], []]; d.forEach((v, i) => { const r = v.map(q); if (r.some(z => Math.abs(z) > 2)) { ix.push(i); r.forEach((z, k) => X[k].push(z)) } }); if (ix.length) { dif(ix); X.forEach(dif) } return ix.length });
  cab.partes[nome] = { n: V.length, t: I.length, uv, al };
}
for (const [nome, re, w, h] of [['linha', /Eyeline/, 512, 128], ['cilio', /Eyelash/, 256, 128], ['boca', /FaceMouth/, 128, 128]]) { const v = j.bufferViews[j.images[j.textures[j.materials[pega(re).material].pbrMetallicRoughness.baseColorTexture.index].source].bufferView], o = v.byteOffset ?? 0, png = await sharp(B.subarray(o, o + v.byteLength)).ensureAlpha().resize(w, h, { fit: 'fill' }).png({ palette: true, compressionLevel: 9 }).toBuffer(); cab.img[nome] = png.length; partes.push(png) }
const jc = Buffer.from(JSON.stringify(cab)), t = Buffer.alloc(4); t.writeUInt32LE(jc.length); const cru = Buffer.concat([t, jc, ...partes]), z = deflateRawSync(cru, { level: 9 });
writeFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../public/motor/rosto.js'), `/* Rosto anime: malha e expressões do modelo HairSample_Male, do VRoid Studio (pixiv), CC0 1.0. Empacotado por scripts/rosto.mjs. */
(function(r,f){if(typeof module==='object'&&module.exports)module.exports=f();else r.BigornaRosto=f()})(typeof self!=='undefined'?self:this,function(){return {bytes:${cru.length},dados:'${z.toString('base64')}'}});
`);
console.log(cab.partes, cab.alvos.join(' '), (z.length / 1e3 | 0) + ' KB');
