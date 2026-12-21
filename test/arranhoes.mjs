// Arranhões: camada no material, sozinha ou por cima de textura. A tinta não pode mudar de cor, o risco tem que aparecer, e tudo vai pro GLB e pro FBX.
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), T = req('three'), Motor = req('../public/motor/bigorna.js');
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x)?.slice(0, 400))) };
const monta = (mt, extra = {}, peca = {}) => { const s = { materiais: { ...extra, t: mt }, partes: [{ nome: 'c', tipo: 'caixa', tamanho: [1, 1, .2], pos: [0, .5, 0], material: 't', ...peca }] }, M = Motor.criar(T), w = M.registerSpecMaterials(s); M.ensureNames(s.partes); const r = M.buildSpec(s); let m; r.root.traverse(q => { if (q.isMesh) m = q.material }); return { M, root: r.root, m, w: w.concat(r.warns) } };
const lin = b => { b /= 255; return b <= .04045 ? b / 12.92 : ((b + .055) / 1.055) ** 2.4 }, cor = h => new T.Color(h).convertSRGBToLinear().toArray();
/* o que o motor de jogo vê em cada pixel: cor do material vezes o mapa */
const pixels = m => { const d = m.map.image.data, b = m.roughnessMap.image.data, r = []; for (let i = 0; i < d.length; i += 4) r.push({ c: m.color.toArray().map((v, k) => v * lin(d[i + k])), a: m.roughness * b[i + 1] / 255, m: m.metalness * b[i + 2] / 255 }); return r };
const perto = (a, b, t = .02) => a.every((v, k) => Math.abs(v - b[k]) < t);

console.log('camada');
{ const tinta = '#2f5d8a', risco = '#b8bcc2', { m, w } = monta({ cor: tinta, rugosidade: .5, metalico: 0, arranhoes: { quantidade: .5, cor: risco, metalico: .9 } }), p = pixels(m), liso = p.filter(q => perto(q.c, cor(tinta))), fundo = p.filter(q => perto(q.c, cor(risco)));
  is(!w.length && m.normalMap, 'monta sem aviso, com relevo', w);
  is(liso.length / p.length > .8 && liso.every(q => q.m < .1 && Math.abs(q.a - .5) < .06), 'a tinta continua na cor, sem virar metal', liso.length / p.length);
  is(fundo.length > 100 && fundo.every(q => q.m > .8 && q.a < .4), 'o risco fundo mostra o metal embaixo', fundo.length) }
{ const luz = q => q.c[0] + q.c[1] + q.c[2], lado = c => { const p = pixels(monta({ cor: c, arranhoes: true }).m), base = cor(c).reduce((a, b) => a + b); return [p.reduce((a, q) => Math.max(a, luz(q)), 0) - base, p.reduce((a, q) => Math.min(a, luz(q)), 9) - base] }, e = lado('#1c1d21'), b = lado('#f4f4f2');
  is(e[0] > .15 && e[1] > -.02, 'em peça escura o risco sai claro', e); is(b[1] < -.5 && b[0] < .03, 'em peça quase branca sai escuro', b) }
{ const n = q => pixels(monta({ cor: '#444444', arranhoes: q }).m).filter(x => !perto(x.c, cor('#444444'), .01)).length, v = [.1, .3, .6, 1].map(n); is(v.every((x, i) => !i || x > v[i - 1] * 1.2), 'mais quantidade, mais risco', v) }
{ const d = s => Buffer.from(monta({ cor: '#444', arranhoes: { semente: s } }).m.map.image.data); is(d(3).equals(d(3)) && !d(3).equals(d(4)), 'mesma semente dá o mesmo desenho, outra muda') }
{ const i = monta({ cor: '#444', arranhoes: 1 }).m.map.image, W = i.width, at = (x, y) => i.data[(y * W + x) * 4]; let borda = 0, meio = 0; for (let y = 0; y < W; y++) { borda += Math.abs(at(0, y) - at(W - 1, y)) + Math.abs(at(y, 0) - at(y, W - 1)); for (let x = 1; x < W; x += 16) meio += (Math.abs(at(x, y) - at(x - 1, y)) + Math.abs(at(y, x) - at(y, x - 1))) / 32 }
  is(borda < meio * 2, 'o desenho emenda nas bordas', [borda, meio]) }

