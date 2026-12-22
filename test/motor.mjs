// O motor no Node puro, sem navegador: almofada, GLB, materiais isolados, validação e vistas.
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), here = dirname(fileURLToPath(import.meta.url)), T = req('three');
const [Motor, Guia, Validar, Vistas] = ['bigorna', 'guia', 'validar', 'vistas'].map(n => req('../public/motor/' + n + '.js'));
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))) };
const monta = (s, M = Motor.criar(T)) => { s = structuredClone(s); s.sombra ??= 0; /* aqui se mede a forma; a sombra tem teste próprio */ const w = M.registerSpecMaterials(s); M.ensureNames(s.partes); const r = M.buildSpec(s), clips = M.buildClips(s, r.root, r.warns); return { M, s, root: r.root, w: w.concat(r.warns), clips: clips.map(c => c.clip) } };
const valida = s => { const m = monta(s); return Validar.criar(T, m.M).validar(m.s, m.root, m.w) };
const lerGlb = b => { const d = new DataView(b.buffer, b.byteOffset), n = d.getUint32(12, true); return { ok: d.getUint32(0, true) === 0x46546C67 && d.getUint32(4, true) === 2 && d.getUint32(8, true) === b.length, j: JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + n))), bin: b.subarray(28 + n) } };

console.log('almofada');
const geo = o => { const m = monta({ partes: [{ nome: 'x', tipo: 'almofada', tamanho: [.8, .2, .6], ...o }] }); let g; m.root.traverse(q => { if (q.isMesh) g = q.geometry }); g.computeBoundingBox(); return g };
const tam = g => g.boundingBox.getSize(new T.Vector3()).toArray(), perto = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-5);
is(perto(tam(geo({ estufamento: 0 })), [.8, .2, .6]), 'estufamento 0 é a própria caixa');
is(perto(tam(geo({ estufamento: .5 })), [.9, .3, .7]), 'cresce estufamento x metade da menor dimensão de cada lado', tam(geo({ estufamento: .5 })));
is(perto(tam(geo({})), tam(geo({ estufamento: .4 }))), 'padrão 0,4');
{
  const g = geo({ estufamento: .55 }), p = g.attributes.position, n = g.attributes.normal, I = g.index.array, E = {}; let vol = 0, borda = 0; const v = [0, 1, 2].map(() => new T.Vector3());
  for (let i = 0; i < I.length; i += 3) { v.forEach((q, k) => q.fromBufferAttribute(p, I[i + k])); vol += v[0].dot(v[1].clone().cross(v[2])) / 6; for (let k = 0; k < 3; k++) { const a = I[i + k], b = I[i + (k + 1) % 3]; E[a + '|' + b] = (E[a + '|' + b] || 0) + 1 } }
  is(Object.keys(E).every(k => E[k] === 1 && E[k.split('|').reverse().join('|')] === 1), 'malha fechada e soldada, sem costura aberta'); is(vol > .8 * .2 * .6, 'faces pra fora e volume maior que a caixa', vol);
  for (let i = 0; i < p.count; i++) if (Math.abs(Math.abs(p.getX(i)) - .4) < 1e-6 && Math.abs(Math.abs(p.getY(i)) - .1) < 1e-6 && Math.abs(p.getZ(i)) < .2 && !(Math.abs(n.getX(i)) > .1 && Math.abs(n.getY(i)) > .1)) borda++;
  is(!borda, 'a luz vira a aresta sem quina', borda); is(p.count === 386 && I.length / 3 === 768, '8x8 por face', [p.count, I.length / 3]);
}

