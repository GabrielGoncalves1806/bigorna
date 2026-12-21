// Desenhar na página com o mouse: a peça nasce onde foi desenhada e gira em volta do próprio centro.
import puppeteer from 'puppeteer-core';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url), T = req('three'), Motor = req('../public/motor/bigorna.js');
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x)?.slice(0, 500))) };
const perto = (a, b, e = 2e-3) => a.every((v, i) => Math.abs(v - b[i]) < e);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
try {
  const page = await browser.newPage(); await page.setViewport({ width: 1440, height: 900 });
  page.on('pageerror', e => is(false, 'erro na página: ' + e.message));
  await page.goto(pathToFileURL(resolve(here, '../public/index.html')).href, { waitUntil: 'networkidle0' });
  await page.evaluate(() => {
    const add = THREE.Object3D.prototype.add; THREE.Object3D.prototype.add = function (o) { if (o && o.userData && o.userData.built) window.__root = o; return add.apply(this, arguments) };
    const sfc = THREE.Raycaster.prototype.setFromCamera; THREE.Raycaster.prototype.setFromCamera = function (n, c) { window.__cam = c; return sfc.apply(this, arguments) };
    const at = THREE.TransformControls.prototype.attach; THREE.TransformControls.prototype.attach = function (o) { window.__giz = o; return at.apply(this, arguments) };
  });
  const spec = async () => JSON.parse(await page.$eval('#specTxt', e => e.value));
  const aplica = async s => { await page.$eval('#specTxt', (e, v) => { e.value = v }, JSON.stringify(s)); await page.$eval('#bApply', b => b.click()) };
  const tela = p => page.evaluate(p => { const r = document.querySelector('#stage canvas').getBoundingClientRect(), v = new THREE.Vector3(...p).project(__cam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height] }, p);
  const caixa = nome => page.evaluate(nome => { __root.updateMatrixWorld(true); const o = __root.getObjectByName(nome), b = new THREE.Box3().setFromObject(o), g = __giz && new THREE.Vector3().setFromMatrixPosition(__giz.matrixWorld); return { centro: b.getCenter(new THREE.Vector3()).toArray(), min: b.min.toArray(), giz: g && g.toArray() } }, nome);
  /* arrasta de a até b (pontos no mundo), digita a altura e confirma */
  const desenha = async (modo, a, b, h) => {
    await page.click(modo); const r = await page.$eval('#stage canvas', c => { const q = c.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2] });
    await page.mouse.move(...r); const [x0, y0] = await tela(a), [x1, y1] = await tela(b);
    await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2); await page.mouse.move(x1, y1); await page.mouse.up();
    await page.$eval('#vcb', e => { e.value = '' }); await page.type('#vcb', String(h)); await page.keyboard.press('Enter');
    await page.click('#m_orbit'); return (await spec()).partes.at(-1);
  };
  await page.evaluate(() => { const c = document.querySelector('#stage canvas').getBoundingClientRect(); document.querySelector('#stage canvas').dispatchEvent(new PointerEvent('pointermove', { clientX: c.left + 5, clientY: c.top + 5, bubbles: true })) });

  console.log('desenhar em cima de uma mesa');
  const mesa = y => ({ nome: 'mesa', partes: [{ nome: 'tampo', tipo: 'caixa', tamanho: [1, .4, 1], pos: [0, y, 0], chanfro: 0 }] });
  await aplica(mesa(.2)); await page.$eval('#tFit', b => b.click()); await page.mouse.move(700, 450); await page.mouse.move(705, 455); await new Promise(r => setTimeout(r, 300));
  let p = await desenha('#m_rect', [.1, .4, .1], [.3, .4, .3], .2), c = await caixa(p.nome);
  is(p.tipo === 'extrusao' && perto(c.centro, [.2, .5, .2], .03), 'a peça nasce onde foi desenhada', [p, c]);
  is(perto(c.giz, c.centro), 'as setas ficam no centro da peça, e não no chão', c);
  await page.$eval('#xr1', e => { e.value = '45'; e.dispatchEvent(new Event('change')) }); let d = await caixa(p.nome);
  is(perto(d.centro, c.centro), 'girar roda em volta do próprio centro', [c.centro, d.centro]);
  p = await desenha('#m_circle', [-.25, .4, -.1], [-.15, .4, -.1], .3); c = await caixa(p.nome);
  is(perto(c.giz, c.centro) && Math.abs(c.min[1] - .4) < 2e-3, 'círculo também, apoiado na face', [p, c]);

  console.log('peças distribuídas');
  const linha = n => page.evaluate(n => [...document.querySelectorAll('.titem')].find(l => l.children[1].textContent === n).click(), n), log = () => page.$$eval('#log li span', l => l.map(x => x.textContent).join(' | ')), acha = async n => (await spec()).partes.find(q => q.nome === n);
  const cena = { nome: 'd', orcamento_triangulos: 9000, partes: [{ nome: 'chao', tipo: 'caixa', tamanho: [3, .1, 3], pos: [0, .05, 0] }, { nome: 'e', tipo: 'cone', tamanho: [.05, .2], pos: [0, .2, 0], rot: [10, 0, 0], distribuir: { em: 'curva', pontos: [[-1, 0, 0], [0, 0, .5], [1, 0, 0]], n: 5, orientar: 'frente', escala: [.5, 1] } },
    { nome: 'musgo', tipo: 'cone', tamanho: [.02, .04], distribuir: { em: 'superficie', alvo: 'chao', n: 6, lado: 'cima' } }, { nome: 'girado', tipo: 'grupo', rot: [0, 40, 0], partes: [{ nome: 'k', tipo: 'caixa', pos: [0, .3, 0] }] }] };
  await page.evaluate(() => { const at = THREE.TransformControls.prototype.attach; THREE.TransformControls.prototype.attach = function () { window.__tc = this; return at.apply(this, arguments) } });
  await aplica(cena); await linha('e');
  await page.evaluate(() => { const o = __tc.object; __tc.dispatchEvent({ type: 'mouseDown' }); o.position.x += .1; __tc.dispatchEvent({ type: 'objectChange' }); __tc.dispatchEvent({ type: 'mouseUp' }) });
  let e = await acha('e'); is(perto(e.pos, [.1, .2, 0], 1e-3) && perto(e.rot, [10, 0, 0], .01) && e.escala === undefined, 'arrastar move só o que foi arrastado, sem herdar giro e escala da cópia', e);
  is((await spec()).orcamento_triangulos === 9000, 'orçamento continua na spec depois de editar');
  await page.select('#xGrp', '3'); is(await acha('e') && /distribuída nos eixos/.test(await log()), 'não entra em grupo girado, e explica');
  await linha('chao'); await page.$eval('#xName', x => { x.value = 'piso'; x.dispatchEvent(new Event('change')) }); is((await acha('musgo')).distribuir.alvo === 'piso', 'renomear a peça de baixo leva o alvo junto');
  await page.keyboard.press('Delete'); is(await acha('piso') && /espalhada sobre "piso"/.test(await log()), 'não apaga a peça de baixo deixando as cópias órfãs');

  console.log('modelo que a página subiu pro chão');
  await aplica(mesa(0)); p = await desenha('#m_rect', [.1, .4, .1], [.3, .4, .3], .2); c = await caixa(p.nome);
  is(Math.abs(c.min[1] - .4) < 2e-3 && perto(c.giz, c.centro), 'a peça encosta na face clicada, sem flutuar', [p, c]);

  if (Motor.criar(T).centrarExtrusoes) {
    console.log('modelos salvos antes');
    const ex = (nome, o) => ({ nome, tipo: 'extrusao', plano: { origem: [.4, .4, .3], normal: [0, 1, 0], u: [1, 0, 0] }, forma: { tipo: 'retangulo', w: .2, h: .1 }, altura: .2, material: 'osso', ...o });
    const antigo = { nome: 'antigo', sombra: 0, partes: [ex('simples'), ex('mexida', { pos: [.1, .2, -.3], rot: [20, 35, 50], escala: [1, 2, .5] }), ex('repetida', { repetir: { n: 3, passo: [.3, 0, 0] } }), ex('espelhada', { espelhar: 'x' }),
      { nome: 'g', tipo: 'grupo', pos: [0, .5, 0], rot: [0, 30, 0], partes: [ex('dentro', { plano: { origem: [0, .1, .5], normal: [0, 0, 1], u: [1, 0, 0] } }), ex('puxada', { altura: -.2 })] }, ex('gira'), ex('presa', { travado: true })], animacoes: { ligada: [{ alvo: 'gira', faz: 'girar', eixo: 'y', voltas: 1, tempo: 2 }] } };
    /* todos os vértices no mundo, na ordem em que saem */
    const pontos = s => { const M = Motor.criar(T), r = M.buildSpec(s), l = []; r.root.updateMatrixWorld(true); r.root.traverse(o => { if (!o.isMesh) return; const q = o.geometry.attributes.position, v = new T.Vector3(); for (let i = 0; i < q.count; i++) l.push(...v.fromBufferAttribute(q, i).applyMatrix4(o.matrixWorld).toArray()) }); return l };
    await aplica(antigo); const novo = await spec(), A = pontos(antigo), B = pontos(novo), pior = Math.max(...A.map((v, i) => Math.abs(v - B[i])));
    is(A.length === B.length && pior < 5e-4, 'abrem com cada vértice no mesmo lugar', pior);
    const n = k => novo.partes.find(q => q.nome === k);
    is(perto(n('simples').pos, [.4, .5, .3]) && n('repetida').pos && n('mexida').pos[0] !== .1 && novo.partes[4].partes.every(q => q.pos), 'e com o pivô no centro da peça', novo.partes.map(q => q.pos));
    is(!n('gira').pos && !n('presa').pos, 'a que já tem animação e a travada ficam como estavam', [n('gira'), n('presa')]);
    await aplica(novo); is(JSON.stringify(await spec()) === JSON.stringify(novo), 'abrir de novo não mexe mais em nada');
  } else is(false, 'motor ainda não centra peças desenhadas antigas');
} finally { await browser.close() }
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
