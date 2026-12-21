// Leitura de PNG do decalque ("imagem"): todos os tipos de cor e filtros, comparada com o decodificador do Chrome.
import puppeteer from 'puppeteer-core';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url), T = req('three'), M = req('../public/motor/bigorna.js').criar(T);
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x)?.slice(0, 300))) };

/* Codificador de teste: amostras cruas -> PNG, com o filtro escolhido por linha */
function chunk(tipo, d) { const t = new Uint8Array(12 + d.length), v = new DataView(t.buffer); v.setUint32(0, d.length); for (let i = 0; i < 4; i++) t[4 + i] = tipo.charCodeAt(i); t.set(d, 8); v.setUint32(8 + d.length, M.crc32(t.subarray(4, 8 + d.length))); return t }
function png(w, h, ct, bd, linha, extra = []) {
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct], rb = Math.ceil(w * ch * bd / 8), bpp = Math.max(1, ch * bd / 8), raw = new Uint8Array((rb + 1) * h);
  let ant = new Uint8Array(rb);
  for (let y = 0; y < h; y++) {
    const cru = linha(y, rb), f = y % 5, o = y * (rb + 1); raw[o] = f;
    for (let i = 0; i < rb; i++) {
      const L = i >= bpp ? cru[i - bpp] : 0, U = ant[i], C = i >= bpp ? ant[i - bpp] : 0, p = L + U - C, pa = Math.abs(p - L), pb = Math.abs(p - U), pc = Math.abs(p - C);
      raw[o + 1 + i] = cru[i] - [0, L, U, (L + U) >> 1, pa <= pb && pa <= pc ? L : pb <= pc ? U : C][f];
    }
    ant = cru;
  }
  const ih = new Uint8Array(13), v = new DataView(ih.buffer); v.setUint32(0, w); v.setUint32(4, h); ih[8] = bd; ih[9] = ct;
  const partes = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), ...extra, chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(partes.reduce((a, p) => a + p.length, 0)); let o = 0; partes.forEach(p => { out.set(p, o); o += p.length }); return out;
}
const px = (r, x, y) => [...r.rgba.slice((y * r.w + x) * 4, (y * r.w + x) * 4 + 4)], igual = (a, b) => a.join() === b.join();

console.log('tipos de cor e filtros');
{ const r = M.readPng(png(9, 10, 6, 8, y => Uint8Array.from({ length: 36 }, (_, i) => (y * 31 + i * 17) & 255)));
  is(r.w === 9 && r.h === 10 && igual(px(r, 2, 7), [(7 * 31 + 8 * 17) & 255, (7 * 31 + 9 * 17) & 255, (7 * 31 + 10 * 17) & 255, (7 * 31 + 11 * 17) & 255]), 'RGBA 8 bits com os 5 filtros (None, Sub, Up, Average, Paeth)', px(r, 2, 7)) }
{ const r = M.readPng(png(5, 6, 2, 8, y => Uint8Array.from({ length: 15 }, (_, i) => (y * 50 + i * 9) & 255)));
  is(igual(px(r, 1, 4), [(200 + 27) & 255, (200 + 36) & 255, (200 + 45) & 255, 255]), 'RGB sem alfa vira opaco', px(r, 1, 4)) }
{ const pal = chunk('PLTE', new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255])), trn = chunk('tRNS', new Uint8Array([255, 0])), r = M.readPng(png(4, 2, 3, 4, y => (y ? new Uint8Array([0x21, 0x00]) : new Uint8Array([0x01, 0x20])), [pal, trn]));
  is(igual(px(r, 0, 0), [255, 0, 0, 255]) && px(r, 1, 0)[3] === 0 && igual(px(r, 2, 0), [0, 0, 255, 255]) && igual(px(r, 0, 1), [0, 0, 255, 255]), 'paleta de 4 bits com transparência (tRNS)', [px(r, 0, 0), px(r, 1, 0), px(r, 2, 0), px(r, 0, 1)]) }
{ const r = M.readPng(png(3, 2, 0, 16, y => new Uint8Array([0x80, 0x11, 0xff, 0xff, 0x00, 0x00])));
  is(igual(px(r, 0, 0), [128, 128, 128, 255]) && igual(px(r, 1, 1), [255, 255, 255, 255]), 'cinza de 16 bits usa o byte alto', px(r, 0, 0)) }
{ const r = M.readPng(png(8, 1, 0, 1, () => new Uint8Array([0b10100000])));
  is(igual(px(r, 0, 0), [255, 255, 255, 255]) && igual(px(r, 1, 0), [0, 0, 0, 255]), 'preto e branco de 1 bit', [px(r, 0, 0), px(r, 1, 0)]) }
{ const r = M.readPng(png(2, 1, 4, 8, () => new Uint8Array([200, 10, 50, 255])));
  is(igual(px(r, 0, 0), [200, 200, 200, 10]) && igual(px(r, 1, 0), [50, 50, 50, 255]), 'cinza com alfa', px(r, 0, 0)) }

