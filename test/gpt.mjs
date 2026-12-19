// Aba GPT com a OpenAI simulada: nada aqui sai pra internet nem usa chave de verdade.
import puppeteer from 'puppeteer-core';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), out = resolve(here, 'out/gpt'); mkdirSync(out, { recursive: true });
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))) };
const KEY = 'sk-de-mentira-123', url = pathToFileURL(resolve(here, '../public/index.html')).href;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
try {
  const page = await browser.newPage(); await page.setViewport({ width: 1440, height: 900 }); page.on('pageerror', e => is(false, 'erro na página: ' + e.message));
  await page.evaluateOnNewDocument(() => {
    window.__req = []; window.__next = null; const real = window.fetch;
    window.fetch = async (u, o = {}) => {
      if (!String(u).startsWith('https://api.openai.com/')) return real(u, o);
      window.__req.push({ u, auth: o.headers.Authorization, body: o.body ? JSON.parse(o.body) : null });
      if (u.endsWith('/models')) { const f = window.__models; if (f) return f(); return new Response(JSON.stringify({ data: [['gpt-velho', 1], ['gpt-6.2-sol', 8], ['gpt-5.5-pro', 7], ['gpt-6.2-sol-healthcare', 8], ['gpt-novo', 9], ['gpt-novo-2026-01-02', 9], ['gpt-image-9', 9], ['gpt-audio', 9], ['text-embedding-3', 9], ['o9-mini', 5], ['whisper-1', 2]].map(([id, created]) => ({ id, created })) })) }
      const n = window.__next; if (n.net) throw new TypeError('Failed to fetch'); if (n.status) return new Response(JSON.stringify({ error: n.error }), { status: n.status });
      // pedaços de 7 bytes: corta no meio de acento e de evento, como a rede faz
      const t = n.raw ?? JSON.stringify(n.json), ev = [{ type: 'response.created', response: {} }]; for (let i = 0; i < t.length; i += 11) ev.push({ type: 'response.output_text.delta', delta: t.slice(i, i + 11) });
      if (!n.cut) ev.push({ type: n.end || 'response.completed', response: { error: n.fail, usage: { input_tokens: 5000, input_tokens_details: { cached_tokens: 4000 }, output_tokens: 321 } } });
      const b = new TextEncoder().encode(ev.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''));
      return new Response(new ReadableStream({ async start(c) { for (let i = 0; i < b.length; i += 7) { if (o.signal?.aborted) return c.error(new DOMException('x', 'AbortError')); c.enqueue(b.slice(i, i + 7)) } if (n.hang) { o.signal.addEventListener('abort', () => c.error(new DOMException('x', 'AbortError'))); return } c.close() } }));
    };
  });
  await page.goto(url, { waitUntil: 'networkidle0' });
  const spec = async () => JSON.parse(await page.$eval('#specTxt', e => e.value)), dis = s => page.$eval(s, e => e.disabled), talk = () => page.$eval('#gTalk li', l => l.textContent), reqs = () => page.evaluate(() => window.__req);
  const type = (s, v) => page.$eval(s, (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')) }, v);
  const fire = async (btn, next) => { await page.evaluate(n => { window.__next = n }, next); await page.click(btn); await page.waitForFunction(() => document.getElementById('gStop').hidden && document.querySelector('#gTalk li:not(.eu)') === document.querySelector('#gTalk li')); return talk() };
  const manda = async sel => { const n = await page.$$eval((sel === '#gFile2' ? '#gRefs' : '#gImgs') + ' img', l => l.length); await (await page.$(sel)).uploadFile(resolve(out, 'ref.png')); await page.waitForFunction((s, k) => document.querySelectorAll(s + ' img').length > k, {}, sel === '#gFile2' ? '#gRefs' : '#gImgs', n) };
  const stores = () => page.evaluate(k => [localStorage, sessionStorage].map(s => Object.values({ ...s }).some(v => v.includes(k))), KEY);

  console.log('chave e modelos');
  await page.click('#t_gpt'); is(await dis('#gGen') && await dis('#gFix') && await dis('#gLoad'), 'sem chave, nada fica clicável');
  await type('#gKey', KEY); await page.waitForFunction(() => document.querySelectorAll('#gModel option').length > 1);
  is(await page.$$eval('#gModel option', l => l.slice(1).map(o => o.value).join()) === 'gpt-novo,gpt-6.2-sol,gpt-5.5-pro,o9-mini,gpt-velho', 'lista só modelos de texto, o mais novo primeiro', await page.$$eval('#gModel option', l => l.map(o => o.value)));
  is(JSON.stringify(await stores()) === '[false,true]', 'sem marcar lembrar, a chave só vive na aba');
  await page.click('#gKeep'); is(JSON.stringify(await stores()) === '[true,false]', 'marcando, guarda no navegador');
  await page.click('#gKeep'); is(JSON.stringify(await stores()) === '[false,true]', 'desmarcando, apaga do navegador');
  await page.select('#gModel', 'gpt-novo'); is(await dis('#gGen'), 'sem imagem nem texto, não gera');

  const rot = await page.$$eval('#gModel option', l => Object.fromEntries(l.map(o => [o.value, o.textContent]))), custo = () => page.$eval('#gCost', e => e.textContent);
  is(/\$\$ ~US\$ 0,065$/.test(rot['gpt-6.2-sol']) && /\$\$\$\$ ~US\$ 1,13$/.test(rot['gpt-5.5-pro']) && /preço\?$/.test(rot['gpt-novo']), 'lista mostra o custo ao lado, e admite quando não sabe', rot);
  is(/Não tenho o preço/.test(await custo()), 'modelo sem preço avisa'); await page.select('#gModel', 'gpt-6.2-sol'); is(/0,065 por modelo/.test(await custo()), 'escolher mostra a estimativa', await custo()); await page.select('#gModel', 'gpt-novo');

  console.log('gerar');
  const novo = { nome: 'machado_ação', partes: [{ nome: 'cabo', tipo: 'cilindro', tamanho: [.03, 1], pos: [0, .5, 0], material: 'madeira' }, { nome: 'lâmina', tipo: 'caixa', tamanho: [.3, .2, .03], pos: [.1, .9, 0], material: 'aco' }] };
  await type('#gAsk', 'machado viking'); let t = await fire('#gGen', { json: novo });
  is((await spec()).nome === 'machado_ação' && (await spec()).partes[1].nome === 'lâmina', 'só texto: monta o modelo, com acento inteiro mesmo cortado na rede', (await spec()).nome);
  is(/Pronto/.test(t) && /5\.000 tokens de entrada \(4\.000 do cache\), 321 de saída/.test(t), 'mostra quanto gastou', t);
  const png = resolve(out, 'ref.png'); await page.screenshot({ path: png }); await manda('#gFile'); await type('#gAsk', 'machado viking');
  await fire('#gGen', { json: novo }); let r = (await reqs()).at(-1), c = r.body.input[0].content;
  is(c[0].text.includes('machado viking') && c.length === 2 && c[1].type === 'input_image' && c[1].image_url.startsWith('data:image/jpeg;base64,'), 'imagem e texto vão juntos');
  is(r.body.store === false && r.body.stream === true && r.body.model === 'gpt-novo' && r.body.text.format.type === 'json_object' && /JSON/.test(c[0].text), 'pedido no formato da API, sem guardar na OpenAI');
  is(r.body.instructions.includes('"massa"') && r.body.instructions.includes('"rachada"'), 'leva o kit atual');
  const caixas = () => page.evaluate(() => [document.getElementById('gAsk').value, document.querySelectorAll('#gImgs img').length, document.querySelectorAll('#gRefs img').length, document.querySelectorAll('#gTalk li').length].join('|'));
  is(await caixas() === '|0|1|2', 'pedido novo: caixa fica livre, referência vai pra correção, conversa antiga some', await caixas());
  await manda('#gFile'); is(!(await dis('#gGen')), 'só imagem também vale'); await page.click('#gImgs button');

  console.log('corrigir');
  await type('#gBad', 'cabo grosso demais'); t = await fire('#gFix', { json: { diferencas: ['cabo grosso'], nota: 6, mudar: { cabo: { tamanho: [.015, 1] } } } });
  r = (await reqs()).at(-1); c = r.body.input[0].content; let s = await spec();
  is(c.length === 3 && /cabo grosso demais/.test(c[0].text) && c[0].text.includes('"lâmina"') && /ÚLTIMA imagem/.test(c[0].text), 'manda referência, foto do modelo, reclamação e a spec atual');
  const tam = await page.evaluate(async u => { const i = new Image(); i.src = u; await i.decode(); return [i.width, i.height] }, c[2].image_url); is(tam.join() === '1024,1024', 'a última imagem é a folha das 4 vistas', tam);
  is(s.partes[0].tamanho[0] === .015 && s.partes[1].nome === 'lâmina' && /1 mudança/.test(t), 'aplica só o que mudou', t);
  is(await page.$eval('#gBad', e => e.value) === '', 'limpa a reclamação resolvida');
  await page.select('#gModel', 'gpt-6.2-sol'); await type('#gBad', 'lâmina curta'); t = await fire('#gFix', { json: { mudar: { 'lâmina': { tamanho: [.4, .2, .03] } } } });
  is(/US\$ 0,006$/.test(t), 'mostra quanto custou, com desconto do cache', t); // 1000*2 + 4000*0,1 + 321*10 = 5610 por milhão
  is(/cerca de US\$ 0,006/.test(await page.$eval('#gSum', e => e.textContent)), 'soma o gasto da aba'); const qs = (await reqs()).filter(q => q.body);
  is(/não desfaça\): cabo grosso demais/.test(qs.at(-1).body.input[0].content[0].text), 'lembra das correções anteriores');
  is(new Set(qs.map(q => q.body.instructions)).size === 1, 'a parte fixa é idêntica em todos os pedidos, pra cair no cache');
  await page.screenshot({ path: resolve(out, 'gpt.png') });
  await page.click('#bUndo'); is((await spec()).partes[1].tamanho[0] === .3, 'desfazer volta a correção');

  console.log('contexto');
  await type('#gAsk', 'um barril'); await fire('#gGen', { json: { nome: 'barril', partes: [{ nome: 'corpo', tipo: 'cilindro', tamanho: [.3, .8] }] } }); c = (await reqs()).at(-1).body.input[0].content;
  is(c.length === 1 && /um barril/.test(c[0].text) && !/machado|lâmina|cabo grosso/.test(c[0].text), 'gerar outra coisa não leva nada do modelo anterior');
  await type('#gBad', 'mais gordo'); await fire('#gFix', { json: { mudar: { corpo: { tamanho: [.4, .8] } } } }); c = (await reqs()).at(-1).body.input[0].content;
  is(c.length === 2 && /Pedido original: um barril/.test(c[0].text) && !/machado|cabo grosso|lâmina/.test(c[0].text), 'e a correção só conhece o modelo novo');
  const abre = async o => { await page.$eval('#specTxt', (e, v) => { e.value = v }, JSON.stringify(o)); await page.$eval('#bApply', b => b.click()) };
  const barril = await spec(); await abre({ ...barril, partes: [{ ...barril.partes[0], material: 'madeira' }] }); is((await caixas()).split('|')[3] !== '0', 'mexer no mesmo modelo não apaga a conversa');
  await abre(novo); is(await caixas() === '|0|0|0', 'abrir outro modelo esquece a conversa sozinho', await caixas());
  await manda('#gFile2'); await type('#gBad', 'x'); await fire('#gFix', { json: { mudar: { cabo: { tamanho: [.02, 1] } } } }); is((await reqs()).at(-1).body.input[0].content.length === 3, 'modelo aberto de arquivo aceita referência na correção');
  await type('#gAsk', 'rascunho'); await page.click('#gClear'); is(await caixas() === '|0|0|0' && (await spec()).nome === novo.nome && await page.$eval('#gClear', e => e.hidden), 'Limpar conversa zera tudo e deixa o modelo', await caixas());
  await manda('#gFile'); await type('#gAsk', 'torre'); await fire('#gGen', { status: 429, error: { code: 'rate_limit_exceeded', message: 'x' } }); is((await caixas()).startsWith('torre|1|'), 'se falhar, devolve o pedido pra tentar de novo', await caixas());
  await page.evaluate(() => { window.__next = { raw: '{', hang: true } }); await page.click('#gGen'); await type('#gAsk', 'próximo'); await page.click('#gStop'); await page.waitForFunction(() => document.getElementById('gStop').hidden); is((await caixas()).startsWith('próximo|0|'), 'não apaga o que eu escrevi enquanto gerava', await caixas());
  const usos = async () => Number((await page.$eval('#gSum', e => e.textContent)).match(/[\d,]+$/)[0].replace(',', '.')); const g0 = await usos();

  console.log('erros');
  const antes = JSON.stringify(await spec()); await type('#gBad', 'algo');
  for (const [n, re, m] of [[{ status: 401, error: { code: 'invalid_api_key', message: 'x' } }, /recusou a chave/, 'chave errada'], [{ status: 429, error: { code: 'insufficient_quota', message: 'x' } }, /sem crédito/, 'sem crédito'], [{ status: 429, error: { code: 'rate_limit_exceeded', message: 'x' } }, /Limite de uso/, 'limite de uso'],
    [{ status: 400, error: { message: 'modelo não aceita imagem' } }, /modelo não aceita imagem/, 'erro da API aparece como veio'], [{ net: true }, /Confere a internet/, 'sem internet'], [{ raw: '{"mudar":', cut: true }, /cortada/, 'resposta cortada'], [{ raw: '{"mudar":{' }, /JSON veio quebrado/, 'JSON quebrado'],
    [{ json: {}, end: 'response.incomplete' }, /limite de tamanho/, 'bateu no limite de tamanho'], [{ json: {}, end: 'response.failed', fail: { message: 'caiu' } }, /caiu/, 'falha no meio'], [{ json: {} }, /correção veio vazia/, 'correção vazia']]) { t = await fire('#gFix', n); is(re.test(t), m, t) }
  is(Math.abs(await usos() - g0 - 3 * .00561) < .0016, 'resposta ruim também entra na soma', [g0, await usos()]); // JSON quebrado, incompleta e vazia; falha da própria OpenAI não soma
  is(JSON.stringify(await spec()) === antes && await page.$eval('#gBad', e => e.value) === 'algo' && !(await dis('#gFix')), 'erro não mexe no modelo nem apaga o que foi escrito');
  await page.evaluate(() => { window.__next = { raw: '{', hang: true } }); await page.click('#gFix'); await page.waitForFunction(() => !document.getElementById('gStop').hidden); is(await dis('#gGen'), 'enquanto gera, não dá pra pedir outra');
  await page.click('#gStop'); await page.waitForFunction(() => document.getElementById('gStop').hidden); is(/^Parado\./.test(await talk()), 'Parar cancela', await talk());

  is((await reqs()).every(q => q.u.startsWith('https://api.openai.com/v1/') && q.auth === 'Bearer ' + KEY), 'a chave só vai pra OpenAI');
  is(!(await page.evaluate(k => document.body.innerText.includes(k) || document.getElementById('specTxt').value.includes(k), KEY)), 'a chave nunca aparece na tela nem na spec');
  await page.reload({ waitUntil: 'networkidle0' }); is(await page.$eval('#gKey', e => e.value) === KEY && await page.$eval('#gModel', e => e.value) === 'gpt-6.2-sol', 'recarregar mantém chave da aba e modelo');
  const p2 = await browser.newPage(); await p2.goto(url, { waitUntil: 'networkidle0' }); is(await p2.$eval('#gKey', e => e.value) === '', 'aba nova não tem a chave se não marcou lembrar');
} finally { await browser.close() }
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
