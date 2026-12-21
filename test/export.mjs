// Ponta a ponta: abre a ferramenta no Chrome, exporta pelo botão e confere no Blender e no Godot, peça por peça.
// Uso: node test/export.mjs [pagina.html] [--stub]   (--stub finge o claude.ai, que recusa .glb e .fbx soltos)
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), stub = args.includes('--stub');
const out = resolve(here, 'out', stub ? 'claude' : 'local');
const page0 = resolve(args.find(a => !a.startsWith('--')) || resolve(here, '../public/index.html'));
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BLENDER = process.env.BLENDER || '/Applications/Blender.app/Contents/MacOS/Blender';
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const fails = [], bad = m => { fails.push(m); console.log('  FALHA ' + m) }, ok = m => console.log('  ok    ' + m);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=metal'] });
let expected;
try {
  const page = await browser.newPage();
  page.on('pageerror', e => bad('erro na página: ' + e.message));
  if (stub) await page.evaluateOnNewDocument(() => {
    window.claude = { use: async n => n !== 'downloads' ? null : { save: async ({ filename, data }) => {
      if (!/\.(zip|stl|json)$/.test(filename)) throw { code: 'rejected_extension' };
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; a.click();
    } } };
  });
  const cdp = await browser.target().createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: out, eventsEnabled: true });
  // Observa a cena que a própria página monta, sem precisar expor nada nela
  await page.evaluateOnNewDocument(() => {
    let T; Object.defineProperty(window, 'THREE', { configurable: true, get: () => T, set: v => { T = v } });
    addEventListener('DOMContentLoaded', () => {});
    window.__watch = () => { const add = T.Object3D.prototype.add; T.Object3D.prototype.add = function (o) { if (o && o.userData && o.userData.built) window.__root = o; return add.apply(this, arguments) } };
  });
  await page.goto(pathToFileURL(page0).href, { waitUntil: 'networkidle0' });
  await page.evaluate(() => window.__watch());
  await page.$eval('#specTxt', (t, v) => { t.value = v }, JSON.stringify({ sombra: 0, ...JSON.parse(readFileSync(resolve(here, 'fixture.spec.json'), 'utf8')) }));/* sem sombra: aqui se confere forma e cor puras (sombra.mjs cuida do resto) */
  await page.$eval('#bApply', b => b.click());
  expected = await page.evaluate(() => {
    const r = window.__root, res = []; r.updateMatrixWorld(true);
    r.traverse(m => {
      if (!m.isMesh) return;
      const p = m.geometry.attributes.position, v = new THREE.Vector3(), b = new THREE.Box3();
      for (let i = 0; i < p.count; i++) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld));
      const M = m.material;
      res.push({ name: m.name, min: b.min.toArray(), max: b.max.toArray(), parent: m.parent.name,
        tris: (m.geometry.index ? m.geometry.index.count : p.count) / 3,
        mat: { name: M.name, tons: !!M.map, color: M.color.toArray(), rough: M.roughness, metal: M.metalness, alpha: M.transparent ? M.opacity : 1, emis: M.emissive.toArray(), emisStr: M.emissiveIntensity } });
    });
    return res;
  });
  // Geometria: faces pra fora (volume positivo), normais de acordo com as faces, e espelho simétrico
  for (const m of await page.evaluate(() => {
    const out = [], A = new THREE.Vector3(), B = A.clone(), C = A.clone(), N = A.clone(), F = A.clone();
    window.__root.traverse(m => {
      if (!m.isMesh) return;
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, ix = g.index; let vol = 0, contra = 0;
      for (let i = 0; i < (ix ? ix.count : p.count); i += 3) {
        const [a, b, c] = [0, 1, 2].map(k => ix ? ix.getX(i + k) : i + k);
        A.fromBufferAttribute(p, a); B.fromBufferAttribute(p, b); C.fromBufferAttribute(p, c);
        vol += A.dot(F.crossVectors(B, C)) / 6;
        F.subVectors(B, A).cross(N.subVectors(C, A));
        if (F.length() > 1e-10 && F.dot(N.fromBufferAttribute(n, a)) < 0) contra++;
      }
      if (!(vol > 0)) out.push(m.name + ' virada do avesso (volume ' + vol + ')');
      if (contra) out.push(m.name + ': ' + contra + ' normais contra a face');
    });
    return out;
  })) bad(m);
  // Massa: malha fechada (cada aresta orientada usada uma vez e o par inverso uma vez), sem triângulo degenerado
  for (const m of await page.evaluate(() => {
    const out = [];
    window.__root.traverse(m => {
      if (!m.isMesh || !/^(bicho|ombro)/.test(m.name)) return;
      const g = m.geometry, p = g.attributes.position, ix = g.index, E = {}; let deg = 0, open = 0;
      if (!ix) { out.push(m.name + ': malha sem índice'); return }
      for (let i = 0; i < ix.count; i += 3) {
        const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
        if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) { deg++; continue }
        const a = new THREE.Vector3().fromBufferAttribute(p, t[0]), b = new THREE.Vector3().fromBufferAttribute(p, t[1]), c = new THREE.Vector3().fromBufferAttribute(p, t[2]);
        if (b.sub(a).cross(c.sub(a)).length() < 1e-10) deg++;
        for (let k = 0; k < 3; k++) { const e = t[k] + '_' + t[(k + 1) % 3]; E[e] = (E[e] || 0) + 1 }
      }
      for (const e in E) { const [u, v] = e.split('_'); if (E[e] !== 1 || E[v + '_' + u] !== 1) open++ }
      if (deg) out.push(m.name + ': ' + deg + ' triângulos degenerados');
      if (open) out.push(m.name + ': ' + open + ' arestas que não fecham');
      const tr = ix.count / 3; if (tr < 800 || tr > 4000) out.push(m.name + ': ' + tr + ' triângulos fora de 800 a 4000');
    });
    return out;
  })) bad(m);
  const pares = expected.filter(e => e.name.endsWith('_esp'));
  if (pares.length !== 4) bad('esperava 4 peças espelhadas, vieram ' + pares.length);
  for (const e of pares) {
    const o = expected.find(x => x.name === e.name.slice(0, -4));
    if (Math.abs(o.min[0] + e.max[0]) > 1e-5 || Math.abs(o.max[0] + e.min[0]) > 1e-5 || [1, 2].some(i => Math.abs(o.min[i] - e.min[i]) > 1e-5 || Math.abs(o.max[i] - e.max[i]) > 1e-5)) bad(e.name + ' não é o espelho de ' + o.name);
  }
  for (const fmt of ['glb', 'fbx', 'stlz']) {
    const state = await page.evaluate(f => { const s = document.getElementById('xFmt'), b = document.getElementById('bExp'); s.value = f; s.dispatchEvent(new Event('change')); if (b.disabled) return 'botão Exportar desabilitado'; b.click(); return '' }, fmt);
    if (state) { bad(fmt + ': ' + state); continue }
    const file = resolve(out, 'teste_exportacao.' + (fmt === 'stlz' ? 'stl' : fmt));
    const zip = resolve(out, 'teste_exportacao.zip'), want = stub && fmt !== 'stlz' ? zip : file;
    for (let i = 0; i < 100 && !existsSync(want); i++) await new Promise(r => setTimeout(r, 50));
    if (want === zip && existsSync(zip)) { execFileSync('unzip', ['-q', zip, '-d', out]); rmSync(zip) }
    existsSync(file) ? ok(fmt + ': arquivo baixado') : bad(fmt + ': clicou e nada baixou');
  }
} finally { await browser.close() }