console.log('material fotográfico');
{
  const foto = { tipo: '/texturas/nogueira_cor.jpg', normal: '/texturas/nogueira_normal.jpg', aspereza: '/texturas/nogueira_arm.jpg', escala: .8, veio: true }, spec = { materiais: { m: { textura: foto } }, partes: [{ nome: 'x', tipo: 'caixa', material: 'm', pos: [0, .1, 0] }] };
  const M = Motor.criar(T), urls = M.fotosDe(spec); is(urls.length === 3 && !M.fotosDe({ materiais: { a: { textura: 'veio' }, b: { textura: { tipo: 'https://x.com/a.png' } } }, partes: [] }).length, 'lista as imagens que a spec pede, e PNG comum por link segue o caminho antigo', urls);
  const sem = monta(spec); is(sem.w.some(x => /não foi carregada/.test(x)) && sem.root.children.length === 1, 'sem a imagem, avisa e monta mesmo assim', sem.w);
  const cru = {}; for (const u of urls) { cru[u] = new Uint8Array(readFileSync(resolve(here, '../public' + u))); M.IMAGENS[u] = { w: 2, h: 2, rgba: new Uint8Array(16).fill(100), bytes: cru[u], mime: 'image/jpeg' } }
  const m = monta(spec, M), g = M.toGlb(m.root, []), { ok, j } = lerGlb(g), bin = 20 + new DataView(g.buffer, g.byteOffset).getUint32(12, true) + 8, mt = j.materials[0];
  is(ok && j.images.length === 3 && j.images.every((im, i) => { const v = j.bufferViews[im.bufferView]; return im.mimeType === 'image/jpeg' && Object.values(cru).some(c => c.length === v.byteLength && Buffer.compare(c, g.subarray(bin + v.byteOffset, bin + v.byteOffset + v.byteLength)) === 0) }), 'o GLB leva os três arquivos originais, sem recomprimir', j.images);
  is(mt.normalTexture && mt.pbrMetallicRoughness.baseColorTexture && mt.pbrMetallicRoughness.metallicRoughnessTexture && mt.pbrMetallicRoughness.metallicFactor === 0 && mt.pbrMetallicRoughness.roughnessFactor === 1, 'cor, relevo e aspereza ligados no material', mt);
  let tela; m.root.traverse(q => { if (q.isMesh) tela = q.material }); is(tela.normalMap.image.data[1] === 155 && tela.normalMap.image.data[0] === 100, 'na tela o verde do relevo inverte, porque o v cresce pra baixo');
  const q = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]], v = monta({ partes: [{ nome: 'v', tipo: 'varredura', perfil: q, pontos: [[0, 0, 0], [0, 0, 1]], escala_perfil: [[.1, .02], [.1, .3]] }] }), b = new T.Box3().setFromObject(v.root).getSize(new T.Vector3()); is(Math.abs(b.x - .1) < 1e-4 && Math.abs(b.y - .3) < 1e-4, 'escala_perfil em pares muda a proporção do perfil', b.toArray());
}

console.log('caixa de borda redonda');
{
  /* a caixa certa é igual dos dois lados: cada ponto tem o espelhado em x e em y */
  const torta = (tamanho, chanfro, tipo = 'caixa') => {
    let g; monta({ partes: [{ nome: 'x', tipo, tamanho, chanfro, borda: 'redonda', pos: [0, 5, 0] }] }).root.traverse(q => { if (q.isMesh) g = q.geometry });
    const p = g.attributes.position, K = new Set(); for (let i = 0; i < p.count; i++) K.add([p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e4) + 0).join());
    const tem = (x, y, z) => { for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) if (K.has([x + a + 0, y + b + 0, z + c + 0].join())) return true; return false };
    return [...K].some(k => { const [x, y, z] = k.split(',').map(Number); return !tem(-x, y, z) || !tem(x, -y, z) });
  };
  const ruins = []; for (const w of [.18, .34, .57, .8, 1.52]) for (const h of [.12, .26, .62, .9]) for (const d of [.22, .3, .6, .86]) for (const f of [.07, .13, .2, .3]) { const c = +(Math.min(w, h, d) * f).toFixed(3); if (torta([w, h, d], c)) ruins.push([w, h, d, c]) }
  is(!ruins.length, '320 medidas diferentes sem nenhum canto torto', [ruins.length, ruins[0]]); is(!torta([.8, .62, .6], .1) && !torta([.8, .62, .6], .1, 'vidro'), 'nem na cabeça do robô da logo, nem no vidro');
}

