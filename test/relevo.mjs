// Relevo e brilho da textura: três mapas da mesma receita, pro lado certo na tela, nas vistas do MCP e no GLB recarregado.
import puppeteer from 'puppeteer-core';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url), T = req('three'), [Motor, Vistas] = ['bigorna', 'vistas'].map(n => req('../public/motor/' + n + '.js'));
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x)?.slice(0, 400))) };
const monta = (mt, o) => { const s = { materiais: { t: mt }, partes: [{ nome: 'c', tipo: 'caixa', tamanho: [1, 1, .2], pos: [0, .5, 0], chanfro: 0, material: 't', ...o }] }, M = Motor.criar(T), w = M.registerSpecMaterials(s); M.ensureNames(s.partes); const r = M.buildSpec(s); let m; r.root.traverse(q => { if (q.isMesh) m = q }); return { M, root: r.root, m: m.material, w: w.concat(r.warns) } };
const tij = o => ({ cor: '#b5543a', textura: { tipo: 'tijolo', escala: 1, ...o } });

console.log('mapas');
{ const a = monta({ ...tij(), metalico: .3, rugosidade: .5 }).m; is(a.map && a.normalMap && a.roughnessMap && a.metalness === .3 && a.roughness >= .5, 'cor, relevo e brilho, sem mentir o metal do material', [a.metalness, a.roughness]);
  const fundo = (m, x, y) => { const i = m.image, o = (y * i.width + x) * 4; return [i.data[o], i.data[o + 1], i.data[o + 2]] }; let casa = 0, tot = 0; for (let y = 0; y < 256; y += 3) for (let x = 0; x < 256; x += 3) { const escuro = fundo(a.map, x, y)[0] < 202, aspero = fundo(a.roughnessMap, x, y)[1] > 200; tot++; if (escuro === aspero) casa++ } is(casa / tot > .97, 'o rejunte é escuro e áspero no mesmo lugar', casa / tot);
  is(!monta(tij({ relevo: 0 })).m.normalMap && !monta({ cor: '#888', textura: 'pixel' }).m.normalMap && monta({ cor: '#888', textura: 'veio', relevo: 1 }).m.normalMap, 'relevo 0 desliga, pixel é liso, e dá pra pedir fora do objeto'); }
{ const g = (() => { const q = monta(tij()); return q.M.toGlb(q.root, []) })(), j = JSON.parse(new TextDecoder().decode(g.subarray(20, 20 + new DataView(g.buffer).getUint32(12, true)))), m = j.materials[0]; is(m.normalTexture && m.pbrMetallicRoughness.metallicRoughnessTexture && j.images.length === 3 && g.length < 2e5, 'os três vão no GLB, e ele fica abaixo de 200 KB', [g.length, m]) }

console.log('compressor');
{ const M = Motor.criar(T); let ruim = 0; for (const t of [0, 1, 3, 5000, 131073, 300000]) for (const f of [() => 0, i => (i * 7919 >> 3) & 255, i => 'bigorna '.charCodeAt(i % 8), i => (i >> 9) + (i % 3)]) { const d = new Uint8Array(t).map((_, i) => f(i)); if (Buffer.compare(inflateSync(M.deflar(d)), Buffer.from(d))) ruim++ } const fib = []; for (let i = 0, a = 1, b = 1; i < 23; i++, [a, b] = [b, a + b]) for (let k = 0; k < a; k++) fib.push(i * 11); if (Buffer.compare(inflateSync(M.deflar(Uint8Array.from(fib))), Buffer.from(fib))) ruim++; is(!ruim, 'o zlib abre tudo que ele fecha', ruim);
  for (const [n, f] of [['cinza', i => [i % 251, i % 251, i % 251, 255]], ['rgb', i => [i % 251, i % 13, 9, 255]], ['rgba', i => [i % 251, i % 13, 9, i % 256]]]) { const d = new Uint8Array(40 * 30 * 4); for (let i = 0; i < 1200; i++) d.set(f(i), i * 4); const r = M.readPng(M.pngBytes(40, 30, d)); is(Buffer.compare(Buffer.from(r.rgba), Buffer.from(d)) === 0, 'PNG ' + n + ' volta igual') } }