const files = readdirSync(out).filter(f => /\.(glb|fbx)$/.test(f)).map(f => resolve(out, f));
if (files.length) {
  execFileSync(BLENDER, ['-b', '--factory-startup', '-P', resolve(here, 'inspect.py'), '--', resolve(out, 'blender.json'), ...files], { stdio: 'pipe' });
  const godot = resolve(out, 'godot.json');
// GLB com textura lido direto por script derruba o Godot 4.7 em modo headless; importar como o editor faz funciona, e é o caminho real
  const proj = resolve(out, 'projeto'), gd = a => execFileSync(process.env.GODOT || 'godot', ['--headless', '--path', proj, ...a], { stdio: 'pipe', timeout: 120000 });
  mkdirSync(proj); writeFileSync(resolve(proj, 'project.godot'), 'config_version=5\n[application]\nconfig/name="teste"\n');
  const paraGodot = files.map(f => { if (!f.endsWith('.glb')) return f; copyFileSync(f, resolve(proj, 'modelo.glb')); return 'res://modelo.glb' });
  gd(['--import']); gd(['-s', resolve(here, 'inspect.gd'), '--', godot, ...paraGodot]);
  const got = { ...JSON.parse(readFileSync(resolve(out, 'blender.json'), 'utf8')), ...JSON.parse(readFileSync(godot, 'utf8')) };
  const far = (a, b, t) => a.some((v, i) => Math.abs(v - b[i]) > t);
  for (const [way, r] of Object.entries(got)) {
    console.log(way);
    if (r.error) { bad(way + ': recusado: ' + r.error); continue }
    let n = fails.length;
    if (Object.keys(r.meshes).length !== expected.length) bad(`${way}: ${Object.keys(r.meshes).length} malhas, esperava ${expected.length}`);
    for (const e of expected) {
      const g = r.meshes[e.name]; if (!g) { bad(`${way}: sumiu ${e.name}`); continue }
      if (far(g.min, e.min, .001) || far(g.max, e.max, .001)) bad(`${way}: ${e.name} fora do lugar/escala ${JSON.stringify([g.min, g.max])} vs ${JSON.stringify([e.min, e.max])}`);
      if (g.tris !== e.tris) bad(`${way}: ${e.name} ${g.tris} tris, esperava ${e.tris}`);
      if (g.parent !== e.parent) bad(`${way}: ${e.name} pai ${g.parent}, esperava ${e.parent}`);
      if (!g.mat) { bad(`${way}: ${e.name} sem material`); continue }
      if (g.mat.name !== e.mat.name) bad(`${way}: ${e.name} material ${g.mat.name}`);
      if (e.mat.tons && !way.includes('fbx')) { if (!g.mat.tons) bad(`${way}: ${e.name} perdeu os tons por face`) }
      // com textura de tons, o Blender guarda a cor num nó à parte; no Godot ela continua no material
      if (!(e.mat.tons && way === 'glb') && far(g.mat.color, e.mat.color, .01)) bad(`${way}: ${e.name} cor ${g.mat.color.map(v => v.toFixed(3))} vs ${e.mat.color.map(v => v.toFixed(3))}`);
      // O importador de FBX do Godot 4.7 ignora estes três até em FBX exportado pelo próprio Blender. Pra Godot, usar GLB.
      for (const k of way === 'godot_fbx' ? [] : ['rough', 'metal', 'alpha']) if (Math.abs(g.mat[k] - e.mat[k]) > .02) bad(`${way}: ${e.name} ${k} ${g.mat[k].toFixed(3)} vs ${e.mat[k]}`);
      const em = (c, s) => c.map(v => v * s);
      if (far(em(g.mat.emis, g.mat.emisStr), em(e.mat.emis, e.mat.emisStr), .03)) bad(`${way}: ${e.name} emissão ${em(g.mat.emis, g.mat.emisStr)} vs ${em(e.mat.emis, e.mat.emisStr)}`);
    }
    if (fails.length === n) ok(`${expected.length} peças conferidas`);
  }
}
console.log(fails.length ? `\n${fails.length} falha(s)` : '\nTudo certo');
process.exit(fails.length ? 1 : 0);
