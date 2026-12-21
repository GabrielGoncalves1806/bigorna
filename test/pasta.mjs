// Pasta no computador. O Chrome só libera pasta real com clique humano, então aqui ela é a pasta privada do navegador (mesma API), servida por http.
import puppeteer from 'puppeteer-core';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), raiz = resolve(here, '../public'), out = resolve(here, 'out/pasta'); mkdirSync(out, { recursive: true });
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x)?.slice(0, 500))) };
const srv = createServer((q, r) => { try { const f = resolve(raiz, '.' + (q.url === '/' ? '/index.html' : q.url.split('?')[0])); if (!f.startsWith(raiz)) throw 0; r.setHeader('Content-Type', f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8'); r.end(readFileSync(f)) } catch { r.statusCode = 404; r.end() } });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/`;
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
try {
  const page = await b.newPage(); await page.setViewport({ width: 1440, height: 900 }); page.on('pageerror', e => is(false, 'erro na página: ' + e.message));
  await page.evaluateOnNewDocument(() => {
    window.__raiz = () => navigator.storage.getDirectory().then(r => r.getDirectoryHandle('Bigorna', { create: true }));
    window.showDirectoryPicker = async () => { if (window.__cancela) throw new DOMException('x', 'AbortError'); return window.__raiz() };
    // permissão como no Chrome de verdade: cai ao reabrir a página, e volta com requestPermission
    window.__perm = sessionStorage.getItem('perm') || 'granted'; const P = FileSystemHandle.prototype; P.queryPermission = async () => window.__perm; P.requestPermission = async () => { window.__pediu = (window.__pediu || 0) + 1; return window.__perm = window.__nega ? 'denied' : 'granted' };
    window.__ler = async () => { const o = {}; const w = async (d, p) => { for await (const [n, h] of d.entries()) h.kind === 'file' ? o[p + n] = await (await h.getFile()).text() : await w(h, p + n + '/') }; await w(await window.__raiz(), ''); return o };
    /* a página pode trocar um arquivo entre listar e abrir: lê a pasta de novo */
    const ler = window.__ler; window.__ler = async () => { for (let i = 0; ; i++) try { return await ler() } catch (e) { if (e.name !== 'NotFoundError' || i > 20) throw e } };
    window.__grava = async (p, t) => { let d = await window.__raiz(); const l = p.split('/'), n = l.pop(); for (const q of l) d = await d.getDirectoryHandle(q, { create: true }); const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(t); await w.close() };
  });
  await page.goto(url, { waitUntil: 'networkidle0' });
  const disco = () => page.evaluate(() => window.__ler()), logs = () => page.$$eval('#log li span', l => l.map(x => x.textContent)), lista = id => page.$$eval(`#${id} b`, l => l.map(x => x.textContent));
  const apply = s => page.evaluate(v => { document.getElementById('specTxt').value = v; document.getElementById('bApply').click() }, JSON.stringify(s)), spec = async () => JSON.parse(await page.$eval('#specTxt', e => e.value));
  const ate = async (f, m) => { for (let i = 0; i < 200; i++) { const d = await disco(); if (f(d)) return d; await new Promise(r => setTimeout(r, 25)) } is(false, 'esperei demais: ' + m, Object.keys(await disco())); return disco() }, quem = (d, re) => Object.keys(d).filter(k => re.test(k));
  const bau = { nome: 'baú', materiais: { x: { cor: '#884422' } }, partes: [{ nome: 'corpo', tipo: 'caixa', tamanho: [.4, .3, .3], pos: [0, .15, 0], material: 'x' }] };

  console.log('antes de ter pasta');
  await page.click('#t_arq'); await apply(bau); await page.click('#bSave'); await page.waitForFunction(() => document.querySelectorAll('#drafts li').length === 1);
  is(!quem(await disco(), /./).length && /só dentro deste navegador/.test(await page.$eval('#fTxt', e => e.textContent)), 'salva só no navegador, e a aba avisa');
  await page.evaluate(() => { window.__cancela = true }); await page.click('#fPick'); is(await page.$eval('#fPick', e => e.textContent) === 'Escolher pasta', 'cancelar a escolha não muda nada'); await page.evaluate(() => { window.__cancela = false });

  console.log('escolher a pasta');
  await page.click('#fPick'); let d = await ate(q => quem(q, /^rascunhos\//).length === 1 && q['projeto_aberto.spec.json'], 'levar os atuais'); const arq = quem(d, /^rascunhos\//)[0];
  is(/^rascunhos\/bau__.+\.spec\.json$/.test(arq) && JSON.parse(d[arq]).partes[0].nome === 'corpo', 'o que já estava salvo vira arquivo', arq); is(/1 modelo foi pra pasta/.test((await logs()).join()), 'e conta quantos foram');
  await apply({ ...bau, nome: 'mesa' }); await page.click('#bSave'); d = await ate(q => quem(q, /mesa__/).length === 1 && /"mesa"/.test(q['projeto_aberto.spec.json']), 'salvar novo'); is(true, 'salvar grava na hora, e o modelo aberto acompanha');
  await page.evaluate(() => { [...document.querySelectorAll('.titem')][0].dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 })); [...document.querySelectorAll('#menu button')].find(x => x.textContent === 'Salvar como item').click() });
  d = await ate(q => quem(q, /^itens\/corpo__/).length === 1, 'item'); is(JSON.parse(d[quem(d, /^itens\//)[0]]).materiais.x.cor === '#884422', 'item também, com as cores');

  console.log('abrir de novo');
  await page.evaluate(() => sessionStorage.setItem('perm', 'prompt')); await page.reload({ waitUntil: 'networkidle0' }); await page.waitForFunction(() => !document.getElementById('fRec').hidden);
  is(/desconectada/.test(await page.$eval('#fTxt', e => e.textContent)) && !(await page.evaluate(() => window.__pediu)), 'lembra da pasta e mostra o botão, sem abrir aviso sozinho');
  await page.click('#t_arq'); await apply({ ...bau, nome: 'banco' }); await page.click('#bSave'); await ate(q => quem(q, /banco__/).length === 1, 'salvar reconecta'); is(await page.evaluate(() => window.__pediu) === 1 && await page.$eval('#fRec', e => e.hidden), 'clicar em Salvar já reconecta e grava');
  await page.reload({ waitUntil: 'networkidle0' }); await page.evaluate(() => { window.__nega = true }); await page.click('#t_arq'); await apply({ ...bau, nome: 'negado' }); await page.click('#bSave'); await page.waitForFunction(() => [...document.querySelectorAll('#drafts b')].some(x => x.textContent === 'negado'));
  is(!quem(await disco(), /negado__/).length && /Sem permissão/.test((await logs()).join()), 'negar a permissão não perde o rascunho: fica no navegador'); await page.evaluate(() => { window.__nega = false }); await page.click('#fRec'); await ate(q => quem(q, /negado__/).length === 1, 'leva o atrasado'); is(true, 'e vai pra pasta quando reconecta');

  console.log('navegador zerado');
  const antes = (await lista('drafts')).sort(); await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('bigorna'); sessionStorage.clear() }); await page.reload({ waitUntil: 'networkidle0' }); await page.click('#t_arq'); is((await lista('drafts')).length === 0, 'sumiu tudo do navegador');
  await page.click('#fPick'); await page.waitForFunction(n => document.querySelectorAll('#drafts li').length === n, {}, antes.length); is(JSON.stringify((await lista('drafts')).sort()) === JSON.stringify(antes) && (await lista('items')).length === 1, 'apontar a pasta traz tudo de volta', [antes, await lista('drafts')]);
  is(await page.$$eval('#drafts img, #items img', l => l.length === 5 && l.every(i => i.src.length > 800)), 'com miniatura'); await page.screenshot({ path: resolve(out, 'pasta.png') });
  await page.evaluate(() => [...document.querySelectorAll('#drafts .open')].find(x => /baú/.test(x.textContent)).click()); const s = await spec(); is(JSON.stringify(s.partes) === JSON.stringify(bau.partes) && !('_salvo' in s), 'abre igualzinho, sem sujeira na spec', s);

  console.log('mexer direto nos arquivos');
  d = await disco(); const mesa = quem(d, /mesa__/)[0], m2 = JSON.parse(d[mesa]); m2.partes[0].tamanho = [1, 1, 1]; await page.evaluate((p, t) => window.__grava(p, t), mesa, JSON.stringify(m2)); await page.evaluate(() => window.__grava('rascunhos/solta.json', '{"nome":"solta","partes":[{"tipo":"caixa"}]}')); await page.evaluate(() => window.__grava('rascunhos/quebrada.json', '{oi'));
  const n = quem(await disco(), /^rascunhos\//).length; await page.reload({ waitUntil: 'networkidle0' }); await page.waitForFunction(() => [...document.querySelectorAll('#drafts b')].some(x => x.textContent === 'solta')); await page.evaluate(() => [...document.querySelectorAll('#drafts .open')].find(x => /mesa/.test(x.textContent)).click());
  is((await spec()).partes[0].tamanho[0] === 1, 'arquivo editado por fora vale'); is(/Pulei rascunhos\/quebrada\.json/.test((await logs()).join()), 'spec solta entra, e arquivo quebrado só avisa'); is(quem(await disco(), /^rascunhos\//).length === n, 'nada é duplicado');
  await page.reload({ waitUntil: 'networkidle0' }); await page.waitForFunction(() => /conectada/.test(document.getElementById('log').textContent)); is(quem(await disco(), /^rascunhos\//).length === n && new Set(await lista('drafts')).size === (await lista('drafts')).length, 'nem abrindo várias vezes', await lista('drafts'));

  console.log('apagar e falhar');
  await page.click('#t_arq'); await page.evaluate(() => { const x = [...document.querySelectorAll('#drafts li')].find(l => /banco/.test(l.textContent)).querySelector('.del'); x.click(); x.click() }); d = await ate(q => quem(q, /^lixeira\/banco__/).length === 1 && !quem(q, /^rascunhos\/banco__/).length, 'lixeira'); is(JSON.parse(d[quem(d, /^lixeira\/banco/)[0]]).nome === 'banco', 'apagar manda pra lixeira, com o conteúdo inteiro');
  await page.reload({ waitUntil: 'networkidle0' }); await page.waitForFunction(() => /conectada/.test(document.getElementById('log').textContent)); is(!(await lista('drafts')).includes('banco'), 'e não volta sozinho');
  await page.evaluate(() => { const o = FileSystemFileHandle.prototype.createWritable; window.__volta = () => { FileSystemFileHandle.prototype.createWritable = o }; FileSystemFileHandle.prototype.createWritable = async () => { throw new DOMException('disco cheio', 'QuotaExceededError') } }); await page.click('#t_arq'); await apply({ ...bau, nome: 'azar' }); await page.click('#bSave'); await page.waitForFunction(() => /disco cheio/.test(document.getElementById('log').textContent));
  is((await lista('drafts')).includes('azar'), 'se a gravação falha, avisa e o modelo continua no navegador'); await page.evaluate(() => window.__volta()); await page.reload({ waitUntil: 'networkidle0' }); await ate(q => quem(q, /azar__/).length === 1, 'segunda tentativa'); is(true, 'e na próxima vez ele vai pra pasta');
} finally { await b.close(); srv.close() }
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
