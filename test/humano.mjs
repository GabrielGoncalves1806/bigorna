// Peça "humano": formas, pose, mãos, pescoço sem cabeça e o carregamento sob demanda na página.
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const req = createRequire(import.meta.url), T = req('three'), [Motor, Validar, Humano, Guia] = ['bigorna', 'validar', 'humano', 'guia'].map(n => req('../public/motor/' + n + '.js'));
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x)?.slice(0, 500))) };
Humano.rosto = req('../public/motor/rosto.js');
const M = Motor.criar(T, { humano: Humano }), monta = (p, m = M) => { const s = { sombra: 0, partes: [{ nome: 'h', tipo: 'humano', material: { cor: '#d6946f' }, ...p }] }, w = m.registerSpecMaterials(s); m.ensureNames(s.partes); const r = m.buildSpec(s), o = r.root.children[0]; return { s, r, o, w: w.concat(r.warns).filter(q => !/^Subi/.test(q)), pt: o.userData.pontos, malhas: Object.fromEntries(o.children.map(q => [q.name, q])) } };
const pts = q => { const p = q.geometry.attributes.position, l = []; for (let i = 0; i < p.count; i++) l.push(new T.Vector3().fromBufferAttribute(p, i)); return l }, dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

console.log('corpo');
{ const a = monta({ altura: 1.8 }), P = pts(a.malhas.corpo), y = P.map(v => v.y); is(Math.abs(Math.max(...y) - 1.8) < .012 && Math.abs(Math.min(...y)) < .006, 'altura pedida e pé no chão', [Math.min(...y), Math.max(...y)]);
  is(P.every(v => isFinite(v.x + v.y + v.z)) && !a.w.length, 'sem ponto perdido nem aviso', a.w);
  const x = P.map(v => v.x); is(Math.abs(Math.max(...x) + Math.min(...x)) < .01, 'os dois lados iguais');
  const larg = o => { const v = monta({ altura: 1.75, ...o }).pt.medidas; return v }; is(larg({ peso: .95 }).cintura.largura > larg({ peso: .2 }).cintura.largura * 1.1 && larg({ musculo: 1 }).cintura.fundo < larg({ musculo: 0 }).cintura.fundo * .9, 'peso e músculo mudam a medida');
  is(monta({ idade: 11 }).pt.topo[1] < 1.6 && monta({ idade: 25 }).pt.topo[1] > 1.6, 'sem altura, a idade decide');
  const n = monta({ altura: 1.75, formas: { nariz_fundo: 1 } }).pt.nariz[2], n0 = monta({ altura: 1.75, formas: { nariz_fundo: -1 } }).pt.nariz[2]; is(n > n0 + .004, 'forma do rosto mexe no nariz', [n, n0]);
  is(/"orelhao" não existe/.test(monta({ formas: { orelhao: 1 } }).w.join()) && /"etnia"/.test(monta({ etnia: 'marciana' }).w.join()) && /pose "voando"/.test(monta({ pose: 'voando' }).w.join()), 'nome errado avisa') }

console.log('roupa de baixo');
{ for (const o of [{}, { idade: 10 }, { sexo: 'feminino' }, { rosto: 'sem' }, { roupa_base: null }]) { const a = monta(o), q = a.malhas.roupa_base; if (!(q && q.geometry.index.count > 1500)) is(false, 'sempre presente', o) } is(true, 'sempre presente, em qualquer idade e opção');
  const top = o => Math.max(...pts(monta({ altura: 1.7, ...o }).malhas.roupa_base).map(v => v.y)); is(top({ sexo: 'feminino' }) > 1.2 && top({}) < 1.1, 'feminino leva também a parte de cima');
  const s = monta({ altura: 1.7, pose: 'sentado' }), g = s.malhas.corpo.geometry, N = g.attributes.normal, pano = new T.Mesh(s.malhas.roupa_base.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })), rc = new T.Raycaster(); let fura = 0, viu = 0; pts(s.malhas.corpo).forEach((v, i) => { if (v.y < .38 || v.y > .56 || i % 3) return; const n = new T.Vector3().fromBufferAttribute(N, i), bate = (d, f) => { rc.set(v, d); rc.far = f; return rc.intersectObject(pano).length > 0 }; const fora = bate(n, .04), dentro = bate(n.clone().negate(), .02); if (fora || dentro) viu++; if (dentro && !fora) fura++ }); is(viu > 20 && fura <= viu * .06, 'sentado, a pele não fura o pano', [fura, viu]) }

