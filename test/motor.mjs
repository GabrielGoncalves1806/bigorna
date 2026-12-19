// O motor no Node puro, sem navegador: almofada, GLB, materiais isolados, validação e vistas.
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), here = dirname(fileURLToPath(import.meta.url)), T = req('three');
const [Motor, Guia, Validar, Vistas] = ['bigorna', 'guia', 'validar', 'vistas'].map(n => req('../public/motor/' + n + '.js'));
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))) };
const monta = (s, M = Motor.criar(T)) => { s = structuredClone(s); const w = M.registerSpecMaterials(s); M.ensureNames(s.partes); const r = M.buildSpec(s), clips = M.buildClips(s, r.root, r.warns); return { M, s, root: r.root, w: w.concat(r.warns), clips: clips.map(c => c.clip) } };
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

console.log('exemplos');
for (const f of readdirSync(resolve(here, '../exemplos'))) {
  const s = JSON.parse(readFileSync(resolve(here, '../exemplos', f), 'utf8')), m = monta(s), { ok, j, bin } = lerGlb(m.M.toGlb(m.root, m.clips));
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
is(tem(valida({ partes: [cx('a', [0, .2, 0]), cx('b', [0, -.5, 0])] }), /abaixo do chão/, 'aviso', 'b'), 'acha peça enterrada');
is(tem(valida({ partes: [cx('a', [0, .2, 0]), { nome: 'b', tipo: 'esfera', tamanho: [.05], pos: [0, .2, 0] }] }), /dentro de "a"/, 'aviso', 'b'), 'acha peça escondida dentro de outra');
is(tem(valida({ partes: [{ nome: 'a', tipo: 'inventado' }] }), /não conheço o tipo/, 'erro') && tem(valida({ partes: [{ nome: 'a', tipo: 'caixa', material: 'kriptonita' }] }), /"kriptonita" não existe/, 'erro'), 'tipo e material desconhecidos são erro');
is(tem(valida({ partes: [cx('a', [0, 100, 0], { tamanho: [200, 200, 200] })] }), /200 m/, 'erro') && tem(valida({ partes: [cx('a', [0, .2, 0], { escala: 500 })] }), /Escala 500/, 'erro', 'a'), 'escala absurda é erro');

console.log('vistas');
{
  const cor = (f, x, y) => [...f.rgba.slice((y * f.largura + x) * 4, (y * f.largura + x) * 4 + 3)], m = monta({ partes: [cx('vermelha', [.3, .2, 0], { material: '#ff0000' }), cx('azul', [-.3, .2, 0], { material: '#0000ff' }), { nome: 'pino', tipo: 'caixa', tamanho: [.1, .1, .3], pos: [0, .2, .3], material: '#00ff00' }] }), f = Vistas.criar(T).folha(m.root, 512);
  const meio = 128, px = .5 / f.quadro_m * 256, dom = c => c.indexOf(Math.max(...c));
  is(dom(cor(f, Math.round(meio + .3 * 256 / f.quadro_m), meio)) === 0 && dom(cor(f, Math.round(meio - .3 * 256 / f.quadro_m), meio)) === 2 && dom(cor(f, meio, meio)) === 1, 'FRENTE: +X à direita e a peça da frente por cima', [cor(f, meio, meio), px]);
  is(dom(cor(f, 256 + meio, meio)) === 0, 'LADO vê a peça de +X'); is(Math.abs(cor(f, 250, 250)[0] - cor(f, 250, 250)[2]) < 30, 'fundo liso');
  const png = m.M.pngBytes(f.largura, f.altura, f.rgba, b => deflateSync(b)), cru = m.M.pngBytes(4, 4, new Uint8Array(64).fill(9)), n = new DataView(cru.buffer).getUint32(33);
  is(png[1] === 80 && png[2] === 78 && inflateSync(cru.subarray(41, 41 + n)).length === 68, 'PNG válido, com e sem compressão');
}
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
