// Empacota a malha humana do MakeHuman (CC0) em public/motor/humano.js.
// Uso: git clone --depth 1 https://github.com/makehumancommunity/makehuman && node scripts/humano.mjs makehuman/makehuman/data
// Só dados entram aqui (malha, formas, ossos e pesos, todos CC0). O programa do MakeHuman é AGPL e nada do código dele foi usado.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const D = resolve(process.argv[2] ?? '') + '/', saida = resolve(dirname(fileURLToPath(import.meta.url)), '../public/motor/humano.js');
const ESC = 1000, ESF = 300; // passos por decímetro (a malha original é em decímetros): 0,1 mm na malha e 0,33 mm nas formas
const P = [], gr = {}; let g = '';
for (const l of readFileSync(D + '3dobjs/base.obj', 'utf8').split('\n')) { const a = l.trim().split(/\s+/); if (a[0] === 'v') P.push([+a[1], +a[2], +a[3]]); else if (a[0] === 'g') g = a[1]; else if (a[0] === 'f') (gr[g] ??= []).push(a.slice(1).map(q => parseInt(q) - 1)) }
const K = JSON.parse(readFileSync(D + 'rigs/default.mhskel', 'utf8')), WG = JSON.parse(readFileSync(D + 'rigs/default_weights.mhw', 'utf8')).weights;
for (const [n, t] of [['esqueleto', K.license], ['pesos', JSON.parse(readFileSync(D + 'rigs/default_weights.mhw', 'utf8')).license]]) if (t !== 'CC0') throw new Error(n + ' não está em CC0');

/* ossos que ficam; os da face vão pra cabeça, os dedinhos do pé pro dedão */
const fica = n => /^(root|spine0\d|neck0\d|head|jaw|clavicle|shoulder01|upperarm0\d|lowerarm0\d|wrist|metacarpal\d|finger\d-\d|pelvis|upperleg0\d|lowerleg0\d|foot|toe1-1)(\.[LR])?$/.test(n);
const dono = n => { const l = n.slice(-2); if (/^toe/.test(n)) return 'toe1-1' + l; while (!fica(n)) n = K.bones[n].parent; return n };
const ossos = []; const poe = n => { if (ossos.includes(n)) return; let p = K.bones[n].parent; if (p) { p = dono(p); poe(p) } ossos.push(n) }; Object.keys(K.bones).filter(fica).forEach(poe);

/* vértices usados, mais pontos calculados: juntas, olhos e a linha do cílio de cima são médias, então acompanham qualquer forma */
const usa = [...new Set([gr.body, gr['helper-tights'], gr['helper-skirt']].flat(2))].sort((a, b) => a - b), novo = new Map(usa.map((v, i) => [v, i])), extra = {}, medias = [];
const media = (nome, l) => { extra[nome] = usa.length + medias.length; medias.push(l) };
for (const n of ossos) { media(n + '<', K.joints[K.bones[n].head]); media(n + '>', K.joints[K.bones[n].tail]) }
for (const [e, l] of [['e', 'l'], ['d', 'r']]) {
  const o = [...new Set(gr[`helper-${l}-eye`].flat())], c = [0, 1, 2].map(k => o.reduce((a, i) => a + P[i][k], 0) / o.length); media('olho_' + e, o); const z = Math.max(...o.map(i => P[i][2])); media('olhof_' + e, o.filter(i => P[i][2] > z - .012));
  const up = ['1', '2'].map(k => [...new Set(gr[`helper-${l}-eyelashes-${k}`].flat())]).sort((a, b) => b.reduce((q, i) => q + P[i][1], 0) / b.length - a.reduce((q, i) => q + P[i][1], 0) / a.length)[0];
  const raiz = up.map(i => [i, Math.hypot(...P[i].map((v, k) => v - c[k]))]).sort((a, b) => a[1] - b[1]).slice(0, up.length >> 1).map(a => a[0]).sort((a, b) => (P[a][0] - P[b][0]) * (e === 'e' ? 1 : -1)); for (let k = 0; k < 7; k++) media(`cilio_${e}${k}`, [raiz[Math.round(k / 6 * (raiz.length - 1))]]);
}
const todos = v => usa.map(i => v[i] ?? [0, 0, 0]).concat(medias.map(l => [0, 1, 2].map(k => l.reduce((a, i) => a + (v[i]?.[k] ?? 0), 0) / l.length)));

