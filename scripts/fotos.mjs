// Refaz as imagens do README: node scripts/fotos.mjs
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
const g = await b.newPage(); await g.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]); await g.setViewport({ width: 1440, height: 900 });
await g.goto(pathToFileURL(resolve(raiz, 'public/index.html')).href, { waitUntil: 'networkidle0' });
const abre = async n => { await g.$eval('#specTxt', (e, v) => { e.value = v }, readFileSync(resolve(raiz, 'exemplos', n + '.spec.json'), 'utf8')); await g.$eval('#bApply', x => x.click()); await g.$eval('#tFit', x => x.click()) };
const quadros = n => g.evaluate(n => new Promise(r => { const f = () => n-- ? requestAnimationFrame(f) : r(); f() }), n);
await abre('pulverizador_v3'); await g.click('#t_anim'); await quadros(40); await g.screenshot({ path: resolve(raiz, 'docs/interface.png') });
await g.addStyleTag({ content: '.bar,.side,.float,.stats,#dHelp{display:none!important}.app{display:block!important}.col,.stagewrap{height:100vh!important}' });
await g.$eval('#tGrid', x => x.click()); await g.setViewport({ width: 800, height: 640, deviceScaleFactor: 1.5 });
for (const [n, giros] of [['pulverizador_v3', 4], ['bancada_espacial', 5], ['machado', 6], ['espada_lava', 6], ['sofa', 5], ['capivara', 4], ['pinheiro_lowpoly', 4], ['faca', 6], ['cristais', 0]]) {
  await quadros(5); await abre(n); await g.mouse.move(400, 320); for (let i = 0; i < giros; i++) { await g.mouse.wheel({ deltaY: -240 }); await quadros(8) }
  await g.mouse.move(2, 2); await quadros(40); await g.screenshot({ path: resolve(raiz, `docs/${n}.jpg`), type: 'jpeg', quality: 86 });
}
await b.close();
