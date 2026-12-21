// Peça rachada: geometria das placas e do miolo, e a força do brilho chegando no Blender e no Godot.
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), out = resolve(here, 'out/rachada');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))) };
const U = [[0, 0], [1, 0], [1, 1], [.7, 1], [.7, .3], [.3, .3], [.3, 1], [0, 1]]; // côncavo: o corte tem que separar as duas pernas
const part = o => ({ nome: 'r', tipo: 'rachada', contorno: U, espessura: .1, placas: 14, fenda: .02, semente: 3, material: 'basalto', miolo: 'lava', ...o });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
try {
  const page = await browser.newPage(); page.on('pageerror', e => is(false, 'erro na página: ' + e.message));
  await (await browser.target().createCDPSession()).send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: out, eventsEnabled: true });
  await page.goto(pathToFileURL(resolve(here, '../public/index.html')).href, { waitUntil: 'networkidle0' });
  await page.evaluate(() => { const add = THREE.Object3D.prototype.add; THREE.Object3D.prototype.add = function (o) { if (o && o.userData && o.userData.built) window.__root = o; return add.apply(this, arguments) } });
  const apply = async s => { if (s && typeof s === 'object') s = { sombra: 0, ...s }; await page.$eval('#specTxt', (e, v) => { e.value = v }, JSON.stringify(s)); await page.$eval('#bApply', b => b.click()) };
  const medir = C => page.evaluate(C => {
    const r = {}, seg = (x, y) => Math.min(...C.map((a, i) => { const b = C[(i + 1) % C.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) }));
    const dentro = (x, y) => C.reduce((s, a, i) => { const b = C[(i + C.length - 1) % C.length]; return a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !s : s }, false);
    __root.updateMatrixWorld(true); const pl = __root.getObjectByName('placas'), mi = __root.getObjectByName('miolo');
    for (const m of [pl, mi]) {
      const p = m.geometry.attributes.position.array, E = {}, k = i => [0, 1, 2].map(j => Math.round(p[i + j] * 1e5)).join(); let vol = 0, fora = 0, nan = 0;
      for (let i = 0; i < p.length; i += 9) {
        const [a, b, c] = [i, i + 3, i + 6], [x, y, z, u, v, w, q, s, t] = p.slice(i, i + 9); vol += (x * (v * t - w * s) + y * (w * q - u * t) + z * (u * s - v * q)) / 6;
        for (const [g, h] of [[a, b], [b, c], [c, a]]) { const K = k(g) + '|' + k(h); E[K] = (E[K] || 0) + 1 }
        for (const g of [a, b, c]) { if (!isFinite(p[g] + p[g + 1] + p[g + 2])) nan++; if (!dentro(p[g], p[g + 1]) && seg(p[g], p[g + 1]) > 1e-4) fora++ }
      }
      const abertas = Object.keys(E).filter(K => { const [g, h] = K.split('|'); return g !== h && E[K] !== E[h + '|' + g] }).length;
      r[m.name] = { tris: p.length / 9, vol, fora, nan, abertas };
    }
    // olhando de frente: nunca vê através, e uma parte do que se vê é o miolo
    const rc = new THREE.Raycaster(), xs = C.map(q => q[0]), ys = C.map(q => q[1]), o = __root.getObjectByName('r'), hit = { placas: 0, miolo: 0, furo: 0 }; r.frio = 0;
    for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { const x = Math.min(...xs) + (i + .37) / 40 * (Math.max(...xs) - Math.min(...xs)), y = Math.min(...ys) + (j + .41) / 40 * (Math.max(...ys) - Math.min(...ys)); if (!dentro(x, y) || seg(x, y) < .012) continue;
      const a = o.localToWorld(new THREE.Vector3(x, y, 5)), b = o.localToWorld(new THREE.Vector3(x, y, 0)); rc.set(a, b.sub(a).normalize()); const h = rc.intersectObject(o, true)[0]; hit[h ? h.object.name : 'furo']++; if (h && h.object.name === 'miolo' && h.uv.x < 1e-5) r.frio++ /* calor zero só existe debaixo da placa: se aparece, o miolo furou ela */ }
    r.luz = hit.miolo / (hit.placas + hit.miolo + hit.furo); r.furo = hit.furo; return r;
  }, C);
  const bom = r => r.placas.vol > 0 && r.miolo.vol > 0 && !r.placas.fora && !r.miolo.fora && !r.placas.nan && !r.miolo.nan && !r.placas.abertas && !r.furo && !r.frio && r.luz > (r.poucas ? .005 : .02) && r.luz < .45;
  console.log('geometria');
  const folha = readFileSync(resolve(here, '../exemplos/espada_lava.spec.json'), 'utf8'), lam = JSON.parse(folha).partes[0].partes[0];
  for (const [n, o] of [['contorno côncavo', {}], ['com fio', { fio: .1 }], ['sem chanfro nem relevo', { chanfro: 0, relevo: 0 }], ['60 placas', { placas: 60, fenda: .01 }], ['2 placas', { placas: 2 }], ['contorno no sentido contrário', { contorno: [...U].reverse() }], ['lâmina da espada', { ...lam, nome: 'r' }]]) {
    await apply({ nome: 't', partes: [part(o)] }); const r = await medir(o.contorno || U); r.poucas = o.placas === 2; is(bom(r), `${n}: fechada, dentro do contorno, sem furo e com luz nas fendas (${r.placas.tris + r.miolo.tris} tris, ${(r.luz * 100).toFixed(0)}% aceso)`, r);
  }
  const ruins = []; for (let k = 1; k <= 120; k++) { await apply({ nome: 't', partes: [part({ semente: k, placas: 5 + k % 50, fio: k % 3 ? 0 : .1 })] }); const r = await medir(U); if (!bom(r)) ruins.push([k, r]) }
  is(!ruins.length, '120 sementes diferentes, todas boas', ruins);
  const pos = () => page.evaluate(() => Array.from(__root.getObjectByName('placas').geometry.attributes.position.array.slice(0, 90)).join());
  await apply({ nome: 't', partes: [part()] }); const a = await pos(); await apply({ nome: 't', partes: [part()] }); const b = await pos(); await apply({ nome: 't', partes: [part({ semente: 4 })] }); is(a === b && a !== await pos(), 'mesma semente repete, outra semente muda');
  await apply({ nome: 't', partes: [{ nome: 'ruim', tipo: 'rachada', contorno: [[0, 0], [1, 1]] }, part({ miolo: 'nada' })] });
  const l = await page.$$eval('#log li span', x => x.slice(0, 4).map(y => y.textContent)); is(l.some(x => /3 pontos/.test(x)) && l.some(x => /"nada" não existe, usei lava/.test(x)), 'contorno ou miolo errado vira aviso', l);

  await apply({ nome: 'brilho', materiais: { forte: { cor: '#ff8000', emissivo: '#ff8000', intensidade_emissiva: 2.5 } }, partes: [part({ escala: .5, pos: [0, 0, 0] }), { nome: 'bloco', tipo: 'caixa', tamanho: [.2, .2, .2], pos: [1, .1, 0], material: 'forte' }] });
  for (const f of ['glb', 'fbx']) { await page.select('#xFmt', f); await page.click('#bExp'); for (let i = 0; i < 200 && !existsSync(resolve(out, 'brilho.' + f)); i++) await new Promise(r => setTimeout(r, 25)) }
} finally { await browser.close() }