/* formas */
const lista = [];
for (const s of ['male', 'female']) for (const i of ['child', 'young', 'old']) {
  for (const r of ['caucasian', 'african', 'asian']) lista.push([`${{ caucasian: 'c', african: 'a', asian: 'o' }[r]}_${s[0]}_${i[0]}`, `macrodetails/${r}-${s}-${i}`]);
  for (const [k, n] of [['m+', 'maxmuscle-averageweight'], ['m-', 'minmuscle-averageweight'], ['p+', 'averagemuscle-maxweight'], ['p-', 'averagemuscle-minweight']]) lista.push([`${k}_${s[0]}_${i[0]}`, `macrodetails/universal-${s}-${i}-${n}`]);
  lista.push([`i_${s[0]}_${i[0]}`, `macrodetails/proportions/${s}-${i}-averagemuscle-averageweight-idealproportions`]);
}
const par = (n, d, a, b, lados) => { for (const [s, f] of [['-', a], ['+', b]]) lista.push([n + s, lados ? [`${d}/l-${f}`, `${d}/r-${f}`] : `${d}/${f}`]) };
par('olhos', 'eyes', 'eye-scale-decr', 'eye-scale-incr', 1); par('olhos_altura', 'eyes', 'eye-height2-decr', 'eye-height2-incr', 1); par('olhos_canto', 'eyes', 'eye-corner2-down', 'eye-corner2-up', 1);
par('nariz_largura', 'nose', 'nose-scale-horiz-decr', 'nose-scale-horiz-incr'); par('nariz_altura', 'nose', 'nose-scale-vert-decr', 'nose-scale-vert-incr'); par('nariz_fundo', 'nose', 'nose-scale-depth-decr', 'nose-scale-depth-incr'); par('nariz_ponta', 'nose', 'nose-point-down', 'nose-point-up');
par('boca', 'mouth', 'mouth-scale-horiz-decr', 'mouth-scale-horiz-incr'); par('labio_cima', 'mouth', 'mouth-upperlip-volume-decr', 'mouth-upperlip-volume-incr'); par('labio_baixo', 'mouth', 'mouth-lowerlip-volume-decr', 'mouth-lowerlip-volume-incr'); par('boca_canto', 'mouth', 'mouth-angles-down', 'mouth-angles-up');
par('queixo_largura', 'chin', 'chin-width-decr', 'chin-width-incr'); par('queixo_altura', 'chin', 'chin-height-decr', 'chin-height-incr'); par('maxilar', 'chin', 'chin-bones-decr', 'chin-bones-incr'); par('bochecha', 'cheek', 'cheek-volume-decr', 'cheek-volume-incr', 1); par('orelha', 'ears', 'ear-scale-decr', 'ear-scale-incr', 1); par('sobrancelha', 'eyebrows', 'eyebrows-angle-down', 'eyebrows-angle-up');
par('ombros', 'measure', 'measure-shoulder-dist-decr', 'measure-shoulder-dist-incr'); par('cintura', 'measure', 'measure-waist-circ-decr', 'measure-waist-circ-incr'); par('pescoco', 'neck', 'neck-scale-horiz-decr', 'neck-scale-horiz-incr'); par('maos', 'armslegs', 'hand-scale-decr', 'hand-scale-incr', 1); par('pes', 'armslegs', 'foot-scale-decr', 'foot-scale-incr', 1);
lista.push(['v', 'torso/torso-vshape-incr']);