console.log('roupas');
{ const v = (roupas, o = {}) => monta({ altura: 1.7, roupas, ...o }), box = q => new T.Box3().setFromBufferAttribute(q.geometry.attributes.position), larg = q => { const b = box(q); return b.max.x - b.min.x };
  const a = v([{ cobre: 'tronco' }, { cobre: 'pernas', comprimento: 1 }]); is(!a.w.length && a.malhas.tronco && a.malhas.pernas && box(a.malhas.pernas).min.y < .12 && box(a.malhas.tronco).max.y > 1.35, 'camiseta e calça na medida', a.w);
  is(larg(v([{ cobre: 'tronco', manga: 0 }], { pose: 't' }).malhas.tronco) < .62 && larg(v([{ cobre: 'tronco', manga: 1 }], { pose: 't' }).malhas.tronco) > 1.1, 'manga vai de regata ao pulso');
  is(box(v([{ cobre: 'pernas', comprimento: .5 }]).malhas.pernas).min.y > .4, 'comprimento encurta a calça');
  /* pele por baixo: ou some, ou fica por dentro do pano */
  for (const pose of ['parado', 'andando', 'sentado', 'guarda']) { const q = v([{ cobre: 'tronco', manga: .4 }, { cobre: 'pernas', comprimento: 1, folga: .015 }], { pose }), g = q.malhas.corpo.geometry, N = g.attributes.normal, panos = ['tronco', 'pernas'].map(n => new T.Mesh(q.malhas[n].geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }))), rc = new T.Raycaster(); let fura = 0, viu = 0; pts(q.malhas.corpo).forEach((p, i) => { if (i % 9 || p.y > 1.3 || p.y < .12 || ['e', 'd'].some(l => dist(p.toArray(), q.pt['mao_' + l]) < .16)) return; /* mão encostada na coxa não conta */ const n = new T.Vector3().fromBufferAttribute(N, i), bate = (d, f) => { rc.set(p, d); rc.far = f; return rc.intersectObjects(panos).length > 0 }, fora = bate(n, .05), dentro = bate(n.clone().negate(), .012); viu++; if (dentro && !fora) fura++ }); if (fura > viu * .04) is(false, 'pele fura a roupa em ' + pose, [fura, viu]) } is(true, 'a pele não fura a roupa, em 4 poses');
  const cam = v([{ cobre: 'tronco', comprimento: .8 }, { cobre: 'pernas' }]), P = pts(cam.malhas.tronco).filter(p => p.y < 1 && p.z > 0 && Math.abs(p.x) < .08), Q = pts(cam.malhas.pernas).filter(p => p.y > .88 && p.z > 0 && Math.abs(p.x) < .08); is(Math.max(...P.map(p => p.z)) > Math.max(...Q.map(p => p.z)), 'camiseta comprida passa por fora da calça');
  const lisa = v([{ cobre: 'tronco', dobras: 0 }]).malhas.tronco.geometry.attributes.position, dob = v([{ cobre: 'tronco', dobras: 1 }]).malhas.tronco.geometry.attributes.position; let mx = 0; for (let i = 0; i < lisa.count; i++) mx = Math.max(mx, Math.hypot(lisa.getX(i) - dob.getX(i), lisa.getY(i) - dob.getY(i), lisa.getZ(i) - dob.getZ(i))); is(lisa.count === dob.count && mx > .004 && mx < .04, 'dobras mexem no pano sem exagero', mx);
  is(v([{ cobre: 'tronco', detalhe: 1 }]).malhas.tronco.geometry.index.count < v([{ cobre: 'tronco' }]).malhas.tronco.geometry.index.count / 3, 'detalhe 1 pesa bem menos');
  const c = v([{ cobre: 'tronco', material: '#ff0000' }, { cobre: 'pernas', material: { cor: '#0000ff', textura: 'tecido' } }]); is(c.malhas.tronco.material.color.r > .9 && c.malhas.tronco.material.color.b < .1 && c.malhas.pernas.material.map && c.malhas.pernas.material.side === T.DoubleSide, 'cada roupa com o seu material e textura');
  is(/"cobre" é/.test(v([{ cobre: 'orelha' }]).w.join()) && v([{ cobre: 'tronco' }], { idade: 10 }).malhas.roupa_base, 'nome errado avisa, e a roupa de baixo continua lá') }