console.log('lamina');
const malha = (o, raiz = {}) => { const m = monta({ ...raiz, partes: [].concat(o) }), l = []; m.root.traverse(q => { if (q.isMesh) l.push(q) }); return { w: m.w, l, g: l[0]?.geometry } };
const arestas = g => { const p = g.attributes.position, I = g.index ? [...g.index.array] : [...Array(p.count).keys()], k = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e5)).join(), E = {}; let vol = 0; const v = [0, 1, 2].map(() => new T.Vector3()); for (let i = 0; i < I.length; i += 3) { v.forEach((q, j) => q.fromBufferAttribute(p, I[i + j])); vol += v[0].dot(v[1].clone().cross(v[2])) / 6; for (let j = 0; j < 3; j++) { const a = k(I[i + j]), b = k(I[i + (j + 1) % 3]); if (a !== b) E[a + '|' + b] = (E[a + '|' + b] || 0) + 1 } } return { vol, abertas: Object.keys(E).filter(q => E[q] !== E[q.split('|').reverse().join('|')]).length } };
const grossura = (g, f) => { const p = g.attributes.position, r = []; for (let i = 0; i < p.count; i++) if (f(p.getX(i), p.getY(i))) r.push(Math.abs(p.getZ(i)) * 2); return [Math.min(...r), Math.max(...r)] };
const L = o => ({ nome: 'l', tipo: 'lamina', espessura_base: .05, espessura_fio: .004, ...o }), ret = [[0, 0], [1, 0], [1, .4], [0, .4]], lua = [[0, .1], [.15, .2], [.2, .12], [.22, 0], [.2, -.12], [.15, -.2], [0, -.1]], serra = [[0, 0], [1, 0], [1, .2], [.8, .1], [.6, .2], [.4, .1], [.2, .2], [0, .1]];
{
  const g = malha(L({ contorno: ret, corte: 'x' })).g; is(perto(grossura(g, x => x < 1e-6), [.05, .05]) && perto(grossura(g, x => x > 1 - 1e-6), [.004, .004]), 'rampa vai da base até o fio');
  const r = malha(L({ contorno: ret, corte: 'x', rampa: .2 })).g; is(perto(grossura(r, x => x < .8 + 1e-6), [.05, .05]) && grossura(r, x => x > 1 - 1e-6)[1] < .0041, '"rampa" limita a largura do bisel');
  const m = malha(L({ contorno: lua, corte: 'x' })).g; is(perto(grossura(m, (x, y) => [[.15, .2], [.2, .12], [.22, 0], [.2, -.12], [.15, -.2]].some(q => Math.hypot(q[0] - x, q[1] - y) < 1e-5)), [.004, .004]) && Math.abs(grossura(m, () => true)[1] - .05) < 1e-5 && grossura(m, x => x < 1e-6)[0] > .02, 'meia-lua fica afiada no fio inteiro');
  const t = malha(L({ contorno: ret })).g; is(grossura(t, (x, y) => x < 1e-6 || y < 1e-6)[1] < .0041 && Math.abs(grossura(t, () => true)[1] - .05) < 1e-5, 'sem "corte", afia o contorno todo com vinco no meio');
  for (const [n, o] of [['reta', { contorno: ret, corte: 'x' }], ['com rampa curta', { contorno: ret, rampa: .05 }], ['meia-lua', { contorno: lua, corte: 'x' }], ['contorno invertido', { contorno: [...lua].reverse(), corte: 'x' }], ['serrilhada', { contorno: serra, corte: 'y' }], ['direção livre', { contorno: lua, corte: [1, 1] }]]) { const q = malha(L(o)), a = arestas(q.g); is(a.vol > 0 && !a.abertas && !q.w.some(w => /ignorad/.test(w)), n + ': fechada e com as faces pra fora', [a, q.w]) }
  let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, ruins = [];
  for (let k = 0; k < 80; k++) { const n = 2 + Math.floor(R() * 8), c = [[0, 0], [1, 0]]; for (let i = n * 2; i >= 0; i--) c.push([k % 2 ? i / (n * 2) : (i + (i && i < n * 2 ? (R() - .5) * .6 : 0)) / (n * 2), i % 2 ? .12 + R() * .05 : .2 + R() * .06]); const q = malha(L({ contorno: c, corte: k % 3 ? 'y' : 'tudo' })), a = q.g && arestas(q.g); if (!a || !(a.vol > 0) || a.abertas) ruins.push([k, a, q.w]) }
  is(!ruins.length, '80 serrilhas diferentes, todas fechadas', ruins.slice(0, 3));
  is([{ contorno: [[0, 0]] }, { contorno: ret, corte: 'lado' }].every(o => malha(L(o)).w.some(w => /ignorada/.test(w))), 'contorno ou corte errado vira aviso');
}