/* bytes: separados em metade baixa e alta, e índice como diferença do anterior, que é o que comprime bem */
const partes = [], i16 = l => { const n = l.length, b = Buffer.alloc(n * 2); l.forEach((v, i) => { v = v & 65535; b[i] = v & 255; b[n + i] = v >> 8 }); partes.push(b) }, dif = l => i16(l.map((v, i) => v - (i ? l[i - 1] : 0))), q = v => Math.round(v * ESC);
const base = todos(P); for (let k = 0; k < 3; k++) dif(base.map(v => q(v[k])));
const cab = { esc: ESC, esf: ESF, nv: base.length, extra, ossos: ossos.map(n => [n, K.bones[n].parent ? ossos.indexOf(dono(K.bones[n].parent)) : -1]), faces: {}, formas: {}, pesos: [] };
for (const [n, f] of [['corpo', gr.body], ['molde', gr['helper-tights']], ['saia', gr['helper-skirt']]]) { const l = f.flatMap(a => (a.length === 3 ? [...a, a[2]] : a).map(v => novo.get(v))); cab.faces[n] = l.length; dif(l) }
let branca;
for (const [n, arq] of lista) {
  const v = {}; for (const a of [].concat(arq)) { const t = readFileSync(D + 'targets/' + a + '.target', 'utf8'); if (!/CC0/.test(t.slice(0, 700))) throw new Error(a + ' não está em CC0'); for (const l of t.split('\n')) { if (!l || l[0] === '#') continue; const c = l.trim().split(/\s+/); const o = v[+c[0]] ??= [0, 0, 0]; for (let k = 0; k < 3; k++) o[k] += +c[k + 1] } }
  let o = todos(v); if (/^c_/.test(n)) branca = o; else if (/^[ao]_/.test(n)) o = o.map((a, i) => a.map((z, k) => z - branca[i][k])); // as outras etnias são gravadas como diferença da primeira
  const I = [], X = [[], [], []]; o.forEach((a, i) => { const r = a.map(z => Math.round(z * ESF)); if (r.some(z => z)) { I.push(i); r.forEach((z, k) => X[k].push(z)) } });
  cab.formas[n] = I.length; if (I.length) { dif(I); X.forEach(dif) }
}
const W = usa.map(() => ({})); for (const n in WG) { const d = ossos.indexOf(dono(n)); for (const [i, w] of WG[n]) if (novo.has(i)) { const o = W[novo.get(i)]; o[d] = (o[d] ?? 0) + w } }
const porOsso = ossos.map(() => []); W.forEach((o, i) => { const l = Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, b) => a + b[1], 0); if (!s) throw new Error('vértice ' + i + ' sem osso'); l.forEach(([d, w]) => { const v = Math.round(w / s * 255); if (v) porOsso[d].push([i, v]) }) });
porOsso.forEach(l => { cab.pesos.push(l.length); if (l.length) { dif(l.map(a => a[0])); partes.push(Buffer.from(l.map(a => a[1]))) } });
const jc = Buffer.from(JSON.stringify(cab)), t = Buffer.alloc(4); t.writeUInt32LE(jc.length); const cru = Buffer.concat([t, jc, ...partes]), z = deflateRawSync(cru, { level: 9 });
writeFileSync(saida, `/* Corpo humano do MakeHuman (hm08), empacotado por scripts/humano.mjs. Malha, formas, ossos e pesos: CC0 1.0, domínio público.
   Copyright antes da liberação (setembro de 2020): Data Collection AB, Joel Palmius e Jonas Hauquier. http://www.makehumancommunity.org */
(function(r,f){if(typeof module==='object'&&module.exports)module.exports=f();else r.BigornaHumano=f()})(typeof self!=='undefined'?self:this,function(){return {bytes:${cru.length},dados:'${z.toString('base64')}'}});
`);
console.log(`${ossos.length} ossos, ${lista.length} formas, ${base.length} pontos; ${(cru.length / 1e6).toFixed(2)} MB cru, ${(z.length / 1e3).toFixed(0)} KB comprimido, ${(z.length * 4 / 3e3).toFixed(0)} KB no arquivo`);