const glb = resolve(out, 'brilho.glb'), fbx = resolve(out, 'brilho.fbx'), B = resolve(out, 'blender.json'), G = resolve(out, 'godot.json');
const raw = readFileSync(glb), js = JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12)).toString());
is(js.materials.every(m => (m.emissiveFactor || []).every(v => v <= 1)) && raw.readUInt32LE(8) === raw.length, 'GLB válido: cor emissiva até 1 e tamanho certo', js.materials);
execFileSync(process.env.BLENDER || '/Applications/Blender.app/Contents/MacOS/Blender', ['-b', '--factory-startup', '-P', resolve(here, 'inspect.py'), '--', B, glb, fbx], { stdio: 'pipe' });
// Importa como o editor faz: ler GLB com textura direto por script em modo headless derruba o Godot 4.7, seja de quem for o arquivo
const proj = resolve(out, 'godot'), gd = a => execFileSync(process.env.GODOT || 'godot', ['--headless', '--path', proj, ...a], { stdio: 'pipe', timeout: 120000 });
mkdirSync(proj); copyFileSync(glb, resolve(proj, 'brilho.glb')); writeFileSync(resolve(proj, 'project.godot'), 'config_version=5\n[application]\nconfig/name="teste"\n');
gd(['--import']); gd(['-s', resolve(here, 'inspect.gd'), '--', G, 'res://brilho.glb']);
const got = { ...JSON.parse(readFileSync(B, 'utf8')), ...JSON.parse(readFileSync(G, 'utf8')) };
for (const w of ['glb', 'godot_glb']) { const m = got[w].meshes; is(Math.abs(m.miolo.mat.emisStr - 3) < .01 && m.miolo.mat.emisTex && Math.abs(m.bloco.mat.emisStr - 2.5) < .01, w + ': lava com força 3 e degradê, material forte com 2,5', [m.miolo?.mat, m.bloco?.mat]) }
for (const w of ['fbx_novo', 'fbx_classico']) { const m = got[w].meshes.miolo.mat; is(Math.abs(m.emisStr - 3) < .01 && m.emis[0] > .9 && m.emis[2] < .05, w + ': lava acesa em cor lisa (FBX não leva o degradê)', m) }
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