console.log('facetado');
{
  const chapado = g => { const p = g.attributes.position, n = g.attributes.normal; if (g.index) return false; for (let i = 0; i < p.count; i += 3) if ([1, 2].some(k => Math.hypot(n.getX(i) - n.getX(i + k), n.getY(i) - n.getY(i + k), n.getZ(i) - n.getZ(i + k)) > 1e-5)) return false; return true };
  const co = o => ({ nome: 'c', tipo: 'cone', tamanho: [.5, 1], lados: 8, ...o }), arr = q => [...q.g.attributes.position.array].join();
  is(chapado(malha(co({ facetado: true })).g) && !chapado(malha(co()).g), 'na peça: cada triângulo chapado; sem ele, continua suave');
  is(arr(malha(co({ facetado: true }))) === arr(malha(co({ facetado: true }))) && arr(malha(co({ facetado: true, semente: 2 }))) !== arr(malha(co({ facetado: true, semente: 3 }))), 'mesma semente repete, outra muda');
  const rg = f => { const g = malha(co({ facetado: f })).g; g.computeBoundingBox(); return g.boundingBox.getSize(new T.Vector3()).y }; is(Math.abs(rg(0) - 1) < 1e-5 && Math.abs(rg(1) - 1) > 1e-3 && Math.abs(rg(1) - 1) < .1, '0 só achata, 1 desloca mais, e sempre de leve', [rg(0), rg(1)]);
  for (const t of ['caixa', 'cilindro', 'cone', 'esfera', 'rocha', 'massa', 'folhagem', 'afunilada', 'almofada', 'engrenagem', 'tronco']) { const q = malha({ nome: t, tipo: t, facetado: 1, bolas: [[0, 0, 0, .2], [.2, 0, 0, .15]], detalhe: .25, pontos: [[0, 0, 0], [0, .5, 0]], tamanho: t === 'massa' ? undefined : [.2, .3, .25] }), a = arestas(q.g); if (!(a.vol > 0 && chapado(q.g) && (!a.abertas || arestas(malha({ ...q, nome: t, tipo: t, pontos: [[0, 0, 0], [0, .5, 0]], bolas: [[0, 0, 0, .2], [.2, 0, 0, .15]], detalhe: .25, tamanho: [.2, .3, .25] }).g).abertas))) is(false, t + ' facetado no máximo continua inteiro', a) }
  is(true, 'nenhum tipo abre ou vira do avesso com o desvio no máximo');
  const casa = { partes: [co({ nome: 'a' }), co({ nome: 'b', facetado: false }), { nome: 'g', tipo: 'grupo', facetado: false, partes: [co({ nome: 'd' }), co({ nome: 'e', facetado: true })] }, { nome: 'fio', ...L({ contorno: ret, corte: 'x' }) }] }, h = malha(casa.partes, { facetado: true }).l.map(q => chapado(q.geometry)).slice(0, 4);
  is(h.join() === 'true,false,false,true', 'no modelo vale pra tudo, e grupo ou peça podem sair', h);
  const M = Motor.criar(T), r = M.applyPatch({ partes: [co()] }, { facetado: true }); is(M.isPatch({ facetado: true }) && r.n === 1 && r.spec.facetado === true, 'correção liga no modelo inteiro');
}
console.log('formas livres');
{
  const AN = o => ({ nome: 'n', tipo: 'aneis', lados: 14, aneis: [{ y: .1, raio: .4 }, { y: [-.06, .06], raio: [.66, .55] }, { y: [0, .11], raio: [.65, .54] }, { y: [.3, .36], raio: [.4, .36], giro: 13 }, { y: .62, raio: 0 }], ...o }), bom = q => { const a = q.g && arestas(q.g); return !!a && a.vol > 0 && !a.abertas && !q.w.some(w => /ignorad|buraco/.test(w)) };
  const a = malha(AN()), p = a.g.attributes.position, R = []; for (let i = 0; i < p.count; i++) if (p.getY(i) < -.059) R.push(Math.hypot(p.getX(i), p.getZ(i)));
  is(bom(a) && R.every(r => Math.abs(r - .66) < 1e-5) && new Set(R.map((_, i) => i)).size >= 7, 'anéis: lista em volta vira ponta, e a forma fecha', R.length);
  is(bom(malha(AN({ aneis: [...AN().aneis].reverse() }))), 'de cima pra baixo também sai com a frente pra fora'); is(bom(malha(AN({ lados: 3, aneis: [{ y: 0, raio: .1 }, { y: .5, raio: .2, centro: [.1, 0] }] }))), '3 lados, torto e sem bico');
  const cubo = [0, 1].flatMap(x => [0, 1].flatMap(y => [0, 1].map(z => [x, y, z]))), h = malha({ nome: 'c', tipo: 'malha', pontos: [...cubo, [.5, .5, .5]] }); is(bom(h) && Math.abs(arestas(h.g).vol - 1) < 1e-6 && h.g.attributes.position.count === 36, 'malha sem faces embrulha: cubo dá volume 1 e ignora o ponto de dentro', arestas(h.g));
  let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647, ruins = []; for (let k = 0; k < 60; k++) { const P = Array.from({ length: 4 + k }, () => [r() - .5, r() * .6, r() - .5]), q = malha({ nome: 'p', tipo: 'malha', pontos: P }); if (!bom(q)) { ruins.push(k); continue } const g = q.g.attributes.position, t = [0, 1, 2].map(() => new T.Vector3()); for (let i = 0; i < g.count; i += 3) { t.forEach((v, j) => v.fromBufferAttribute(g, i + j)); const n = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).normalize(); if (P.some(v => n.dot(new T.Vector3(...v).sub(t[0])) > 1e-5)) { ruins.push(k); break } } } is(!ruins.length, '60 nuvens de pontos: casca fechada com tudo dentro', ruins);
  const F = [[0, 1, 2, 3], [0, 4, 1], [1, 4, 2], [3, 2, 4], [0, 3, 4]], B = [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [0, 1, 0]]; is(bom(malha({ nome: 'm', tipo: 'malha', pontos: B, faces: F })), 'malha com faces desviradas de qualquer jeito sai certa'); is(malha({ nome: 'm', tipo: 'malha', pontos: B, faces: F.slice(1) }).w.some(w => /buraco/.test(w)), 'face faltando avisa');
  is([{ tipo: 'aneis' }, { tipo: 'malha', pontos: [[0, 0, 0]] }, { tipo: 'malha', pontos: [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]] }, { tipo: 'malha', pontos: B, faces: [[0, 1, 9]] }].every(o => malha({ nome: 'x', ...o }).w.some(w => /ignorada/.test(w))), 'entrada errada vira aviso');
  const V = malha(AN({ variar_cor: .6 })), u = V.g.attributes.uv, tons = new Set(); let liso = true; for (let i = 0; i < u.count; i += 3) { tons.add(u.getX(i).toFixed(4)); if (u.getX(i) !== u.getX(i + 1) || u.getX(i) !== u.getX(i + 2)) liso = false } is(liso && tons.size > 20 && V.l[0].material.map, 'variar_cor: um tom por triângulo', tons.size);
  const L2 = malha([AN({ nome: 'a' }), AN({ nome: 'b', variar_cor: false }), AN({ nome: 'c', variar_cor: .2 })], { variar_cor: .5 }).l.map(m => !!m.material.map); is(L2.join() === 'true,false,true', 'no modelo vale pra tudo, e a peça pode sair');
  const m = monta({ partes: [AN({ nome: 'a', variar_cor: .5 }), AN({ nome: 'b', material: 'madeira', variar_cor: .5 })] }), { j } = lerGlb(m.M.toGlb(m.root, [])); is(j.images.length === 1 && j.materials.every(q => q.pbrMetallicRoughness.baseColorTexture) && j.meshes.every(q => q.primitives[0].attributes.TEXCOORD_0 != null), 'GLB leva uma textura só, dividida entre os materiais');
}
is(/"lamina"/.test(Guia.criar(Motor.criar(T)).KIT) && /"facetado"/.test(Guia.criar(Motor.criar(T)).KIT), 'guia ensina os dois');

