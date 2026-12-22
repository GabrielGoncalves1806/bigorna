// Correção por diferença: colada na aba Spec e vinda do Claude pelo botão Refinar. Confere também rascunhos, abas e cópia.
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const raw = readFileSync(resolve(here, '../exemplos/triturador.spec.json'), 'utf8'), orig = JSON.parse(raw);
let fails = 0; const is = (c, m) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m) };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
try {
  const page = await browser.newPage(); await page.setViewport({ width: 1440, height: 900 });
  page.on('pageerror', e => is(false, 'erro na página: ' + e.message));
  await page.evaluateOnNewDocument(() => {
    window.__prompts = []; window.__answers = [];
    window.claude = { use: async n => n === 'sample' ? { limits: async () => ({ images: { maxCount: 5 } }), json: async (p, o) => { window.__prompts.push({ p, imgs: o.images.length }); return window.__answers.shift() } } : null };
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__copy = t } } });
  });
  await page.goto(pathToFileURL(resolve(here, '../public/index.html')).href, { waitUntil: 'networkidle0' });
  const apply = async t => { await page.$eval('#specTxt', (e, v) => { e.value = v }, t); await page.$eval('#bApply', b => b.click()); return spec() };
  const spec = async () => JSON.parse(await page.$eval('#specTxt', e => e.value));
  const logs = () => page.$$eval('#log li span', l => l.map(x => x.textContent));
  const at = (s, n) => s.partes.find(p => p.nome === n);

  let s = await apply(raw);
  is(eq(s.partes, orig.partes), 'spec inteira continua abrindo igual');

  console.log('correção colada');
  s = await apply('Claro!\n```json\n' + JSON.stringify({
    mudar: { funil: { pos: [0, 1.8, 0], chanfro: null }, 'rolo/eixo': { tamanho: [.09, .84] }, biela: { material: 'cobre' }, naoexiste: { pos: [0, 0, 0] } },
    remover: ['cano', 'mecanismo/polia'], materiais: { azul: { cor: '#0000ff' } },
    adicionar: [{ em: 'rolo', partes: [{ nome: 'eixo', tipo: 'esfera', tamanho: [.05] }] }, { em: '', partes: [{ nome: 'luz', tipo: 'led', tamanho: [.02], pos: [0, 1, .6], material: 'azul' }] }, { em: 'base', partes: [{ tipo: 'caixa' }] }]
  }) + '\n```');
  is(eq(at(s, 'funil').pos, [0, 1.8, 0]) && !('chanfro' in at(s, 'funil')), 'muda campo e null apaga');
  is(eq(at(s, 'funil').topo, [1.1, 1.0]), 'campos não citados ficam');
  is(eq(at(s, 'rolo').partes[0].tamanho, [.09, .84]), 'endereço grupo/filho');
  is(at(s, 'mecanismo').partes.some(p => p.nome === 'biela' && p.material === 'cobre'), 'nome solto único acha o filho');
  is(!at(s, 'cano') && !at(s, 'mecanismo').partes.some(p => p.nome === 'polia'), 'remove na raiz e no grupo');
  is(eq(at(s, 'rolo').partes.map(p => p.nome), ['eixo', 'disco', 'eixo_2']), 'adiciona no grupo e desfaz nome repetido');
  is(at(s, 'luz') && s.materiais.azul && s.materiais.teal, 'adiciona na raiz e junta materiais');
  const tocadas = ['funil', 'rolo', 'mecanismo', 'cano', 'luz'], resto = l => l.filter(p => !tocadas.includes(p.nome));
  is(eq(resto(s.partes), resto(orig.partes)), 'resto do modelo intacto');
  let l = await logs();
  is(l.some(x => /naoexiste/.test(x)) && l.some(x => /"base" não é grupo/.test(x)), 'endereço errado vira aviso');

  const antes = s; s = await apply('{"mudar":{"fantasma":{"pos":[0,0,0]}}}');
  is((await logs())[0].startsWith('Não apliquei'), 'correção sem alvo não mexe em nada');
  await page.$eval('#bUndo', b => b.click());
  is(eq((await spec()).partes, orig.partes), 'desfazer volta a correção inteira de uma vez');
  await apply('{"partes":[{"nome":"a","tipo":"grupo","partes":[{"nome":"p","tipo":"caixa"}]},{"nome":"b","tipo":"grupo","partes":[{"nome":"p","tipo":"caixa"}]}]}');
  await apply('{"mudar":{"p":{"pos":[1,1,1]}}}');
  is((await logs()).some(x => /mais de um grupo/.test(x)), 'nome ambíguo pede o caminho');

  await apply('{"partes":[{"nome":"x","tipo":"inventado"}]}');
  is((await logs()).some(x => /não conheço o tipo "inventado"/.test(x)), 'tipo desconhecido avisa em vez de virar caixa calado');
  const guiaTipos = await page.evaluate(async () => { document.getElementById('bGuide').click(); return [...window.__copy.matchAll(/^- (?:tipo )?"([a-z]+)": /gm)].map(m => m[1]).filter(t => t !== 'semente' && t !== 'facetado') });
  await apply(JSON.stringify({ partes: guiaTipos.map((t, i) => ({ nome: 'p' + i, tipo: t })) }));
  is(guiaTipos.length > 18 && !(await logs()).some(x => /não conheço/.test(x) && !/inventado/.test(x)), 'todo tipo do guia é reconhecido (' + guiaTipos.length + ')', guiaTipos);

  console.log('refinar pelo Claude');
  await apply(raw);
  const png = resolve(here, 'out/ref.png'); (await import('node:fs')).mkdirSync(resolve(here, 'out'), { recursive: true });
  await page.screenshot({ path: png });
  await (await page.$('#refs input')).uploadFile(png);
  await page.evaluate(() => { window.__answers = [{ diferencas: ['funil baixo'], nota: 6, mudar: { funil: { pos: [0, 1.9, 0] } } }, { diferencas: [], nota: 9, pronto: true }]; document.getElementById('rounds').value = '3'; document.getElementById('bRef').click() });
  await page.waitForFunction(() => document.getElementById('bStop').hidden && window.__prompts.length >= 2);
  s = await spec(); const pr = await page.evaluate(() => window.__prompts);
  is(at(s, 'funil').pos[1] === 1.9 && s.partes.length === orig.partes.length, 'correção aplicada');
  is(pr.length === 2 && pr[0].imgs === 2, 'parou quando ficou pronto, com referência + folha');
  is(pr[0].p.includes('#1fb5a0'), 'materiais da spec vão no pedido');
  is(pr[1].p.includes('[0,1.9,0]'), 'segunda rodada usa o modelo já corrigido');

  console.log('rascunhos');
  const lista = () => page.$$eval('#drafts b', l => l.map(x => x.textContent)), nLogs = async () => (await logs()).length;
  const salvar = async () => { const n = await nLogs(); await page.click('#bSave'); await page.waitForFunction(k => document.querySelectorAll('#log li').length > k, {}, n) };
  is((await lista()).length === 0, 'nada é salvo sem clicar, mesmo depois de gerar e editar');
  await apply(raw); await salvar(); await salvar();
  is((await lista()).length === 1, 'salvar a mesma versão duas vezes não duplica');
  await apply('{"nome":"outro","mudar":{"funil":{"pos":[0,2,0]}}}'); await salvar();
  is((await lista()).length === 2, 'versão nova entra sem sobrescrever a antiga');
  await page.reload({ waitUntil: 'networkidle0' });
  is((await lista()).length === 2, 'continua lá depois de recarregar');
  is(await page.$$eval('#drafts img', l => l.every(i => i.src.startsWith('data:image/jpeg') && i.src.length > 1000)), 'tem miniatura');
  await page.click('#t_arq'); await page.screenshot({ path: resolve(here, 'out/rascunhos.png') });
  await (await page.$$('#drafts .open'))[1].click();
  is(eq((await spec()).partes, orig.partes), 'abrir traz a spec igual');
  await page.click('#drafts .del'); is((await lista()).length === 2, 'apagar pede um segundo clique');
  await page.click('#drafts .del'); is((await lista()).length === 1, 'segundo clique apaga só aquele');
  is(await page.$eval('#drafts small', x => x.textContent.includes('tris')), 'mostra data e triângulos');

  console.log('último projeto');
  const volta = async () => { await page.reload({ waitUntil: 'networkidle0' }); return spec() }, n0 = (await lista()).length;
  await page.evaluate(() => localStorage.removeItem('bigorna.ultimo'));
  is((await volta()).nome === 'robo_bigorna' && !(await page.$eval('#badgeTag', e => e.hidden)), 'sem nada guardado, abre o exemplo');
  await apply(raw); await apply('{"mudar":{"funil":{"pos":[0,2.5,0]}}}'); const ult = await spec();
  is(eq(await volta(), ult) && await page.$eval('#badgeTag', e => e.hidden), 'recarregar volta no mesmo projeto, com a última edição');
  is((await lista()).length === n0, 'não cria rascunho sozinho');
  await page.click('#bNew'); is(eq(await volta(), ult), 'clicar em Novo e recarregar não perde o projeto');
  await page.evaluate(() => localStorage.setItem('bigorna.ultimo', '{quebrado')); is((await volta()).nome === 'robo_bigorna', 'conteúdo estragado cai no exemplo em vez de travar');

  console.log('painel da direita');
  { const larg = s => page.$eval(s, e => Math.round(e.getBoundingClientRect().width)), arrasta = async (s, dx) => { const b = await (await page.$(s)).boundingBox(), x = b.x + b.width / 2; await page.mouse.move(x, 300); await page.mouse.down(); await page.mouse.move(x + dx / 2, 300); await page.mouse.move(x + dx, 300); await page.mouse.up() };
    await page.setViewport({ width: 1440, height: 900 }); const d0 = await larg('.right'), e0 = await larg('.left');
    await arrasta('#puxaD', -120); await arrasta('#puxaE', 60); is(await larg('.right') === d0 + 120 && await larg('.left') === e0 + 60, 'arrastar a borda muda a largura dos dois lados', [await larg('.right'), await larg('.left')]);
    await page.reload({ waitUntil: 'networkidle0' }); is(await larg('.right') === d0 + 120 && await larg('.left') === e0 + 60, 'e a largura fica guardada');
    await arrasta('#puxaD', -1300); is(await larg('.stagewrap') >= 379, 'não dá pra esmagar o 3D', await larg('.stagewrap')); await arrasta('#puxaD', 1300); is(await larg('.right') === 280, 'nem o painel');
    for (const s of ['#puxaD', '#puxaE']) await page.$eval(s, e => e.dispatchEvent(new MouseEvent('dblclick'))); is(await larg('.right') === d0 && await larg('.left') === e0, 'dois cliques voltam ao padrão');
    await page.$eval('#bName', e => { e.value = 'Fornalha azul' }); await page.$eval('#bGuide', b => b.click()); is((await page.evaluate(() => window.__copy)).includes('Nome: Fornalha azul'), 'o pedido copiado leva a descrição'); await page.$eval('#bName', e => { e.value = '' });
    await page.click('#t_gerar'); await page.$eval('#rTxt', e => { e.value = 'Aqui está:\n{"nome":"colado","partes":[{"nome":"a","tipo":"caixa"},{"nome":"g","tipo":"grupo","partes":[{"nome":"b","tipo":"esfera"}]}]}'; e.dispatchEvent(new Event('input')) }); await page.click('#rGo');
    is(await page.$eval('#specSum', e => e.textContent) === 'colado: 2 peças' && await page.$eval('#rTxt', e => e.value) === '', 'colar a resposta no passo 3 monta o modelo, e a aba Spec resume', await page.$eval('#specSum', e => e.textContent)); }

  console.log('interface');
  await page.$eval('#bGuide', b => b.click()); const guia = await page.evaluate(() => window.__copy);
  await page.$eval('#bFix', b => b.click()); const fix = await page.evaluate(() => window.__copy);
  is(guia.includes('engrenagem') && fix.includes('SPEC ATUAL') && !fix.includes('KIT ('), 'copia guia e correção, e a correção não repete o kit');
  { const copia = async () => { await page.$eval('#bGuide', b => b.click()); return page.evaluate(() => window.__copy) }, liga = t => page.$eval('#temas [data-tema=' + t + ']', b => b.click()), ligados = () => page.$$eval('#temas [aria-pressed=true]', l => l.map(b => b.dataset.tema).join());
    is(await ligados() === 'tudo' && /"humano": corpo/.test(guia) && /"engrenagem": \[/.test(guia), 'sem escolher, o pedido leva tudo', await ligados());
    await liga('pessoa'); const pes = await copia(); is(await ligados() === 'pessoa' && /"humano": corpo/.test(pes) && /RECEITA/.test(pes) && !/"engrenagem": \[/.test(pes) && pes.length < guia.length, 'escolher um tema muda o pedido copiado', [await ligados(), pes.length]);
    await liga('maquina'); const dois = await copia(); is(await ligados() === 'pessoa,maquina' && /"humano": corpo/.test(dois) && /"engrenagem": \[/.test(dois), 'dá pra marcar mais de um', await ligados());
    await liga('pessoa'); await liga('maquina'); is(await ligados() === 'tudo' && await copia() === guia, 'desmarcar todos volta pra tudo', await ligados());
    await liga('bicho'); await liga('tudo'); is(await ligados() === 'tudo' && await copia() === guia, 'e clicar em tudo limpa os temas', await ligados()) }
  await apply('{"nome":"m","partes":[{"nome":"ruim","tipo":"massa","bolas":[[0,0,0,-1]]},{"nome":"vazia","tipo":"massa"},{"nome":"tubo_torto","tipo":"massa","tubos":[[[0,0,0,0.1]]]},{"nome":"ok","tipo":"caixa"},{"nome":"boa","tipo":"massa","pos":[0.5,0,0],"bolas":[[0,0,0,0.1]]}]}');
  l = await logs(); const tris = Number(await page.$eval('#sTris', e => e.textContent.replace(/\D/g, '')));
  is(l.some(x => /"ruim"\) ignorada.*raio/.test(x)) && l.some(x => /"vazia"\) ignorada.*bolas/.test(x)) && l.some(x => /"tubo_torto"\) ignorada/.test(x)), 'massa inválida vira aviso em português');
  is(tris > 800 && !l.some(x => /"(ok|boa)"\) ignorada/.test(x)), 'massa inválida não derruba o resto (' + tris + ' triângulos)');
  is(guia.includes('"massa"') && guia.includes('facetado'), 'guia documenta massa e organico facetado');
  for (const t of ['gpt', 'anim', 'vistas', 'spec', 'arq']) {
    await page.click('#t_' + t);
    is(eq(await page.$$eval('.pane', p => p.filter(x => !x.hidden).map(x => x.id)), ['p_' + t]), 'aba ' + t);
  }
  const aberto = () => page.$$eval('.pane', p => p.filter(x => !x.hidden).map(x => x.id).join());
  await page.click('#t_gerar'); const lembrou = await aberto(); await page.click('#t_criar'); is(lembrou === 'p_gpt' && await aberto() === 'p_criar', 'a aba Gerar lembra o caminho e troca pra copiar e colar', [lembrou, await aberto()]);
  for (const w of [1440, 1100, 920, 420]) {
    await page.setViewport({ width: w, height: 900 });
    is(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sem rolagem lateral em ' + w + ' px');
  }
  console.log(`  caracteres: guia ${guia.length}, pedido de correção ${fix.length}, spec ${JSON.stringify(orig).length}`);
} finally { await browser.close() }
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo');
process.exit(fails ? 1 : 0);