console.log('pose e mãos');
{ const alvo = [.1, 1, .25], a = monta({ altura: 1.7, pose: { mao_e: alvo, eixo_e: [0, 1, 0], mao_d: [-.3, 1.6, .2] } }); is(dist(a.pt.mao_e, alvo) < .004 && dist(a.pt.mao_d, [-.3, 1.6, .2]) < .004 && !a.w.length, 'a mão para no ponto pedido', [a.pt.mao_e, a.pt.mao_d, a.w]);
  /* em volta do eixo tem dedo dos dois lados */
  const P = pts(a.malhas.corpo).filter(v => Math.abs(v.y - alvo[1]) < .03).map(v => [v.x - alvo[0], v.z - alvo[2]]).filter(v => Math.hypot(...v) < .05), ang = new Set(P.map(v => Math.floor((Math.atan2(v[1], v[0]) + Math.PI) / (Math.PI / 4)))); is(ang.size >= 7, 'segurando: os dedos dão a volta no cabo', ang.size);
  is(/não alcança "mao_e" por/.test(monta({ altura: 1.7, pose: { mao_e: [1.5, 1, 0] } }).w.join()), 'longe demais avisa quanto falta');
  const ag = monta({ altura: 1.7, pose: { pe_e: [.4, 0, .1], pe_d: [-.4, 0, 0] } }); is(dist(ag.pt.tornozelo_e.filter((_, i) => i !== 1), [.4, .1]) < .03 && Math.min(...pts(ag.malhas.corpo).map(v => v.y)) > -.01 && ag.pt.topo[1] < 1.66, 'pé afastado: o quadril desce e o pé fica no chão', [ag.pt.tornozelo_e, ag.pt.topo]);
  for (const b of Object.keys(M.HUM_POSES)) { const q = monta({ altura: 1.7, pose: b }), y = Math.min(...pts(q.malhas.corpo).map(v => v.y)); if (q.w.length || Math.abs(y) > .02) is(false, 'pose ' + b, [q.w, y]) } is(true, 'todas as poses prontas ficam no chão e sem aviso');
  const c = monta({ altura: 1.7, pose: { cabeca: [0, 40, 0] } }).pt; is(c.nariz[0] > c.cabeca[0] + .04, 'girar a cabeça positivo olha pra esquerda dele') }

console.log('sem cabeça');
{ const a = monta({ altura: 1.7, rosto: 'sem' }), g = a.malhas.corpo.geometry, I = g.index.array, m = new Map(), y = pts(a.malhas.corpo).map(v => v.y); is(Object.keys(a.malhas).sort().join() === 'corpo,roupa_base' && Math.max(...y) < a.pt.olho_e_era[1], 'some rosto, olho e sobrancelha', Object.keys(a.malhas));
  for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const u = I[i + k], v = I[i + (k + 1) % 3], c = Math.min(u, v) + '_' + Math.max(u, v); m.set(c, (m.get(c) || 0) + 1) } const P = pts(a.malhas.corpo), bd = [...m].filter(([, n]) => n === 1).flatMap(([k]) => k.split('_').map(i => P[i].y)).filter(v => v > 1.3); is(bd.length > 20 && Math.min(...bd) > a.pt.cabeca[1], 'o pescoço fecha até dentro da cabeça que vier', [Math.min(...bd), a.pt.cabeca[1]]) }

console.log('rosto anime');
{ const v = (o = {}) => monta({ altura: 1.65, rosto: 'anime', ...o }), a = v(), n = Object.keys(a.malhas); is(!a.w.length && ['rosto', 'iris', 'olho_branco', 'cilio', 'contorno_olho', 'sobrancelha_e', 'sobrancelha_d'].every(k => n.includes(k)) && !n.includes('pupila_e'), 'troca o rosto realista', n);
  const P = pts(a.malhas.rosto), e = a.pt.encaixe_cabeca; is(P.every(p => isFinite(p.x + p.y + p.z)) && Math.abs(Math.min(...P.map(p => p.y)) - e.pos[1]) < .012 && Math.abs(P.reduce((s, p) => s + p.x, 0) / P.length) < .002, 'queixo no encaixe e rosto centrado', e);
  /* o pescoço entra na cabeça: nenhum vão entre a borda dele e o queixo */
  is(Math.max(...pts(a.malhas.corpo).map(p => p.y)) > e.pos[1] + .03, 'pescoço chega dentro da cabeça');
  const mexe = (x, k) => { const q = v({ expressao: x }).malhas[k].geometry.attributes.position, b = a.malhas[k].geometry.attributes.position; let m = 0; for (let i = 0; i < b.count; i++) m = Math.max(m, Math.hypot(b.getX(i) - q.getX(i), b.getY(i) - q.getY(i), b.getZ(i) - q.getZ(i))); return m };
  is(mexe('olhos_fechados', 'cilio') > .008 && mexe('bravo', 'sobrancelha_e') > .0015 && mexe('boca_a', 'rosto') > .004 && Object.keys(M.EXPR).every(k => !v({ expressao: k }).w.length), 'todas as expressões mexem sem aviso'); is(/"furioso" não existe/.test(v({ expressao: 'furioso' }).w.join()) && /só vale com/.test(monta({ expressao: 'bravo' }).w.join()), 'expressão errada avisa');
  const g = v({ pose: { cabeca: [0, 60, 0] } }); is(g.pt.nariz[0] > .06 && Math.abs(g.pt.encaixe_cabeca.rot[1] - 60) < 3, 'gira junto com a cabeça', g.pt.encaixe_cabeca);
  const cor = q => { const c = q.geometry.attributes.color, m = q.material.color; return c ? [c.getX(0) / 255 * m.r, c.getY(0) / 255 * m.g] : null }, cl = v({ material: { cor: '#f0c8a8' } }), es = v({ material: { cor: '#5a3522' } }); is(cor(cl.malhas.rosto) && cor(cl.malhas.rosto)[0] > cor(es.malhas.rosto)[0] * 2 && !cl.malhas.rosto.geometry.attributes.tinta, 'a pintura segue a cor da pele', [cor(cl.malhas.rosto), cor(es.malhas.rosto)]);
  const az = v({ olhos: '#3060c0' }), glb = M.toGlb(az.r.root, []), j = JSON.parse(new TextDecoder().decode(glb.slice(20, 20 + new DataView(glb.buffer).getUint32(12, true)))); is(az.malhas.iris.material !== a.malhas.iris.material && j.materials.filter(m => m.alphaMode === 'MASK').length >= 3 && j.images.length >= 4, 'cor do olho muda, e o GLB leva os olhos com recorte', j.materials.map(m => m.name));
  const s = Motor.criar(T, { humano: { ...Humano, rosto: null } }), z = monta({ rosto: 'anime' }, s); is(/ainda não carregou, usei o realista/.test(z.w.join()) && z.malhas.pupila_e, 'sem o arquivo do rosto, usa o realista e avisa') }