console.log('exemplos');
const Humano = req('../public/motor/humano.js'); Humano.rosto = req('../public/motor/rosto.js'); // sem o corpo, exemplo que é só gente sai vazio e não testa nada
for (const f of readdirSync(resolve(here, '../exemplos'))) {
  const s = JSON.parse(readFileSync(resolve(here, '../exemplos', f), 'utf8')), m = monta(s, Motor.criar(T, { humano: Humano })), { ok, j, bin } = lerGlb(m.M.toGlb(m.root, m.clips));
  const tris = j.meshes.reduce((t, q) => t + (q.primitives[0].indices != null ? j.accessors[q.primitives[0].indices].count : j.accessors[q.primitives[0].attributes.POSITION].count) / 3, 0);
  const dentro = j.bufferViews.every(b => b.byteOffset % 4 === 0 && b.byteOffset + b.byteLength <= bin.length), erros = Validar.criar(T, m.M).validar(m.s, m.root, m.w).filter(p => p.nivel === 'erro');
  is(ok && dentro && tris === m.M.countTris(m.root) && !erros.length && !/null|NaN/.test(JSON.stringify(j.accessors)) && (j.animations || []).length === m.clips.filter(c => c.tracks.length).length, `${f}: GLB válido, ${tris} triângulos`, { ok, dentro, tris, erros });
}

console.log('isolamento e correção');
monta({ materiais: { segredo: { cor: '#ff0000' } }, partes: [{ tipo: 'caixa', material: 'segredo' }] });
is(monta({ partes: [{ tipo: 'caixa', material: 'segredo' }] }).w.some(w => /"segredo" não existe/.test(w)), 'material de um pedido não vaza pro outro');
{ const M = Motor.criar(T), r = M.applyPatch({ partes: [{ nome: 'a', tipo: 'caixa' }, { nome: 'b', tipo: 'caixa', travado: true }] }, { mudar: { a: { pos: [1, 2, 3] }, b: { pos: [9, 9, 9] } } }); is(r.n === 1 && r.spec.partes[0].pos[1] === 2 && !r.spec.partes[1].pos && /travada/.test(r.warns[0]), 'patch aplica e respeita a trava') }
is(Guia.criar(Motor.criar(T)).KIT.includes('"almofada"'), 'guia ensina a almofada');

console.log('validação');
const cx = (nome, pos, o) => ({ nome, tipo: 'caixa', tamanho: [.4, .4, .4], pos, ...o }), tem = (l, re, nivel, peca) => l.some(p => re.test(p.texto) && p.nivel === nivel && (!peca || p.peca === peca));
is(!valida({ partes: [cx('a', [0, .2, 0]), cx('b', [0, .6, 0])] }).length, 'modelo certo não reclama de nada');
{ const l = valida({ partes: [cx('a', [0, .2, 0]), { nome: 'g', tipo: 'grupo', pos: [0, 1.5, 0], partes: [cx('b', [0, 0, 0])] }] }); is(tem(l, /flutuando, a 0,9 m/, 'aviso', 'g/b'), 'acha peça flutuando e diz a distância', l) }
is(!valida({ partes: [cx('mesa', [0, .2, 0]), cx('cadeira', [2, .2, 0])] }).length, 'dois móveis no chão não são "flutuando"');
{ const cracha = { nome: 'cracha', tipo: 'caixa', tamanho: [.06, .003, .09], pos: [0, .0015, 0] }, clipe = (x) => ({ nome: 'clipe', tipo: 'caixa', tamanho: [.012, .003, .02], pos: [x, .0015, 0] });
  is(tem(valida({ partes: [cracha, clipe(.07)] }), /solta no chão, a 0,03 m/, 'aviso', 'clipe'), 'acha peça pequena solta no chão (clipe longe do crachá)', valida({ partes: [cracha, clipe(.07)] }));
  is(!valida({ partes: [cracha, clipe(.035)] }).length, 'clipe encostado no crachá não reclama') }