/* tijolo saliente com luz de cima: a borda de cima de cada tijolo é mais clara que a de baixo */
console.log('lado certo');
{ const linha = rel => { const f = Vistas.criar(T).folha(monta(tij({ relevo: rel })).root, 1024), l = []; for (let y = 60; y < 450; y++) { let q = 0; for (let x = 110; x < 400; x++) { const o = (y * f.largura + x) * 4; q += f.rgba[o] + f.rgba[o + 1] + f.rgba[o + 2] } l.push(q / 290) } return l }, liso = linha(0), rel = linha(1), med = [...liso].sort((a, b) => a - b)[200], dif = liso.map((v, i) => rel[i] - v);
  let certo = 0, n = 0; for (let i = 12; i < liso.length - 12; i++) if (liso[i] < med * .85 && liso[i - 1] >= med * .85) { let k = i; while (liso[k] < med * .85) k++; n++; const m = (a, b) => dif.slice(a, b).reduce((x, y) => x + y, 0) / (b - a); if (m(k, k + 5) > m(i - 5, i) + 10) certo++ } is(n >= 3 && certo === n, 'nas vistas do MCP, a borda de cima do tijolo pega luz e a de baixo faz sombra', [n, certo]) }
{ /* a mesma caixa com poucos triângulos e com milhares tem que dar a mesma imagem: sem correção de perspectiva, a textura quebra na diagonal da face grande */
  const M = Motor.criar(T), q = { materiais: { l: { cor: '#ffffff', textura: { tipo: 'ladrilho', escala: 1, relevo: 0, forca: 1 } } }, partes: [{ nome: 'c', tipo: 'caixa', tamanho: [2, 1, 1], pos: [0, .5, 0], chanfro: 0, material: 'l' }] }; M.registerSpecMaterials(q); const root = M.buildSpec(q).root, foto = () => Vistas.criar(T).folha(root, 1024), a = foto();
  root.traverse(o => { if (!o.isMesh) return; let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; for (let k = 0; k < 4; k++) { const n = new T.BufferGeometry(); for (const nm of Object.keys(g.attributes)) { const at = g.attributes[nm], z = at.itemSize, out = []; for (let i = 0; i < at.count; i += 3) { const v = [0, 1, 2].map(j => [...at.array.slice((i + j) * z, (i + j + 1) * z)]), m = (x, y) => x.map((c, k) => (c + y[k]) / 2), [A, B, C] = v, ab = m(A, B), bc = m(B, C), ca = m(C, A); out.push(...[A, ab, ca, ab, B, bc, ca, bc, C, ab, bc, ca].flat()) } n.setAttribute(nm, new T.Float32BufferAttribute(out, z)) } g = n } o.geometry = g }); const b = foto(); let ruim = 0, tot = 0; for (let y = 540; y < 1000; y++) for (let x = 540; x < 1000; x++) { const o = (y * 1024 + x) * 4; if (b.rgba[o] < 160 && b.rgba[o] > 135) continue; tot++; if (Math.abs(a.rgba[o] - b.rgba[o]) > 40) ruim++ } is(tot > 2e4 && ruim / tot < .01, 'no 3/4 a textura não quebra na diagonal da face', ruim / tot) }
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
try {
  const page = await browser.newPage(); page.on('pageerror', e => is(false, 'erro na página: ' + e.message)); await page.goto(pathToFileURL(resolve(here, '../public/index.html')).href, { waitUntil: 'networkidle0' });
  const r = await page.evaluate(async () => {
    const M = Bigorna.criar(THREE), s = { materiais: { t: { cor: '#b5543a', textura: { tipo: 'tijolo', escala: .6, relevo: 1 } }, v: { base: 'madeira', textura: 'veio', relevo: 1 } }, partes: [{ nome: 'a', tipo: 'caixa', tamanho: [.8, .8, .2], pos: [-.5, .4, 0], rot: [0, 25, 0], material: 't' }, { nome: 'b', tipo: 'cilindro', tamanho: [.3, .8], lados: 32, pos: [.4, .4, 0], material: 't' }, { nome: 'c', tipo: 'caixa', tamanho: [.15, .8, .1], pos: [.9, .4, .1], material: 'v', espelhar: 'x' }] };
    M.registerSpecMaterials(s); M.ensureNames(s.partes); const root = M.buildSpec(s).root, glb = M.toGlb(root, []);
    const volta = await new Promise((ok, no) => new THREE.GLTFLoader().parse(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '', g => ok(g.scene), no));
    const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }); R.setSize(500, 300); R.outputEncoding = THREE.sRGBEncoding; const cam = new THREE.PerspectiveCamera(35, 5 / 3, .1, 20); cam.position.set(.6, 1.2, 2.6); cam.lookAt(0, .4, 0);
    const foto = o => { const c = new THREE.Scene(); c.add(o, new THREE.HemisphereLight(0xffffff, 0x444444, .3)); const l = new THREE.DirectionalLight(0xffffff, 1.2); l.position.set(1, 5, 2); c.add(l); R.render(c, cam); const k = document.createElement('canvas'); k.width = 500; k.height = 300; const x = k.getContext('2d'); x.drawImage(R.domElement, 0, 0, 500, 300); return x.getImageData(0, 0, 500, 300).data };
    const A = foto(root), B = foto(volta); let dif = 0, n = 0; for (let i = 0; i < A.length; i += 4) if (A[i] + A[i + 1] + A[i + 2] > 15) { n++; dif += Math.abs(A[i] - B[i]) }
    /* a mesma foto com o verde do relevo invertido: tem que dar bem diferente, senão a comparação não prova nada */
    root.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.normalScale.set(1, -1) } }); const C = foto(root); let ctrl = 0; for (let i = 0; i < A.length; i += 4) if (A[i] + A[i + 1] + A[i + 2] > 15) ctrl += Math.abs(A[i] - C[i]);
    return { dif: dif / n, ctrl: ctrl / n, n };
  });
  is(r.n > 2e4 && r.dif < 3 && r.ctrl > r.dif * 3, 'o GLB recarregado fica igual ao da página (e invertido ficaria bem diferente)', r);
} finally { await browser.close() }
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