console.log('combinações');
is(!monta({ cor: '#444', arranhoes: 0 }).m.map && !monta({ cor: '#444', arranhoes: false }).m.map, '0 e false desligam');
is(!monta({ base: 'r', arranhoes: false }, { r: { cor: '#444', arranhoes: true } }).m.map && monta({ base: 'r' }, { r: { cor: '#444', arranhoes: true } }).m.map, 'herda da base, e dá pra tirar');
is(!monta({ cor: '#444', arranhoes: 1, relevo: 0 }).m.normalMap, 'relevo 0 tira o relevo do risco');
{ const png = 'data:image/png;base64,' + Buffer.from(Motor.criar(T).pngBytes(2, 2, new Uint8Array(16).fill(255))).toString('base64'); for (const t of ['veio', 'pixel', 'desgaste', png]) { const { m, w } = monta({ cor: '#89512f', textura: t, arranhoes: .5 }, {}, { manchas: true }); is(!w.length && m.map && m.normalMap && m.roughnessMap, 'por cima de ' + t.slice(0, 14) + ', com manchas', w) } }
{ const a = monta({ cor: '#444', arranhoes: 'muito' }), b = monta({ cor: '#444', arranhoes: { cor: 'prata' } }); is(a.w.some(q => /arranhoes/.test(q)) && a.m.map && b.w.some(q => /arranhões/.test(q)), 'valor ruim avisa e não quebra', [a.w, b.w]) }

console.log('arquivo');
{ const { M, root, m } = monta({ cor: '#2f5d8a', arranhoes: { cor: '#b8bcc2', metalico: .9 } }), g = M.toGlb(root, []), u = Buffer.from(g.buffer || g, g.byteOffset || 0, g.byteLength), j = JSON.parse(u.subarray(20, 20 + u.readUInt32LE(12))), q = j.materials[0];
  is(j.textures.length === 3 && q.normalTexture && perto(q.pbrMetallicRoughness.baseColorFactor.slice(0, 3), m.color.toArray(), 1e-6) && q.pbrMetallicRoughness.metallicFactor === .9, 'GLB leva os três mapas e a cor que combina com eles', q);
  is(perto(['r', 'g', 'b'].map(k => m.userData.corLisa[k]), cor('#2f5d8a'), 1e-6), 'FBX, sem textura, leva a cor da tinta e não a do risco', m.userData);
  is(u.length < 900 * 1024, 'um material arranhado pesa menos de 900 KB', u.length) }

console.log('na tela');
{ const puppeteer = (await import('puppeteer-core')).default, b = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] }), g = await b.newPage();
  await g.setViewport({ width: 700, height: 500 }); await g.goto(new URL('../public/index.html', import.meta.url).href, { waitUntil: 'load' });
  /* cor média da tinta na tela */
  const tinta = async mt => { await g.$eval('#specTxt', (e, v) => { e.value = v }, JSON.stringify({ nome: 't', materiais: { m: mt }, partes: [{ nome: 'c', tipo: 'caixa', tamanho: [.5, .3, .3], pos: [0, .15, 0], material: 'm' }] })); await g.$eval('#bApply', x => x.click()); await g.$eval('#tFit', x => x.click()); await g.mouse.move(2, 2); await new Promise(r => setTimeout(r, 1500));
    const d = Motor.criar(T).readPng(new Uint8Array(await g.screenshot()), 4096).rgba; let soma = [0, 0, 0], n = 0; for (let y = 200; y < 300; y++) for (let x = 0; x < 700; x++) { const i = (y * 700 + x) * 4; if (d[i] > d[i + 2] + 50 && d[i] < 240) { n++; for (let k = 0; k < 3; k++) soma[k] += d[i + k] } } return [n, ...soma.map(v => v / n)] };
  const t = { cor: '#a82a20', rugosidade: .45 }, a = await tinta(t), c = await tinta({ ...t, arranhoes: { quantidade: .05, cor: '#b8bcc2', metalico: .9 } }); await b.close();
  is(a[0] > 2000 && c[0] > a[0] * .9 && perto(a.slice(1), c.slice(1), 8), 'risco de metal não faz a tinta em volta refletir', [a, c]) }

console.log(fails ? '\n' + fails + ' falha(s)' : '\nTudo certo'); process.exit(fails ? 1 : 0);