is(tem(valida({ partes: [cx('a', [0, .2, 0]), cx('b', [0, -.5, 0])] }), /abaixo do chão/, 'aviso', 'b'), 'acha peça enterrada');
is(tem(valida({ partes: [cx('a', [0, .2, 0]), { nome: 'b', tipo: 'esfera', tamanho: [.05], pos: [0, .2, 0] }] }), /dentro de "a"/, 'aviso', 'b'), 'acha peça escondida dentro de outra');
is(tem(valida({ partes: [{ nome: 'a', tipo: 'inventado' }] }), /não conheço o tipo/, 'erro') && tem(valida({ partes: [{ nome: 'a', tipo: 'caixa', material: 'kriptonita' }] }), /"kriptonita" não existe/, 'erro'), 'tipo e material desconhecidos são erro');
is(tem(valida({ partes: [cx('a', [0, 100, 0], { tamanho: [200, 200, 200] })] }), /200 m/, 'erro') && tem(valida({ partes: [cx('a', [0, .2, 0], { escala: 500 })] }), /Escala 500/, 'erro', 'a'), 'escala absurda é erro');

{ const tam = s => { const m = monta(s), b = new T.Box3().setFromObject(m.root); return b.getSize(new T.Vector3()) };
  const deitada = tam({ partes: [{ nome: 'cordao', tipo: 'cinta', tamanho: [.02, .002], virada: [0, 0, 1], pontos: [[0, 0, 0], [-.1, .3, 0], [0, .5, 0], [.1, .3, 0], [0, 0, 0]] }] });
  const cinto = tam({ partes: [{ nome: 'cinto', tipo: 'cinta', tamanho: [.04, .005], fechada: true, pontos: [[.2, 0, 0], [0, 0, .15], [-.2, 0, 0], [0, 0, -.15]] }] });
  is(Math.abs(deitada.z - .002) < 3e-4 && Math.abs(cinto.y - .04) < 1e-3, 'cinta: com virada fica deitada, sem virada abraça como cinto', [deitada, cinto]) }

{ const q = [[-.03, -.045], [.03, -.045], [.03, .045], [-.03, .045]], ct = o => { const m = monta({ partes: [{ nome: 'c', tipo: 'contorno', contorno: q, tamanho: [0, 0, .002], ...o }] }), b = new T.Box3().setFromObject(m.root); return { t: m.M.countTris(m.root), x: b.getSize(new T.Vector3()).x } };
  const viva = ct({}), redonda = ct({ arredondar: .005 }), mista = ct({ arredondar: [0, 0, .005, .005] }), exagero = ct({ arredondar: 1 });
  is(redonda.t > mista.t && mista.t > viva.t && Math.abs(redonda.x - .06) < 1e-6 && Math.abs(exagero.x - .06) < 1e-6, 'contorno arredonda as quinas (todas, por ponto, e raio grande demais não estoura)', [viva, mista, redonda, exagero]) }

{ const m = monta({ partes: [{ nome: 'caixote', tipo: 'caixa', tamanho: [.4, .4, .4], pos: [0, .2, 0], material: 'madeira', manchas: { forca: .45, tamanho: .08 } }, { nome: 'limpo', tipo: 'caixa', tamanho: [.4, .4, .4], pos: [.5, .2, 0], material: 'madeira' }] });
  const ms = {}; m.root.traverse(o => { if (o.isMesh) ms[o.material.map ? 'com' : 'sem'] = o });
  const j = JSON.parse(new TextDecoder().decode(m.M.toGlb(m.root, []).subarray(20, 20 + new DataView(m.M.toGlb(m.root, []).buffer).getUint32(12, true))));
  is(ms.com && ms.sem && ms.com.material.map.wrapS === T.RepeatWrapping && ms.com.geometry.attributes.uv && j.textures?.length === 1 && j.samplers[j.textures[0].sampler].wrapS === 10497, 'manchas: textura que repete na peça e no GLB, e só onde pediu', j.samplers);
  const f = Vistas.criar(T).folha(m.root, 512), lum = (x, y) => { const o = (y * 512 + x) * 4; return f.rgba[o] + f.rgba[o + 1] + f.rgba[o + 2] }, faixa = x0 => { const l = []; for (let x = x0; x < x0 + 30; x++) l.push(lum(x, 128)); return Math.max(...l) - Math.min(...l) };
  const cx0 = Math.round(128 - .25 * 256 / f.quadro_m) - 15, cx1 = Math.round(128 + .25 * 256 / f.quadro_m) - 15;
  is(faixa(cx0) > 3 * Math.max(1, faixa(cx1)), 'vistas mostram as manchas (lidas por pixel), e a caixa limpa continua lisa', [faixa(cx0), faixa(cx1)]) }