console.log('limites e erros');
{ const g = new Uint8Array(1000 * 400 * 4).fill(255), r = M.readPng(M.pngBytes(1000, 400, g, b => deflateSync(b)), 512); is(r.w === 512 && r.h === 205 && r.orig.join() === '1000,400', 'imagem grande é reduzida mantendo a proporção', [r.w, r.h]) }
const erro = f => { try { f(); return '' } catch (e) { return e.message } };
is(/JPG/.test(erro(() => M.readPng(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0])))), 'JPG avisa que só lê PNG');
is(/cortado/.test(erro(() => M.readPng(png(20, 20, 6, 8, y => new Uint8Array(80).fill(y)).subarray(0, 60)))), 'PNG cortado no meio é erro legível');

console.log('decalque com imagem');
{ const g = new Uint8Array(4 * 2 * 4); [[255, 0, 0, 255], [0, 0, 0, 0], [0, 0, 0, 0], [0, 255, 0, 255]].forEach((c, i) => { g.set(c, i * 4); g.set(c, i * 4 + 16) });
  const b64 = 'data:image/png;base64,' + Buffer.from(M.pngBytes(4, 2, g)).toString('base64'), s = { partes: [{ nome: 'logo', tipo: 'decalque', tamanho: [.4, 0], imagem: b64, pos: [0, .1, 0] }] };
  M.registerSpecMaterials(s); M.ensureNames(s.partes); const r = M.buildSpec(s); let m; r.root.traverse(o => { if (o.isMesh) m = o });
  const b = new T.Box3().setFromObject(m), im = m.material.map.image;
  is(!r.warns.some(w => /ignorad/.test(w)) && Math.abs(b.getSize(new T.Vector3()).y - .2) < 1e-6 && im.width === 4 && igual([...im.data.slice(12, 16)], [0, 255, 0, 255]), 'PNG vira textura do decalque, na proporção da imagem e com o topo pra cima', r.warns);
  const s2 = { partes: [{ nome: 'x', tipo: 'decalque', imagem: 'https://exemplo.com/a.png' }] }; M.ensureNames(s2.partes); is(M.buildSpec(s2).warns.some(w => /só é baixada pelo servidor MCP/.test(w)), 'link de imagem fora do MCP explica o que fazer') }

console.log('igual ao Chrome');
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
try {
  const page = await browser.newPage(); await page.goto(pathToFileURL(resolve(here, '../public/index.html')).href);
  const chrome = (url) => page.evaluate(async u => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return { w: i.width, h: i.height, d: [...x.getImageData(0, 0, i.width, i.height).data] } }, url);
  const compara = (nome, bytes, ref) => { const r = M.readPng(bytes); let pior = 0; for (let i = 0; i < ref.d.length; i += 4) if (ref.d[i + 3] === 255) for (let k = 0; k < 4; k++) pior = Math.max(pior, Math.abs(ref.d[i + k] - r.rgba[i + k])); is(r.w === ref.w && r.h === ref.h && pior <= 1, nome, { tam: [r.w, r.h], ref: [ref.w, ref.h], pior }) };
  const docs = readFileSync(resolve(here, '../docs/interface.png')); compara('screenshot do Chrome (filtros adaptativos, zlib de verdade)', docs, await chrome('data:image/png;base64,' + docs.toString('base64')));
  const gerado = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 97; c.height = 61; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 97, 61); g.addColorStop(0, '#e8701e'); g.addColorStop(1, '#1f3a5f'); x.fillStyle = g; x.fillRect(0, 0, 97, 61); x.fillStyle = 'rgba(255,255,255,1)'; x.font = '30px sans-serif'; x.fillText('Bigorna', 4, 40); x.clearRect(70, 0, 27, 20); return c.toDataURL('image/png') });
  compara('PNG que o próprio Chrome codifica (degradê, texto e área transparente)', Buffer.from(gerado.split(',')[1], 'base64'), await chrome(gerado));
} finally { await browser.close() }
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
