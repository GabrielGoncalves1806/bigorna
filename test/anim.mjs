// Seleção múltipla, grupos, travas, menu do botão direito e animação, com mouse e teclado de verdade. O GLB animado é conferido no Godot e no Blender.
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), out = resolve(here, 'out/anim');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))) };
const near = (a, b, t = 2e-3) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= t);
const nearQ = (a, b, t = 5e-3) => near(a, b, t) || near(a, b.map(v => -v), t);
const SPEC = { nome: 'teste_anim', partes: [
  { nome: 'a', tipo: 'caixa', tamanho: [.2, .2, .2], pos: [-.5, .1, 0], rot: [0, 30, 0], material: 'osso' },
  { nome: 'b', tipo: 'caixa', tamanho: [.2, .2, .2], pos: [.5, .1, 0], material: 'cobre' },
  { nome: 'braco', tipo: 'grupo', pos: [0, .5, .3], rot: [20, 35, 50], escala: 1.5, material: 'laranja', partes: [{ nome: 'haste', tipo: 'cilindro', tamanho: [.03, .3], pos: [0, .15, 0] }, { nome: 'bico', tipo: 'cone', tamanho: [.05, .1], pos: [0, .35, 0] }] },
  { nome: 'eng', tipo: 'engrenagem', tamanho: [.1, .03], pos: [0, 1, 0], rot: [0, 0, 90], material: 'metal', repetir: { n: 2, passo: [.3, 0, 0] } },
  { nome: 'asa', tipo: 'caixa', tamanho: [.3, .05, .1], pos: [.6, 1.4, 0], rot: [0, 20, 30], material: 'aco', espelhar: 'x' },
  { nome: 'porta', tipo: 'caixa', tamanho: [.2, .3, .03], pos: [-.8, .5, 0], material: 'grafite' }],
  animacoes: { ligada: [{ alvo: 'eng', faz: 'girar', eixo: 'y', voltas: 1, tempo: 2, alternar: true }, { alvo: 'asa', faz: 'balancar', eixo: 'z', graus: 30, tempo: 1 }, { alvo: 'porta', faz: 'deslizar', ate: [0, 0, .2], tempo: 3 }],
    abrir: [{ alvo: 'porta', faz: 'deslizar', ate: [.1, 0, 0], modo: 'ida', tempo: 1.5 }] } };
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
let poses;
try {
  const page = await browser.newPage(); await page.setViewport({ width: 1440, height: 900 });
  page.on('pageerror', e => is(false, 'erro na página: ' + e.message));
  await (await browser.target().createCDPSession()).send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: out, eventsEnabled: true });
  await page.goto(pathToFileURL(resolve(here, '../public/index.html')).href, { waitUntil: 'networkidle0' });
  await page.evaluate(() => {
    const add = THREE.Object3D.prototype.add; THREE.Object3D.prototype.add = function (o) { if (o && o.userData && o.userData.built) window.__root = o; return add.apply(this, arguments) };
    const sfc = THREE.Raycaster.prototype.setFromCamera; THREE.Raycaster.prototype.setFromCamera = function (n, c) { window.__cam = c; return sfc.apply(this, arguments) };
  });
  const spec = async () => JSON.parse(await page.$eval('#specTxt', e => e.value));
  const apply = async s => { await page.$eval('#specTxt', (e, v) => { e.value = v }, typeof s === 'string' ? s : JSON.stringify(s)); await page.$eval('#bApply', b => b.click()); return spec() };
  const logs = () => page.$$eval('#log li span', l => l.map(x => x.textContent));
  const find = (s, n) => { let r; (function w(l, p) { l.forEach(q => { if (q.nome === n) r = { ...q, _p: p }; w(q.partes || [], p ? p + '/' + q.nome : q.nome) }) })(s.partes, ''); return r };
  const row = async n => (await page.evaluateHandle(n => [...document.querySelectorAll('.titem')].find(l => l.children[1].textContent === n), n)).asElement();
  const pick = async (n, ...more) => { await (await row(n)).click(); for (const m of more) { await page.keyboard.down('Shift'); await (await row(m)).click(); await page.keyboard.up('Shift') } };
  const menu = async (n, item) => { await (await row(n)).click({ button: 'right' }); return choose(item) };
  const choose = item => page.evaluate(t => { const b = [...document.querySelectorAll('#menu button')].find(x => x.children[0].textContent.trim() === t); if (!b || b.disabled) return false; b.click(); return true }, item);
  // caixa exata de cada malha no mundo
  const boxes = () => page.evaluate(() => { const r = {}; __root.updateMatrixWorld(true); __root.traverse(m => { if (!m.isMesh) return; const b = new THREE.Box3(), p = m.geometry.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); r[m.name] = [...b.min.toArray(), ...b.max.toArray(), m.material.name] }); return r });
  const same = (a, b, only) => Object.keys(a).filter(k => !only || only.includes(k)).every(k => b[k] && a[k][6] === b[k][6] && near(a[k].slice(0, 6), b[k].slice(0, 6)));

  console.log('grupos');
  await apply(SPEC); const b0 = await boxes();
  await pick('a', 'b'); is(await page.$$eval('.titem.on', l => l.length) === 2, 'shift+clique soma na seleção');
  await page.keyboard.down('Meta'); await page.keyboard.press('g'); await page.keyboard.up('Meta');
  let s = await spec(), g = find(s, 'grupo');
  is(g && g.partes.map(p => p.nome).sort().join() === 'a,b' && near(g.pos, [-.0183, .1, 0]) && await page.$$eval('.titem.on', l => l.length) === 1, '⌘G agrupa com o pivô no meio e deixa só o grupo selecionado', g); // -.0183: "a" está girada e ocupa mais espaço
  is(same(b0, await boxes()), 'agrupar não tira nada do lugar');
  is(await menu('a', 'braco'), 'menu oferece o grupo de destino'); s = await spec();
  is(find(s, 'a')._p === 'braco' && same(b0, await boxes()), 'mover pra grupo girado e escalado mantém lugar, tamanho e cor');
  await menu('haste', 'Raiz do modelo'); s = await spec();
  is(find(s, 'haste')._p === '' && find(s, 'haste').material === 'laranja' && same(b0, await boxes()), 'sair pra raiz leva a cor herdada');
  await menu('eng', 'braco'); is(same(b0, await boxes()), 'peça repetida muda de grupo com as cópias no lugar');
  await pick('braco'); await menu('braco', 'Desfazer grupo'); s = await spec();
  is(!find(s, 'braco') && find(s, 'bico')._p === '' && same(b0, await boxes()), 'desfazer grupo mantém tudo no lugar');
  await apply(SPEC); await menu('bico', 'Usar como pivô do grupo'); s = await spec();
  is(near(find(s, 'bico').pos, [0, 0, 0]) && same(b0, await boxes()), 'trocar o pivô não move nada na tela');
  await menu('braco', 'Pivô no centro do grupo'); is(!near(find(await spec(), 'bico').pos, [0, 0, 0]) && same(b0, await boxes()), 'pivô no centro também não');
  await (await row('braco')).click({ button: 'right' }); is(!(await choose('braco')), 'grupo não é oferecido pra ele mesmo'); await page.keyboard.press('Escape');
  is(await page.$eval('#menu', m => m.hidden), 'Esc fecha o menu');
  const drag = (from, to) => page.evaluate((f, t) => { const r = n => [...document.querySelectorAll('.titem')].find(l => l.children[1].textContent === n), d = new DataTransfer(), ev = (e, n) => { const b = r(n).getBoundingClientRect(); r(n).dispatchEvent(new DragEvent(e, { bubbles: true, cancelable: true, dataTransfer: d, clientY: b.top + b.height / 2 })) }; ev('dragstart', f); ev('dragover', t); ev('drop', t) }, from, to);
  await drag('b', 'braco'); is(find(await spec(), 'b')._p === 'braco' && same(b0, await boxes()), 'arrastar na lista põe no grupo');

  await apply(SPEC); await pick('a'); await page.keyboard.down('Meta'); await (await row('eng')).click(); await page.keyboard.up('Meta');
  const on = () => page.$$eval('.titem.on', l => l.map(x => x.children[1].textContent).join());
  is(await on() === 'a,eng', 'cmd+clique soma só aquela', await on());
  await page.keyboard.down('Control'); await (await row('porta')).click(); await page.keyboard.up('Control'); is(await on() === 'a,eng,porta' && await page.$eval('#menu', m => m.hidden), 'ctrl+clique também, sem abrir o menu', await on());
  await page.evaluate(() => [...document.querySelectorAll('.titem')].find(l => l.children[1].textContent === 'b').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, ctrlKey: true, button: 0 })));
  is(await on() === 'a,b,eng,porta' && await page.$eval('#menu', m => m.hidden), 'inclusive do jeito que o Mac entrega o ctrl+clique', await on());
  await pick('eng', 'porta'); is(await on() === 'eng,asa,porta', 'shift na lista pega o intervalo', await on());

  console.log('um grupo só');
  await apply(SPEC); await pick('a'); await page.select('#xGrp', '2'); s = await spec();
  is(find(s, 'a')._p === 'braco' && s.partes.length === 5, 'campo Grupo troca de grupo');
  await (await row('a')).click({ button: 'right' }); is(await page.$$eval('#menu button', l => l.filter(b => b.children[1].textContent === '✓').map(b => b.children[0].textContent).join()) === 'braco', 'menu marca o grupo atual, e só ele'); await page.keyboard.press('Escape');
  await page.evaluate(() => [...document.querySelectorAll('.titem')].find(l => l.children[1].textContent === 'braco').children[0].click());
  is(!(await row('haste')), 'recolhe o grupo'); await pick('b'); await page.select('#xGrp', ''); await page.keyboard.press('ArrowDown');
  await page.click('#tDn'); is(!(await row('haste')) && await row('eng'), 'mudar a ordem não abre nem fecha outro grupo');
  await page.type('#tFind', 'HAS'); is(await row('haste') && await row('braco') && !(await row('eng')), 'busca acha a peça dentro do grupo recolhido'); await page.$eval('#tFind', e => { e.value = ''; e.dispatchEvent(new Event('input')) });
  let fundo = { nome: 'z', tipo: 'caixa' }; for (let i = 6; i > 0; i--) fundo = { nome: 'g' + i, tipo: 'grupo', partes: [fundo, { nome: 'y' + i, tipo: 'caixa' }] };
  await apply({ nome: 'fundo', partes: [fundo, { nome: 'solto', tipo: 'grupo', partes: [{ nome: 'k', tipo: 'caixa' }] }] }); await drag('solto', 'g6'); await pick('z'); await page.keyboard.down('Meta'); await page.keyboard.press('g'); await page.keyboard.up('Meta'); s = await spec();
  is(find(s, 'solto')._p === '' && find(s, 'z')._p === 'g1/g2/g3/g4/g5/g6' && Object.keys(await boxes()).length === 8, 'não deixa passar do limite, que faria a peça sumir do 3D');
  await drag('k', 'g1'); is(!find(await spec(), 'solto'), 'grupo que ficou vazio some');
  const fz = await page.evaluate(raw => {
    let a = 11; const R = n => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % n }, $ = i => document.getElementById(i);
    const s0 = JSON.parse(raw); let N = 0; (function t(l) { l.forEach(q => { if (q.partes) t(q.partes); else q.semente = ++N }) })(s0.partes);
    $('specTxt').value = JSON.stringify(s0); $('bApply').click(); $('tFold').click(); const malhas = () => { let m = 0; __root.traverse(o => { if (o.isMesh) m++ }); return m }, M = malhas(), bad = [], stat = {};
    for (let i = 0; i < 150; i++) {
      const rows = [...document.querySelectorAll('.titem')], r = rows[R(rows.length)]; let op = 'arrastar';
      if (R(3) === 0) { const t = rows[R(rows.length)], d = new DataTransfer(), y = t.getBoundingClientRect().top + (R(2) ? 2 : 14), ev = (e, n) => n.dispatchEvent(new DragEvent(e, { bubbles: true, cancelable: true, dataTransfer: d, clientY: y })); ev('dragstart', r); ev('dragover', t); ev('drop', t); ev('dragend', r) }
      else {
        r.click(); for (let k = R(3); k > 0; k--) { const q = [...document.querySelectorAll('.titem')]; q[R(q.length)].dispatchEvent(new MouseEvent('click', { bubbles: true, metaKey: true })) }
        const on = document.querySelector('.titem.on'); if (!on) continue; on.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }));
        const l = [...document.querySelectorAll('#menu button')].filter(b => !b.disabled && !/Apagar|Duplicar|Travar|Animar|item|Renomear|Selecionar/.test(b.textContent)), g = l.filter(b => /rupo|grupar/.test(b.textContent)), c = R(2) && g.length ? g[R(g.length)] : l[R(l.length)]; if (!c) continue; op = g.includes(c) ? c.children[0].textContent : 'mover'; c.click();
      }
      stat[op] = (stat[op] || 0) + 1;
      const ids = []; let prof = 0; (function w(l, d) { l.forEach(q => { if (q.partes) { prof = Math.max(prof, d); w(q.partes, d + 1) } else ids.push(q.semente) }) })(JSON.parse($('specTxt').value).partes, 1);
      if (ids.length !== N || new Set(ids).size !== N || prof > 6 || malhas() !== M) bad.push([i, op, ids.length, prof, malhas()]);
    }
    return { bad: bad.slice(0, 3), stat };
  }, readFileSync(resolve(here, '../exemplos/pulverizador_v3.spec.json'), 'utf8'));
  is(!fz.bad.length && Object.keys(fz.stat).length >= 5, '150 trocas aleatórias: cada peça sempre em um lugar só, e nenhuma some do 3D', fz);

  console.log('itens salvos');
  const esp = { nome: 'rolo', materiais: { ferrugem: { cor: '#884422' } }, partes: [{ nome: 'suporte', tipo: 'grupo', pos: [.4, .5, 0], rot: [0, 0, 20], escala: 2, material: 'ferrugem', partes: [{ nome: 'eixo', tipo: 'cilindro', tamanho: [.05, .6], rot: [0, 0, 90] }, ...[0, 1, 2, 3].map(i => ({ nome: 'espinho_' + i, tipo: 'cone', tamanho: [.03, .1], pos: [-.2 + i * .13, .08, 0] }))] }] };
  const itens = () => page.$$eval('#items b', l => l.map(x => x.textContent).join());
  await apply(SPEC); await pick('a', 'b'); is(await menu('a', 'Agrupar e salvar como item') && find(await spec(), 'grupo').partes.length === 2 && await itens() === 'grupo', 'menu agrupa e salva de uma vez', await itens());
  await page.evaluate(() => { document.querySelector('#items .del').click(); document.querySelector('#items .del').click() });
  await apply(esp); await pick('eixo', 'espinho_3'); await menu('eixo', 'Agrupar e salvar como item'); s = await spec();
  is(!find(s, 'grupo') && find(s, 'suporte').partes.length === 5 && await itens() === 'suporte', 'se já é tudo que tem no grupo, salva ele mesmo, sem criar outro por cima', await itens());
  await pick('suporte'); await page.click('#t_anim'); await page.click('[data-mv=girar]'); await page.$eval('#xName', e => { e.value = 'rolo'; e.dispatchEvent(new Event('change')) }); await menu('rolo', 'Salvar como item');
  const size = b => [0, 1, 2].map(i => Math.max(...Object.values(b).map(v => v[i + 3])) - Math.min(...Object.values(b).map(v => v[i]))), antes = size(await boxes());
  await page.reload({ waitUntil: 'networkidle0' }); await page.evaluate(() => { const add = THREE.Object3D.prototype.add; THREE.Object3D.prototype.add = function (o) { if (o && o.userData && o.userData.built) window.__root = o; return add.apply(this, arguments) }; const f = THREE.Raycaster.prototype.setFromCamera; THREE.Raycaster.prototype.setFromCamera = function (n, c) { window.__cam = c; return f.apply(this, arguments) } });
  await apply({ nome: 'outro', materiais: { ferrugem: { cor: '#00ff00' } }, partes: [] });
  await page.click('#t_arq'); await (await page.$('#items .open')).click(); s = await spec();
  is(near(size(await boxes()), antes) && s.partes[0].material === 'ferrugem_2' && s.materiais.ferrugem.cor === '#00ff00' && s.materiais.ferrugem_2.cor === '#884422', 'entra em outro modelo com o mesmo tamanho e cor, sem trocar a cor de ninguém', [size(await boxes()), antes]);
  await page.$eval('#nType', e => { e.value = [...e.options].find(o => o.value.startsWith('item:')).value }); await page.click('#nAdd'); s = await spec();
  is(s.partes.length === 2 && s.animacoes.ligada.map(m => m.alvo).join() === 'rolo,rolo_2' && Object.keys(s.materiais).length === 2, 'entra de novo pela lista de peças, e cada cópia leva sua animação', s.animacoes);
  is(await page.$$eval('#items img', l => l.length === 2 && l.every(i => i.src.length > 800)), 'itens têm miniatura');
  await page.screenshot({ path: resolve(out, 'itens.png') });
  await page.click('#items .del'); await page.click('#items .del'); is((await page.$$('#items li')).length === 1 && (await spec()).partes.length === 2, 'apagar o item não tira do modelo');

  console.log('travas');
  await apply(SPEC); await pick('a'); await page.keyboard.press('l');
  is(find(await spec(), 'a').travado === true && await page.$eval('#xp0', e => e.disabled) && !(await page.$eval('#xName', e => e.disabled)), 'L trava a posição, e o nome continua livre');
  await page.keyboard.press('Delete'); is(find(await spec(), 'a'), 'não apaga peça travada');
  await (await row('a')).click({ button: 'right' }); is(!(await choose('braco')), 'não troca de grupo'); await page.keyboard.press('Escape');
  await apply('{"mudar":{"a":{"pos":[9,9,9],"travado":null},"b":{"pos":[0.6,0.1,0]}},"remover":["a"]}'); s = await spec();
  is(near(find(s, 'a').pos, [-.5, .1, 0]) && find(s, 'a').travado && find(s, 'b').pos[0] === .6, 'correção da IA não mexe na travada e aplica o resto');
  await page.click('.titem .lk'); is(!find(await spec(), 'a').travado, 'cadeado na lista destrava');
  await pick('braco'); await page.keyboard.press('l'); await pick('haste'); is(await page.$eval('#xp0', e => e.disabled), 'grupo travado trava os filhos');

  console.log('mouse no 3D');
  await apply(SPEC); await page.click('#tFit');
  const screen = (n, off = [0, 0, 0]) => page.evaluate((n, off) => { const o = __root.getObjectByName(n), p = o.getWorldPosition(new THREE.Vector3()), c = __cam, d = c.position.distanceTo(p), k = d * Math.min(1.9 * Math.tan(Math.PI * c.fov / 360) / c.zoom, 7) * .85 / 7; p.add(new THREE.Vector3(...off).multiplyScalar(k)); p.project(c); const r = document.querySelector('#stage canvas').getBoundingClientRect(); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height] }, n, off);
  await page.mouse.click(700, 840); // só pra capturar a câmera
  const frame = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await frame(); let [x, y] = await screen('b'); await page.mouse.click(x, y, { button: 'right' });
  is(!(await page.$eval('#menu', m => m.hidden)) && await page.$eval('#menu p', p => p.textContent) === 'b', 'botão direito na peça abre o menu dela');
  await page.keyboard.press('Escape');
  const pull = async (n, axis) => { await frame(); const f = await screen(n, axis.map(v => v * .75)), t = await screen(n, axis.map(v => v * 2)); await page.mouse.move(...f); await frame(); await page.mouse.down(); await page.mouse.move((f[0] + t[0]) / 2, (f[1] + t[1]) / 2, { steps: 4 }); await page.mouse.move(...t, { steps: 4 }); await page.mouse.up(); await frame() };
  await page.mouse.click(x, y); await frame(); const [x2, y2] = await screen('porta'); await page.keyboard.down('Meta'); await page.mouse.click(x2, y2); await page.keyboard.up('Meta');
  is(await on() === 'b,porta', 'cmd+clique soma no 3D', await on());
  await frame(); const [x3, y3] = await screen('asa'); await page.keyboard.down('Control'); await page.mouse.click(x3, y3); await page.keyboard.up('Control'); is(await on() === 'b,asa,porta', 'ctrl+clique soma no 3D', await on());
  await pick('b', 'a'); await pull('a', [0, 1, 0]); s = await spec();
  const da = find(s, 'a').pos[1] - .1, db = find(s, 'b').pos[1] - .1;
  is(da > .02 && Math.abs(da - db) < 1e-3, 'arrastar move a seleção inteira junto', [da, db]);

  console.log('eixos do mover');
  for (const [nome, peca] of [['peça deitada', { nome: 'x', tipo: 'cilindro', tamanho: [.08, .4], pos: [0, .6, 0], rot: [0, 0, 90] }], ['dentro de grupo girado', { nome: 'g', tipo: 'grupo', pos: [0, .6, 0], rot: [0, 0, 90], partes: [{ nome: 'x', tipo: 'caixa', tamanho: [.2, .2, .2] }] }]]) for (const [cor, e] of [['X', [1, 0, 0]], ['Y', [0, 1, 0]]]) {
    await apply({ nome: 'eixo', partes: [{ nome: 'chao', tipo: 'caixa', tamanho: [2, .05, 2], pos: [0, .025, 0] }, peca] }); await page.click('#tFit'); await frame(); await pick('x'); const on0 = await page.evaluate(() => __root.getObjectByName('x').getWorldPosition(new THREE.Vector3()).toArray());
    await pull('x', e); const dif = await page.evaluate(a => { __root.updateMatrixWorld(true); return __root.getObjectByName('x').getWorldPosition(new THREE.Vector3()).toArray().map((v, i) => v - a[i]) }, on0), k = e.indexOf(1); is(dif[k] > .02 && dif.every((v, i) => i === k || Math.abs(v) < 1e-3), `${nome}: seta ${cor} anda em ${cor}`, dif);
  }
  is((await page.$eval('head > link[rel=icon]', l => l.href)).startsWith('data:image/svg+xml') && await page.evaluate(() => new Promise(r => { const i = new Image(); i.onload = () => r(i.width > 0); i.onerror = () => r(false); i.src = document.querySelector('link[rel=icon]').href })), 'aba do navegador tem ícone, e no head: no body o Chrome ignora');

  console.log('clicar direto na peça');
  await apply(readFileSync(resolve(here, '../exemplos/pulverizador_v3.spec.json'), 'utf8')); await page.click('#tFit'); await frame(); await page.mouse.click(700, 860); await frame();
  // um ponto da tela em que a peça pedida é mesmo a primeira coisa na frente da câmera
  const ponto = n => page.evaluate(n => {
    const c = __cam, r = document.querySelector('#stage canvas').getBoundingClientRect(), rc = new THREE.Raycaster(), o = __root.getObjectByName(n), p = o.geometry.attributes.position, v = new THREE.Vector3(), ctr = o.getWorldPosition(new THREE.Vector3());
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).lerp(ctr, .35).project(c); const x = Math.round(r.left + (v.x + 1) / 2 * r.width), y = Math.round(r.top + (1 - v.y) / 2 * r.height);
      if (document.elementFromPoint(x, y)?.tagName !== 'CANVAS') continue;
      rc.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), c); const h = rc.intersectObject(__root, true)[0]; if (h && h.object === o) return [x, y] }
  }, n);
  const hov = () => page.evaluate(() => document.getElementById('hov').hidden ? null : [document.getElementById('hovN').textContent, document.getElementById('hovG').textContent]);
  const p4 = await ponto('lamina_sup_frente_4'); await page.mouse.move(...p4); await frame();
  is(JSON.stringify(await hov()) === '["lamina_sup_frente (×6)","triturador › rolo_sup"]', 'passar o mouse mostra a peça e o grupo dela', await hov());
  await page.mouse.click(...p4); is(await on() === 'lamina_sup_frente' && !!(await row('lamina_sup_frente')), 'clique no 4º espinho seleciona a peça e abre o grupo na lista', await on());
  await page.keyboard.down('Meta'); await page.mouse.click(...await ponto('disco_inf_3')); await page.mouse.click(...await ponto('engrenagem_miolo')); await page.keyboard.up('Meta');
  is(await on() === 'lamina_sup_frente,disco_inf,engrenagem_miolo', '⌘+clique vai somando peças de grupos diferentes', await on());
  await page.mouse.move(...await ponto('base_branca')); await frame(); await page.screenshot({ path: resolve(out, 'hover.png') });
  await page.mouse.click(...await ponto('base_branca')); await frame(); const [gx, gy] = await screen('base_branca', [0, .6, 0]); const antesG = await page.$eval('#specTxt', e => e.value);
  await page.mouse.move(gx - 40, gy); await page.mouse.move(gx, gy); await frame(); const alvo = await hov(); await page.mouse.click(gx, gy);
  is(alvo && alvo[0].split(' (')[0] === await on() && await on() !== 'base_branca' && antesG === await page.$eval('#specTxt', e => e.value), 'clicar em cima da seta pega a peça de trás, sem mover nada', [alvo, await on()]);
  await page.mouse.move(400, 500); await frame(); is(await hov() === null, 'fora do modelo o rótulo some');
  await page.keyboard.press('s'); await page.mouse.click(...p4); is(await on() === 'lamina_sup_frente', 'modo Selecionar funciona igual', await on()); await page.keyboard.press('o');

  console.log('animação');
  await apply(SPEC); await page.click('#t_anim');
  is(await page.$$eval('#aSel option', l => l.map(o => o.value).join()) === 'ligada,abrir', 'lista as animações');
  const dur = () => page.$eval('#aClock', e => parseFloat(e.textContent.split('/')[1].replace(',', '.')));
  is(await dur() === 6, 'ciclos de 1, 2 e 3 s fecham juntos em 6 s', await dur());
  const seek = async t => { await page.$eval('#aTime', (e, v) => { e.value = v; e.dispatchEvent(new Event('input')) }, t / await dur()); return page.evaluate(() => { const r = {}; __root.updateMatrixWorld(true); __root.traverse(o => { r[o.name] = { p: o.position.toArray(), q: o.quaternion.toArray() } }); return r }) };
  const rest = await seek(0), rel = (p, n) => page.evaluate((a, b) => new THREE.Quaternion(...a).invert().multiply(new THREE.Quaternion(...b)).toArray(), rest[n].q, p[n].q), h = Math.SQRT1_2;
  poses = await seek(.5);
  is(nearQ(await rel(poses, 'eng_1'), [0, h, 0, h]) && nearQ(await rel(poses, 'eng_2'), [0, -h, 0, h]), 'engrenagem gira 90° em 0,5 s e a cópia gira ao contrário');
  const q = await seek(.25), bx = await boxes(); is(nearQ(await rel(q, 'asa'), [0, 0, Math.sin(Math.PI / 12), Math.cos(Math.PI / 12)]), 'balanço chega nos 30°');
  is(near([bx.asa[0], bx.asa[1], bx.asa[2]], [-bx.asa_esp[3], bx.asa_esp[1], bx.asa_esp[2]]) && near([bx.asa[3], bx.asa[4]], [-bx.asa_esp[0], bx.asa_esp[4]]), 'cópia espelhada se move espelhada');
  is(near((await seek(1.5)).porta.p, [-.8, .5, .2]), 'deslizar chega no destino');
  await page.click('#aPlay'); await page.waitForFunction(() => !document.querySelector('#aClock').textContent.startsWith('0,0')); await page.click('#aPlay');
  is(same(b0, await boxes()), 'parar devolve a pose original');

  console.log('play no topo');
  const topo = () => page.evaluate(() => ({ some: document.getElementById('tPlayBox').hidden, txt: document.getElementById('tPlayT').textContent, lista: document.getElementById('tAnim').hidden ? null : [...document.getElementById('tAnim').options].map(o => o.value).join(), qual: document.getElementById('tAnim').value, aba: document.getElementById('aPlay').getAttribute('aria-label') }));
  await page.click('#t_gerar'); let tp = await topo(); is(!tp.some && tp.txt === 'Tocar' && tp.lista === 'ligada,abrir', 'aparece com as animações do modelo', tp);
  await page.click('#tPlay'); await frame(); await frame(); await frame(); tp = await topo(); is(tp.txt === 'Parar' && tp.aba === 'Parar' && !same(b0, await boxes()), 'toca de qualquer aba, junto com o botão da aba Animar', tp);
  await page.select('#tAnim', 'abrir'); tp = await topo(); is(tp.txt === 'Parar' && tp.qual === 'abrir' && await page.$eval('#aSel', e => e.value) === 'abrir', 'escolher outra já toca', tp);
  await page.click('#tPlay'); is((await topo()).txt === 'Tocar' && same(b0, await boxes()), 'parar volta pro lugar');
  await apply({ ...SPEC, animacoes: { ligada: SPEC.animacoes.ligada, vazia: [] } }); is((await topo()).lista === null && !(await topo()).some, 'com uma só, fica só o botão', await topo());
  await apply({ ...SPEC, animacoes: undefined }); is((await topo()).some, 'sem animação, some', await topo());
  await apply(SPEC); await page.click('#t_anim'); await page.select('#aSel', 'ligada');
  for (const w of [1440, 1100, 420]) { await page.setViewport({ width: w, height: 900 }); is(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('bExp').getBoundingClientRect().right <= innerWidth), 'topo cabe em ' + w + ' px') }
  await page.setViewport({ width: 1440, height: 900 }); await page.click('#tPlay'); await frame(); await page.screenshot({ path: resolve(out, 'topo.png') }); await page.click('#tPlay');

  await (await row('porta')).click(); await page.$eval('#xName', e => { e.value = 'tampa'; e.dispatchEvent(new Event('change')) }); s = await spec();
  is(s.animacoes.ligada[2].alvo === 'tampa' && s.animacoes.abrir[0].alvo === 'tampa', 'renomear leva a animação junto');
  await menu('tampa', 'braco'); is((await spec()).animacoes.abrir[0].alvo === 'braco/tampa', 'mudar de grupo também');
  await pick('tampa'); await page.keyboard.press('Delete'); s = await spec(); is(s.animacoes.abrir.length === 0 && s.animacoes.ligada.length === 2, 'apagar a peça tira o movimento');

  await apply({ nome: 'x', partes: [SPEC.partes[0], SPEC.partes[1]] }); await pick('a'); await page.click('[data-mv=deslizar]'); s = await spec();
  is(s.animacoes.ligada[0].alvo === 'a' && s.animacoes.ligada[0].faz === 'deslizar', 'botão cria a animação e o movimento');
  await page.evaluate(() => [...document.querySelectorAll('#aList button')].find(b => /arrastando/.test(b.textContent)).click());
  await pull('a', [0, 1, 0]); s = await spec(); const m = s.animacoes.ligada[0];
  is(m.ate[1] > .02 && Math.abs(m.ate[0]) < 1e-3 && near(s.partes[0].pos, [-.5, .1, 0]), 'marcar arrastando grava o destino sem mover a peça', [m.ate, s.partes[0].pos]);
  await page.evaluate(() => { const i = document.querySelector('[data-f="0tempo"]'); i.value = 4; i.dispatchEvent(new Event('change')) });
  await page.waitForFunction(() => JSON.parse(document.querySelector('#specTxt').value).animacoes.ligada[0].tempo === 4); is(true, 'campo de tempo grava na spec');
  const mov = async () => (await spec()).animacoes.ligada[0], escolhe = async (campo, v) => { await page.select(`[data-f="0${campo}"]`, v); await frame(); await frame(); return [(await mov())[campo], await page.$eval(`[data-f="0${campo}"]`, e => e.value)] };
  is(JSON.stringify(await escolhe('modo', 'ida')) === '["ida","ida"]', 'seletor Modo grava', await mov());
  await escolhe('faz', 'girar');
  for (const e of ['x', 'z', 'y']) is(JSON.stringify(await escolhe('eixo', e)) === `["${e}","${e}"]`, 'seletor Eixo grava ' + e, await mov());
  const tocando = () => page.$eval('#aPlay', b => b.getAttribute('aria-label') === 'Parar');
  is(await tocando(), 'continua tocando depois de marcar o fim e trocar os campos');
  await page.click('#aPlay'); is(!(await tocando()), 'o botão para'); await page.click('#aPlay');
  await escolhe('eixo', 'x'); is((await mov()).eixo === 'x' && await tocando(), 'troca o eixo com a animação tocando, sem parar');
  await page.click('#aPlay'); await escolhe('faz', 'balancar'); is((await escolhe('eixo', 'z'))[0] === 'z', 'Balançar também troca de eixo');
  await page.screenshot({ path: resolve(out, 'animar.png') });
  await apply('{"animacoes":{"ligada":[{"alvo":"b","faz":"pulsar","escala":1.2}],"ruim":[{"alvo":"nada","faz":"girar"}]}}');
  is((await spec()).animacoes.ligada[0].alvo === 'b' && (await logs()).some(l => /"ruim", movimento 1 ignorado/.test(l)), 'correção da IA troca a animação, e alvo errado vira aviso');

  await apply(SPEC); await page.click('#aPlay');
  await page.$eval('#xFmt', e => { e.value = 'glb' }); await page.click('#bExp');
  for (let i = 0; i < 200 && !existsSync(resolve(out, 'teste_anim.glb')); i++) await new Promise(r => setTimeout(r, 25));
} finally { await browser.close() }