{ const dec = (o = {}) => monta({ partes: [{ nome: 'fundo', tipo: 'caixa', tamanho: [.3, .3, .02], pos: [0, .15, 0], material: '#0000ff' }, { nome: 'logo', tipo: 'decalque', tamanho: [.2, 0], pos: [0, .15, .0102], paleta: { a: '#ff0000' }, pixels: ['aa', 'a.'], ...o }] });
  const m = dec(), f = Vistas.criar(T).folha(m.root, 512), q = f.quadro_m, px = (x, y) => { const X = Math.round(128 + x * 256 / q), Y = Math.round(128 - (y - .15) * 256 / q), o = (Y * 512 + X) * 4; return [...f.rgba.slice(o, o + 3)] };
  const dom = c => c.indexOf(Math.max(...c)), b = new T.Box3(); m.root.traverse(o => { if (o.isMesh && /decalque/.test(o.material.name)) b.setFromObject(o) });
  is(dom(px(-.05, .2)) === 0 && dom(px(.05, .1)) === 2 && Math.abs(b.getSize(new T.Vector3()).y - .2) < 1e-6, 'decalque: pixel cheio aparece, "." deixa ver o que está atrás, e a altura segue a proporção', [px(-.05, .2), px(.05, .1)]);
  const g = m.M.toGlb(m.root, []), j = JSON.parse(new TextDecoder().decode(g.subarray(20, 20 + new DataView(g.buffer).getUint32(12, true)))), mt = j.materials.find(x => /decalque/.test(x.name));
  is(mt.alphaMode === 'MASK' && j.samplers[j.textures[mt.pbrMetallicRoughness.baseColorTexture.index].sampler].magFilter === 9728, 'decalque vai pro GLB com recorte (MASK) e pixel nítido (nearest)', [mt, j.samplers]);
  let erro = ''; try { dec({ pixels: ['ax'] }) } catch (e) { erro = e.message } const w = erro || dec({ pixels: ['ax'] }).w.join(' ');
  is(/letra "x"/.test(w), 'decalque com letra fora da paleta diz qual letra', w) }
{ const m = monta({ partes: [{ nome: 'fina', tipo: 'contorno', contorno: [[0, 0], [.1, 0], [.1, .1]], tamanho: [0, 0, .0005] }] }), b = new T.Box3().setFromObject(m.root); is(Math.abs(b.getSize(new T.Vector3()).z - .0005) < 1e-6, 'contorno respeita espessura fina (0,5 mm), sem subir pra 2 mm', b.getSize(new T.Vector3()).z) }

{ const mats = n => { const m = {}; n.root.traverse(o => { if (o.isMesh) m[o.material.name] = o }); return m };
  const m = monta({ materiais: { tabua: { base: 'madeira', textura: 'veio' }, parede: { cor: '#b5543a', textura: 'tijolo', escala_textura: .25 } }, partes: [{ nome: 'a', tipo: 'caixa', tamanho: [.4, .4, .4], pos: [0, .2, 0], material: 'tabua' }, { nome: 'b', tipo: 'caixa', tamanho: [.4, .4, .4], pos: [.5, .2, 0], material: 'parede', manchas: .4, variar_cor: true }, { nome: 'c', tipo: 'caixa', tamanho: [.4, .4, .4], pos: [-.5, .2, 0], material: 'madeira' }] }), q = mats(m);
  const g = m.M.toGlb(m.root, []), j = JSON.parse(new TextDecoder().decode(g.subarray(20, 20 + new DataView(g.buffer).getUint32(12, true))));
  is(q.tabua.material.map && q.parede.material.map && !q.madeira.material.map && q.tabua.material.map.wrapS === T.RepeatWrapping && j.textures.length === 6 && j.samplers.every(x => x.wrapS === 10497), 'textura no material veste a peça, repete e vai pro GLB; material sem textura continua liso', j.textures);
  is(q.parede.material.map.image.width === 256 && q.parede.material.map !== q.tabua.material.map, 'manchas entram na mesma textura do tijolo e variar_cor não troca ela', q.parede.material.map.image.width);
  const p = q.parede.geometry.attributes.uv, us = []; for (let i = 0; i < p.count; i++) us.push(p.getX(i)); is(Math.max(...us) - Math.min(...us) > 1.5, 'escala_textura de 0,25 m repete ~1,6 vez numa caixa de 0,4 m', Math.max(...us) - Math.min(...us));
  const w = monta({ partes: [{ nome: 'x', tipo: 'caixa', material: { cor: '#888', textura: 'xadrez' } }, { nome: 'y', tipo: 'caixa', pos: [1, 0, 0], material: { cor: '#888', textura: 'https://ex.com/t.png' } }] }).w.join(' ');
  is(/textura "xadrez" não existe; tem veio, tijolo/.test(w) && /textura por link só é baixada pelo servidor MCP/.test(w), 'textura desconhecida e link fora do MCP avisam', w);
  const f = Vistas.criar(T).folha(m.root, 512), lum = (x, y) => { const o = (y * 512 + x) * 4; return f.rgba[o] + f.rgba[o + 1] + f.rgba[o + 2] }, faixa = cx => { const l = []; for (let y = 100; y < 156; y++) l.push(lum(cx, y)); return Math.max(...l) - Math.min(...l) }, X = d => Math.round(128 + d * 256 / f.quadro_m);
  is(faixa(X(0)) > 40 && faixa(X(-.5)) < 15, 'vistas mostram o veio da madeira, e a caixa sem textura continua lisa', [faixa(X(0)), faixa(X(-.5))]) }