console.log('resumo, arquivo e falta de dados');
{ const s = { sombra: 0, partes: [{ nome: 'g', tipo: 'grupo', pos: [5, 0, 0], partes: [{ nome: 'eu', tipo: 'humano', altura: 1.7, pos: [1, .5, 0] }] }] }; M.ensureNames(s.partes); const r = M.buildSpec(s), h = Validar.criar(T, M).resumo(s, r.root).humanos; is(h?.length === 1 && h[0].peca === 'g/eu' && Math.abs(h[0].topo[0] - 1) < .02 && Math.abs(h[0].topo[1] - 2.2) < .02, 'resumo diz onde está cada parte, nas coordenadas do grupo', h?.[0]?.topo);
  const a = monta({ pintura: [{ pos: [0, 1, .1], raio: .1, cor: '#ff0000' }] }), glb = M.toGlb(a.r.root, []), j = JSON.parse(new TextDecoder().decode(glb.slice(20, 20 + new DataView(glb.buffer).getUint32(12, true)))); is(j.nodes.some(n => n.name === 'roupa_base') && glb.length < 3.2e6, 'GLB sai com corpo, roupa e olhos', glb.length);
  const v = Motor.criar(T), z = monta({}, v); is(/ainda não carregou/.test(z.w.join()) && z.r.root.children.length === 1, 'sem o arquivo, avisa e não quebra', z.w); v.usarHumano(Humano); is(monta({}, v).malhas.corpo, 'e aparece quando ele chega');
  is(M.precisaHumano(s) && !M.precisaHumano({ partes: [{ tipo: 'caixa' }] }) && Guia.criar(M).guideText().includes('queixo_largura'), 'sabe quando precisa, e o guia lista as formas') }

console.log('página');
{ const { default: pp } = await import('puppeteer-core'), b = await pp.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
  try { const g = await b.newPage(), pediu = []; g.on('request', r => { if (/(humano|rosto)\.js/.test(r.url())) pediu.push(1) }); g.on('pageerror', e => is(false, 'erro na página: ' + e.message)); await g.goto(pathToFileURL(resolve(dirname(fileURLToPath(import.meta.url)), '../public/index.html')).href, { waitUntil: 'networkidle0' });
    is(!pediu.length, 'abrir a página não baixa o corpo'); const aplica = s => g.evaluate(v => { document.getElementById('specTxt').value = v; document.getElementById('bApply').click() }, JSON.stringify(s)), tris = () => g.$eval('#sTris', e => Number(e.textContent.replace(/\D/g, '')));
    await aplica({ nome: 'x', partes: [{ nome: 'h', tipo: 'humano', altura: 1.7 }] }); await g.waitForFunction(() => Number(document.getElementById('sTris').textContent.replace(/\D/g, '')) > 20000, { timeout: 10000 }).catch(() => {}); is(pediu.length === 2 && await tris() > 20000, 'usar a peça baixa uma vez e desenha sozinho', [pediu.length, await tris()]);
    await g.select('#nType', 'humano'); await g.click('#nAdd'); await new Promise(r => setTimeout(r, 400)); is(await tris() > 50000 && pediu.length === 2, 'o botão + Peça põe outro', await tris());
  } finally { await b.close() } }
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