const glb = resolve(out, 'teste_anim.glb'), gd = resolve(out, 'godot.json');
execFileSync(process.env.GODOT || 'godot', ['--headless', '-s', resolve(here, 'anim.gd'), '--', gd, glb, '0.5'], { stdio: 'pipe', cwd: out, timeout: 60000 });
const r = JSON.parse(readFileSync(gd, 'utf8')), L = Object.entries(r).find(([k]) => k.startsWith('ligada')), A = Object.entries(r).find(([k]) => k.startsWith('abrir'));
console.log('Godot: ' + Object.keys(r).join(', '));
is(L && A && Math.abs(L[1].len - 6) < .01 && Math.abs(A[1].len - 1.5) < .01, 'chegam as duas, com a duração certa');
is(L && L[1].loop === 1 && A && A[1].loop === 0, 'a contínua repete sozinha e a de abrir não', [L && L[1].loop, A && A[1].loop]);
for (const n of ['eng_1', 'eng_2', 'asa', 'asa_esp']) is(L && L[1].tracks[n]?.q && nearQ(L[1].tracks[n].q, poses[n].q, .01), n + ' na mesma pose da ferramenta em 0,5 s', [L?.[1].tracks[n], poses[n].q]);
is(L && near(L[1].tracks.porta?.p || [], poses.porta.p, .005), 'porta na mesma posição');
const bl = execFileSync(process.env.BLENDER || '/Applications/Blender.app/Contents/MacOS/Blender', ['-b', '--factory-startup', '--python-expr', `import bpy;bpy.ops.import_scene.gltf(filepath=${JSON.stringify(glb)});print("ACOES",sorted(a.name for a in bpy.data.actions))`], { encoding: 'utf8', stdio: 'pipe' }).match(/ACOES.*/)?.[0] || '';
is(/ligada/.test(bl) && /abrir/.test(bl), 'Blender recebe as animações');
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