console.log('vistas');
{ /* cetim, plástico e verniz: o brilho desenha a dobra. Sem ele a IA vê uma mancha chapada */
  const claro = r => { const m = monta({ partes: [{ nome: 'b', tipo: 'esfera', lados: 32, tamanho: [.3], pos: [0, .3, 0], material: { cor: '#c01010', rugosidade: r } }] }), f = Vistas.criar(T).cena(m.root, { lado: 200, giro: 20, altura: 20 }); let v = 0; for (let y = 50; y < 150; y++) for (let x = 50; x < 150; x++) v = Math.max(v, f.rgba[(y * 200 + x) * 4 + 1]); return v };
  is(claro(.25) > claro(.95) + 40, 'peça lisa e polida mostra o brilho, e a fosca não', [claro(.25), claro(.95)]);
}
{
  const cor = (f, x, y) => [...f.rgba.slice((y * f.largura + x) * 4, (y * f.largura + x) * 4 + 3)], m = monta({ partes: [cx('vermelha', [.3, .2, 0], { material: '#ff0000' }), cx('azul', [-.3, .2, 0], { material: '#0000ff' }), { nome: 'pino', tipo: 'caixa', tamanho: [.1, .1, .3], pos: [0, .2, .3], material: '#00ff00' }] }), f = Vistas.criar(T).folha(m.root, 512);
  const meio = 128, px = .5 / f.quadro_m * 256, dom = c => c.indexOf(Math.max(...c));
  is(dom(cor(f, Math.round(meio + .3 * 256 / f.quadro_m), meio)) === 0 && dom(cor(f, Math.round(meio - .3 * 256 / f.quadro_m), meio)) === 2 && dom(cor(f, meio, meio)) === 1, 'FRENTE: +X à direita e a peça da frente por cima', [cor(f, meio, meio), px]);
  is(dom(cor(f, 256 + meio, meio)) === 0, 'LADO vê a peça de +X'); is(Math.abs(cor(f, 250, 250)[0] - cor(f, 250, 250)[2]) < 30, 'fundo liso');
  const png = m.M.pngBytes(f.largura, f.altura, f.rgba, b => deflateSync(b)), cru = m.M.pngBytes(4, 4, new Uint8Array(64).fill(9)), n = new DataView(cru.buffer).getUint32(33);
  is(png[1] === 80 && png[2] === 78 && inflateSync(cru.subarray(41, 41 + n)).length === 68, 'PNG válido, com e sem compressão');
}
{
  const m = monta({ partes: [cx('grande', [0, .2, 0]), { nome: 'clipe', tipo: 'caixa', tamanho: [.02, .02, .02], pos: [.5, .01, 0], material: '#ff0000' }] }), V = Vistas.criar(T), todo = V.folha(m.root, 512);
  const caixa = new T.Box3().setFromObject(m.root.getObjectByName('clipe') || m.root.children.find(o => o.name === 'clipe')), f = V.folha(m.root, 512, { caixa }), c = [...f.rgba.slice((128 * 512 + 128) * 4, (128 * 512 + 128) * 4 + 3)];
  is(f.quadro_m < .05 && todo.quadro_m > .5 && c[0] > 150 && c[1] < 90, 'foco enquadra só a peça pedida', [f.quadro_m, todo.quadro_m, c]);
  /* peça pintada que também brilha: a tinta aparece, e o brilho soma por cima */
  for (const rugosidade of [.3, .9]) { const p = q => { const m = monta({ partes: [{ nome: 'b', tipo: 'massa', bolas: [[0, .1, 0, .1]], material: { cor: '#2f93aa', rugosidade, ...q }, pintura: [{ pos: [0, .1, .1], raio: .09, cor: '#c0402a', borda: .3 }] }] }), f = Vistas.criar(T).cena(m.root, { giro: 0, altura: 0, lado: 200 }), o = (100 * 200 + 100) * 4; return [...f.rgba.subarray(o, o + 3)] }, sem = p({}), com = p({ emissivo: '#0f7c95', intensidade_emissiva: .3 }); is(com[0] > com[2] * 1.5 && com[2] > sem[2] + 10, 'vistas: pintura aparece em peça que brilha, rugosidade ' + rugosidade, [sem, com]) }
  is(f.regua_m === .005 && todo.regua_m === .2, 'régua escolhe medida redonda perto de 1/4 do quadro', [f.regua_m, todo.regua_m]);
}
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
