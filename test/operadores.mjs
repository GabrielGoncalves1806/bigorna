// Operadores livres: distribuir (curva/superfície/grade), varredura, deformar, voxelizar, subtrair e texturas.
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), T = req('three');
const [Motor, Guia, Validar] = ['bigorna', 'guia', 'validar'].map(n => req('../public/motor/' + n + '.js'));
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))) };
const monta = s => { s = structuredClone(s); s.sombra ??= 0; /* aqui se mede a forma; a sombra tem teste próprio */ const M = Motor.criar(T), w = M.registerSpecMaterials(s); M.ensureNames(s.partes); const r = M.buildSpec(s); return { M, s, root: r.root, w: w.concat(r.warns) } };
const malhas = m => { const l = []; m.root.traverse(o => { if (o.isMesh) l.push(o) }); return l };
const volume = g => { const p = g.attributes.position, I = g.index ? g.index.array : [...Array(p.count).keys()], v = [0, 1, 2].map(() => new T.Vector3()); let vol = 0; for (let i = 0; i < I.length; i += 3) { v.forEach((q, k) => q.fromBufferAttribute(p, I[i + k])); vol += v[0].dot(v[1].clone().cross(v[2])) / 6 } return vol };

console.log('distribuir em curva');
{
  const m = monta({ partes: [{ nome: 'espinho', tipo: 'cone', tamanho: [.05, .3], pos: [0, 1, 0], distribuir: { em: 'curva', pontos: [[0, 0, -.5], [0, .1, 0], [0, 0, .5]], n: 7, escala: [1, .4], variacao: .1, semente: 3 } }] });
  const l = malhas(m), zs = l.map(o => o.position.z), esc = l.map(o => o.scale.y);
  is(l.length === 7 && Math.min(...zs) < -.45 && Math.max(...zs) > .45, '7 cópias ao longo da curva', zs);
  is(esc[0] > esc[6] * 1.8, 'escala afunila do início pro fim', esc);
  const m2 = monta({ partes: [{ nome: 'e', tipo: 'cone', tamanho: [.05, .3], distribuir: { em: 'curva', pontos: [[0, 0, 0], [0, 0, 1]], n: 5, variacao: .3, rotacao_var: 20, semente: 9 } }] });
  const m3 = monta({ partes: [{ nome: 'e', tipo: 'cone', tamanho: [.05, .3], distribuir: { em: 'curva', pontos: [[0, 0, 0], [0, 0, 1]], n: 5, variacao: .3, rotacao_var: 20, semente: 9 } }] });
  is(JSON.stringify(malhas(m2).map(o => o.position.toArray())) === JSON.stringify(malhas(m3).map(o => o.position.toArray())), 'mesma semente, mesmo resultado');
}
console.log('distribuir em superfície e grade');
{
  const m = monta({ partes: [
    { nome: 'corpo', tipo: 'esfera', tamanho: [.4], pos: [0, .4, 0], lados: 14 },
    { nome: 'ponta', tipo: 'cone', tamanho: [.03, .12], pos: [0, .4, 0], distribuir: { em: 'superficie', alvo: 'corpo', n: 30, lado: 'cima', afastamento: -.01, semente: 5 } },
    { nome: 'grade', tipo: 'caixa', tamanho: [.05, .05, .05], pos: [2, .1, 0], distribuir: { em: 'grade', grade: [3, 1, 2], passo: [.2, 0, .2] } },
    { nome: 'chao', tipo: 'cone', tamanho: [.02, .08], pos: [-2, 0, 0], distribuir: { em: 'superficie', forma: 'plano', tamanho: [1, 1], n: 12, semente: 2 } },
  ] });
  const pontas = malhas(m).filter(o => /^ponta/.test(o.name)), grades = malhas(m).filter(o => /^grade/.test(o.name)), chao = malhas(m).filter(o => /^chao/.test(o.name));
  is(pontas.length === 30 && pontas.every(o => o.position.y > .45), 'scatter no alvo, só na metade de cima', pontas.map(o => o.position.y));
  is(pontas.every(o => Math.abs(o.position.clone().sub(new T.Vector3(0, .4, 0)).length() - .39) < .06), 'cópias encostadas na superfície do alvo');
  is(grades.length === 6 && chao.length === 12 && chao.every(o => Math.abs(o.position.y) < 1e-6), 'grade 3x2 e scatter em plano');
  is(monta({ partes: [{ nome: 'x', tipo: 'cone', distribuir: { em: 'superficie', alvo: 'nada', n: 3 } }] }).w.some(w => /alvo "nada"/.test(w)), 'alvo inexistente avisa');
}
console.log('varredura');
{
  const m = monta({ partes: [{ nome: 'garra', tipo: 'varredura', perfil: [[-.05, 0], [0, .06], [.05, 0], [0, -.03]], pontos: [[0, 0, 0], [0, .05, .3], [0, -.1, .55]], escala_perfil: [1, .15], segmentos: 20 }] });
  const g = malhas(m)[0].geometry; g.computeBoundingBox(); const s = g.boundingBox.getSize(new T.Vector3());
  is(volume(g) > 0 && s.z > .5 && s.x <= .11, 'perfil desliza, afina e fecha com volume positivo', [volume(g), s.toArray()]);
  const torcida = monta({ partes: [{ nome: 't', tipo: 'varredura', perfil: [[-.05, -.01], [.05, -.01], [.05, .01], [-.05, .01]], pontos: [[0, 0, 0], [0, .6, 0]], torcer: 180, cima: [0, 0, 1], segmentos: 24 }] });
  is(volume(malhas(torcida)[0].geometry) > 0, 'com torção continua fechada');
  is(monta({ partes: [{ nome: 't', tipo: 'varredura', perfil: [[0, 0]], pontos: [[0, 0, 0], [0, 1, 0]] }] }).w.some(w => /perfil/.test(w)), 'perfil inválido avisa');
}
console.log('deformar e voxelizar');
{
  const caixa = o => monta({ partes: [{ nome: 'c', tipo: 'caixa', tamanho: [.4, 1, .4], chanfro: 0, ...o }] });
  const af = malhas(caixa({ deformar: { afunilar: .4 } }))[0].geometry; af.computeBoundingBox();
  const p = af.attributes.position; let topo = 0, base = 0;
  for (let i = 0; i < p.count; i++) { if (p.getY(i) > .49) topo = Math.max(topo, Math.abs(p.getX(i))); if (p.getY(i) < -.49) base = Math.max(base, Math.abs(p.getX(i))) }
  is(Math.abs(base - .2) < 1e-6 && Math.abs(topo - .08) < 1e-6, 'afunilar estreita o topo', [base, topo]);
  const ent = malhas(caixa({ deformar: { entortar: [.3, 0], torcer: 45, ruido: .01, semente: 4 } }))[0].geometry; ent.computeBoundingBox();
  is(ent.boundingBox.max.x > .35 && volume(ent) > 0, 'entortar + torcer + ruído sem virar do avesso', ent.boundingBox.max.x);
  const vox = monta({ partes: [{ nome: 'v', tipo: 'esfera', tamanho: [.3], lados: 16, voxelizar: { tamanho: .075 } }] });
  const vg = malhas(vox)[0].geometry; vg.computeBoundingBox(); const vs = vg.boundingBox.getSize(new T.Vector3());
  is(vs.x > .5 && vs.x < .75 && vg.attributes.position.count % 6 === 0 && volume(vg) > .02, 'voxelizar vira cubinhos no tamanho da esfera', [vs.toArray(), vg.attributes.position.count]);
}
console.log('subtrair e texturas novas');
{
  const cheia = malhas(monta({ partes: [{ nome: 'm', tipo: 'massa', bolas: [[0, 0, 0, .4]], detalhe: .7 }] }))[0].geometry;
  const furada = malhas(monta({ partes: [{ nome: 'm', tipo: 'massa', bolas: [[0, 0, 0, .4]], detalhe: .7, subtrair: { bolas: [[0, 0, .3, .22]] } }] }))[0].geometry;
  is(volume(cheia) > .2 && volume(furada) < volume(cheia) * .92 && volume(furada) > 0, 'subtrair corta cavidade de verdade', [volume(cheia), volume(furada)]);
  const m = monta({ materiais: { osso_pixel: { cor: '#ded3ba', textura: { tipo: 'pixel', escala: .02, forca: .7, semente: 5 } }, gasto: { cor: '#777777', textura: 'desgaste' } },
    partes: [{ nome: 'a', tipo: 'caixa', tamanho: [.4, .4, .4], pos: [0, .2, 0], material: 'osso_pixel' }, { nome: 'b', tipo: 'caixa', tamanho: [.4, .4, .4], pos: [.6, .2, 0], material: 'gasto' }] });
  is(malhas(m).every(o => o.material.map && o.geometry.attributes.uv), 'textura pixel/desgaste veste a peça com UV');
  const g = m.M.toGlb(m.root, []), j = JSON.parse(new TextDecoder().decode(g.subarray(20, 20 + new DataView(g.buffer).getUint32(12, true))));
  is(j.materials.every(q => q.pbrMetallicRoughness.baseColorTexture) && j.textures.length === 4, 'e vai pro GLB: pixel só com cor, desgaste com cor, relevo e brilho', j.textures.length);
}
console.log('casos que já deram errado');
{
  const caixa = (s, p) => new T.Box3().setFromObject(p ? malhas(monta(s)).find(p) : monta(s).root), medida = b => b.getSize(new T.Vector3()).toArray(), perto = (a, b, e = 1e-3) => a.every((v, i) => Math.abs(v - b[i]) < e);
  /* fechada = cada aresta aparece uma vez em cada sentido */
  const fechada = g => { const p = g.attributes.position, I = g.index ? [...g.index.array] : [...Array(p.count).keys()], k = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2e4)).join(), E = {}; for (let i = 0; i < I.length; i += 3) { const t = [0, 1, 2].map(j => k(I[i + j])); if (new Set(t).size < 3) continue; t.forEach((a, j) => { const b = t[(j + 1) % 3]; E[a + '|' + b] = (E[a + '|' + b] || 0) + 1 }) } return Object.keys(E).every(q => E[q.split('|').reverse().join('|')] === E[q]) };
  const viga = d => malhas(monta({ partes: [{ nome: 'c', tipo: 'caixa', tamanho: [.2, 1, .2], chanfro: 0, deformar: d }] }))[0].geometry;
  const torta = viga({ entortar: [.4, 0] }), p = torta.attributes.position; let meio = []; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) < 1e-6) meio.push(p.getX(i));
  is(meio.length && Math.abs((Math.min(...meio) + Math.max(...meio)) / 2 - .1) < 1e-6, 'entortar curva a caixa: no meio ela desviou 1/4, e não metade', meio.slice(0, 4));
  is(fechada(torta) && fechada(viga({ torcer: 200, entortar: [.2, .1], afunilar: .3, ruido: .01 })) && volume(torta) > .03, 'e a malha segue fechada');
  const dente = e => malhas(monta({ partes: [{ nome: 'd', tipo: 'cone', tamanho: [.04, .17], lados: 6, deformar: { entortar: [e, 0] } }] }))[0].geometry.attributes.position.count / 3; is(dente(.02) < 100 && dente(.3) > dente(.02) * 1.8, 'curva leve custa pouco triângulo, curva forte ganha mais fatias', [dente(.02), dente(.3)]);
  const n = torta.attributes.normal; let ruim = 0; for (let i = 0; i < p.count; i += 3) { const v = [0, 1, 2].map(k => new T.Vector3().fromBufferAttribute(p, i + k)), f = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(); for (let k = 0; k < 3; k++) if (f.dot(new T.Vector3().fromBufferAttribute(n, i + k)) < .9) ruim++ } is(!ruim, 'normais acompanham a curva', ruim);
  const aninhado = d => ({ partes: [{ nome: 'g', tipo: 'grupo', ...d, partes: [{ nome: 'h', tipo: 'grupo', pos: [1, 0, 0], rot: [0, 30, 0], partes: [{ nome: 'c', tipo: 'caixa', tamanho: [.2, .2, .2], pos: [0, .1, 0], escala: [1, 1, 2] }] }] }] });
  const a = caixa(aninhado({})), b = caixa(aninhado({ deformar: { afunilar: 1 } })); is(perto(a.min.toArray(), b.min.toArray()) && perto(a.max.toArray(), b.max.toArray()), 'deformar grupo com grupo dentro não tira nada do lugar', [a, b]);
  is(perto(medida(caixa({ partes: [{ nome: 'v', tipo: 'caixa', tamanho: [.4, .4, .4], chanfro: 0, voxelizar: { tamanho: .1 } }] })), [.4, .4, .4]), 'voxelizar não engorda a peça');
  const longa = malhas(monta({ partes: [{ nome: 'v', tipo: 'caixa', tamanho: [6, .1, .1], chanfro: 0, voxelizar: { tamanho: .05 } }] }))[0].geometry; is(Math.abs(volume(longa) - .06) < 1e-4, 'peça comprida sai sem buraco', volume(longa));
  const fino = monta({ partes: [{ nome: 'v', tipo: 'esfera', tamanho: [2], voxelizar: { tamanho: .01 } }] }); is(fino.w.some(w => /cubinho pequeno demais/.test(w)) && fino.M.countTris(fino.root) < 60000, 'cubinho minúsculo aumenta e avisa', fino.w);
  const vg = malhas(monta({ partes: [{ nome: 'g', tipo: 'grupo', voxelizar: { tamanho: .05 }, partes: [{ nome: 'c', tipo: 'esfera', tamanho: [.2], pos: [0, .2, 0], material: { cor: '#888', textura: 'pixel' } }, { nome: 'd', tipo: 'caixa', tamanho: [.2, .1, .2], pos: [.3, .05, 0], material: 'pedra', variar_cor: true }] }] })); is(vg.every(o => o.material.map && o.geometry.attributes.uv && o.geometry.attributes.uv.count === o.geometry.attributes.position.count), 'grupo voxelizado mantém textura e variar_cor');
  const lado = l => malhas(monta({ partes: [{ nome: 'corpo', tipo: 'esfera', tamanho: [.4] }, { nome: 'p', tipo: 'cone', tamanho: [.01, .02], distribuir: { em: 'superficie', alvo: 'corpo', n: 30, lado: l } }] })).filter(o => /^p_/.test(o.name)).map(o => o.position);
  is(lado('baixo').every(v => v.y < 0) && lado('frente').every(v => v.z > 0) && lado('esquerda').every(v => v.x < 0), 'cada lado põe as cópias no lado certo');
  const esc = malhas(monta({ partes: [{ nome: 'g', tipo: 'caixa', distribuir: { em: 'grade', grade: [4, 1, 4], passo: [.2, 0, .2], escala: [1, .5] } }] })).map(o => o.scale.x); is(esc.length === 16 && Math.abs(esc[15] - .5) < 1e-6 && Math.min(...esc) >= .5 - 1e-6, 'escala da grade vai da primeira à última cópia', esc);
  const antes = malhas(monta({ partes: [{ nome: 'p', tipo: 'cone', distribuir: { em: 'superficie', alvo: 'corpo', n: 5 } }, { nome: 'corpo', tipo: 'esfera', tamanho: [.4] }] })); is(antes.length === 6, 'o alvo pode vir escrito depois', antes.length);
  is(monta({ partes: ['a', 'b'].map((n, i, l) => ({ nome: n, tipo: 'cone', distribuir: { em: 'superficie', alvo: l[1 - i], n: 5 } })) }).w.some(w => /alvo/.test(w)), 'um alvo apontando pro outro avisa em vez de travar');
  const segue = (o, pts) => malhas(monta({ partes: [{ nome: 'l', tipo: 'caixa', distribuir: { em: 'curva', pontos: pts, n: 9, orientar: o } }] })).map(q => ['x', 'y', 'z'].map((_, i) => new T.Vector3().setComponent(i, 1).applyQuaternion(q.quaternion)));
  const arco = [[-1.6, .3, 0], [-.8, .7, .3], [0, .85, 0], [.8, .7, -.3], [1.6, .3, 0]]; is(segue('frente', arco).every(([x, y]) => Math.abs(x.y) < 1e-6 && y.y > .5), 'quem segue a curva de frente não tomba de lado');
  is(segue('tangente', [[0, 0, 0], [0, 1, 0]]).every(([x, y, z]) => x.x > .999 && y.y > .999 && z.z > .999) && segue('tangente', arco).every(([x, y]) => Math.abs(x.y) < 1e-6 && y.x > .3), 'e pelo +Y também não, inclusive subindo a pino');
  const c = n => ({ em: 'curva', pontos: [[0, 0, 0], [5, 0, 0]], n }), t0 = Date.now(), monte = monta({ partes: [{ nome: 'g', tipo: 'grupo', distribuir: c(240), partes: [{ nome: 'x', tipo: 'caixa', distribuir: c(240) }] }] });
  is(malhas(monte).length <= 4240 && monte.w.some(w => /parei de criar cópias/.test(w)), 'cópia de cópia para no teto e avisa', [malhas(monte).length, Date.now() - t0]);
  const laco = malhas(monta({ partes: [{ nome: 'l', tipo: 'varredura', fechada: true, segmentos: 60, perfil: [[.1, -.05], [.1, .05], [-.1, .05], [-.1, -.05]], pontos: [[1, 0, 0], [0, .5, 1], [-1, 0, 0], [0, -.5, -1]] }] }))[0].geometry; is(fechada(laco) && volume(laco) > .05, 'varredura em laço torto fecha sem fresta', volume(laco));
  const ex = { partes: [{ nome: 'e', tipo: 'extrusao', plano: { origem: [.4, 0, 0], normal: [0, 1, 0], u: [1, 0, 0] }, forma: { tipo: 'retangulo', w: .1, h: .1 }, altura: .2, distribuir: { em: 'curva', pontos: [[0, 0, 0], [1, 0, 1]], n: 4, orientar: 'frente' } }] }, ex2 = structuredClone(ex); Motor.criar(T).centrarExtrusoes(ex2); is(perto(medida(caixa(ex)), medida(caixa(ex2))), 'abrir na página não muda peça desenhada e distribuída');
  const pt = Motor.criar(T).applyPatch({ partes: [{ nome: 'a', tipo: 'caixa' }] }, { orcamento_triangulos: 14000, manchas: { forca: .3 } }); is(pt.n === 2 && pt.spec.orcamento_triangulos === 14000 && pt.spec.manchas.forca === .3, 'correção muda orçamento e manchas da raiz', pt);
}
console.log('massa: corpo e rosto');
{
  const perto = (a, b, e) => a.every((v, i) => Math.abs(v - b[i]) < e);
  const massa = p => { const m = monta({ partes: [{ nome: 'm', tipo: 'massa', ...p }] }), g = malhas(m)[0].geometry; g.computeBoundingBox(); return { g, b: g.boundingBox, w: m.w, n: g.index.count / 3 } };
  const abertas = g => { const I = g.index.array, m = new Map(); for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const u = I[i + k], v = I[i + (k + 1) % 3], c = u < v ? u + '_' + v : v + '_' + u; m.set(c, (m.get(c) || 0) + (u < v ? 1 : -1)) } return [...m.values()].filter(v => v).length };
  const e = massa({ bolas: [{ pos: [0, 0, 0], raio: [.3, .1, .2], rot: [0, 0, 90] }], detalhe: 2 }).b; is(perto(e.max.toArray(), [.1, .3, .2], .006), 'bola achatada sai na medida e no giro', e.max);
  const s = massa({ simetria: 'x', bolas: [[0, 0, 0, .2], { pos: [.2, .1, 0], raio: [.12, .05, .08], rot: [10, 20, 30] }], tubos: [[[.1, 0, 0, .05], [.3, -.2, .1, .04], [.3, -.5, 0, .02]]] }); is(Math.abs(s.b.max.x + s.b.min.x) < .004 && s.b.max.x > .3 && !abertas(s.g), 'simetria dá os dois lados iguais, malha fechada', s.b);
  is(massa({ simetria: 'x', bolas: [[0, 0, 0, .2]], detalhe: 1 }).n === massa({ bolas: [[0, 0, 0, .2]], detalhe: 1 }).n, 'forma no meio não dobra');
  const vao = f => { const r = new T.Raycaster(new T.Vector3(0, 1, 0), new T.Vector3(0, -1, 0)), o = malhas(monta({ partes: [{ nome: 'm', tipo: 'massa', fusao: .2, detalhe: 4, bolas: [[-.12, 0, 0, .15], { pos: [.12, 0, 0], raio: .15, fusao: f }] }] }))[0]; o.parent.position.set(0, 0, 0); o.parent.updateMatrixWorld(true); return r.intersectObject(o)[0].point.y }; is(vao(.01) < vao(.2) - .03, 'fusao da forma marca o vão que a da peça derretia', [vao(.01), vao(.2)]);
  const cone = massa({ detalhe: 4, fusao: 0, tubos: [[[0, 0, 0, .2], [0, .4, 0, .12], [0, .8, 0, .05]]] }), P = cone.g.attributes.position, N = cone.g.attributes.normal; let anel = 0; for (let i = 0; i < P.count; i++) if (P.getY(i) > .1 && P.getY(i) < .7 && (N.getY(i) < .1 || N.getY(i) > .32)) anel++; is(!anel, 'tubo curvo que afina não faz anel', anel);
  const corpo = f => massa({ bolas: [[0, 0, 0, .4]], tubos: f ? [[[0, .3, 0, .004], [0, .6, 0, .004]]] : [] }).b.max.x; is(Math.abs(corpo(1) - corpo(0)) < .002, 'forma fina engrossa sozinha, sem inchar o corpo', [corpo(1), corpo(0)]);
  const rosto = d => massa({ fusao: .02, detalhe: 2, bolas: [[0, 0, 0, .3]], tubos: [{ pontos: [[-.08, 0, .29, .006], [0, .04, .305, .006], [.08, 0, .29, .006]], fusao: .004, detalhe: d }], subtrair: { tubos: [{ pontos: [[-.1, -.1, .27, .005], [.1, -.1, .27, .005]], fusao: .003, detalhe: d }] } }), liso = rosto(1), fino = rosto(8);
  is(!abertas(fino.g) && fino.w.every(w => !/mais fina/.test(w)) && liso.w.some(w => /mais fina/.test(w)), 'detalhe da forma dá conta do fino e a malha segue fechada', [abertas(fino.g), fino.w]);
  const longe = g => { const p = g.attributes.position; let n = 0; for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) n++; return n }; is(Math.abs(longe(fino.g) / longe(liso.g) - 1) < .03 && fino.n > liso.n * 1.5, 'e só gasta triângulo em volta dela', [longe(liso.g), longe(fino.g), liso.n, fino.n]);
  is(/simetria/.test(monta({ partes: [{ nome: 'm', tipo: 'massa', simetria: 'q', bolas: [[0, 0, 0, .1]] }] }).w.join()), 'simetria errada avisa');
}
console.log('pelo');
{
  const veste = (pelo, o = {}) => { const m = monta({ partes: [{ nome: 'b', tipo: 'massa', material: { cor: '#8d6242' }, bolas: [[0, 0, 0, .2]], pelo, ...o }] }), l = malhas(m); return { m, pele: l.filter(q => !q.userData.mechas), mechas: l.filter(q => q.userData.mechas) } };
  const a = veste({ de: [0, 0, .2], comprimento: [.01, .04], evitar: [[0, .2, 0, .06]] }), g = a.mechas[0].geometry, P = g.attributes.position, U = g.attributes.uv;
  const fios = []; for (let i = 0; i < P.count;) { let j = i + 2; while (j < P.count && U.getY(j) > 0) j++; const bico = j - i === 3; const p = k => new T.Vector3((P.getX(k) + P.getX(k + 1)) / 2, (P.getY(k) + P.getY(k + 1)) / 2, (P.getZ(k) + P.getZ(k + 1)) / 2); fios.push([p(i), bico ? new T.Vector3().fromBufferAttribute(P, j - 1) : p(j - 2)]); i = j }
  is(a.mechas.length === 1 && a.pele[0].material.map && fios.length > 500, 'uma malha só de mechas, e a pele leva textura', fios.length);
  const z = fios.filter(f => Math.abs(f[0].z) < .12); is(z.filter(f => f[1].z < f[0].z).length > z.length * .97, 'o pelo corre pra longe do "de"');
  is(fios.every(f => Math.abs(f[0].length() - .2) < .006 && f[1].length() > .198), 'raiz na pele e ponta pra fora');
  const pra = q => { const g = q.geometry, p = g.attributes.position, m = g.attributes.normal, I = g.index.array; let ok = 0; for (let i = 0; i < I.length; i += 3) { const v = [0, 1, 2].map(k => new T.Vector3().fromBufferAttribute(p, I[i + k])); if (v[1].sub(v[0]).cross(v[2].sub(v[0])).dot(new T.Vector3().fromBufferAttribute(m, I[i])) > 0) ok++ } return ok / (I.length / 3) }; is(pra(a.mechas[0]) > .99 && veste(true, { pos: [1, 0, 0], espelhar: 'x' }).mechas.every(q => pra(q) > .99), 'mecha com a frente pra fora, na cópia também', pra(a.mechas[0]));
  const comp = l => l.reduce((s, f) => s + f[0].distanceTo(f[1]), 0) / l.length; is(comp(fios.filter(f => f[0].z < -.1)) > 2 * comp(fios.filter(f => f[0].z > .12)), 'curto perto, comprido longe');
  is(!fios.some(f => f[0].distanceTo(new T.Vector3(0, .2, 0)) < .055), '"evitar" deixa sem pelo');
  const e = veste({ sentido: [1, 0, 0] }, { pos: [1, 0, 0], espelhar: 'x' }), dx = e.mechas.map(q => { const p = q.geometry.attributes.position, u = q.geometry.attributes.uv; let s = 0; for (let i = 0; i < p.count; i++) s += p.getX(i) * (u.getY(i) > .9 ? 1 : u.getY(i) === 0 ? -1 : 0); return s }); is(e.mechas.length === 2 && dx[0] > 0 && dx[1] < 0, 'a cópia espelhada penteia pro lado certo', dx);
  is(veste({ comprimento: .004 }).m.w.some(w => /mechas, pus/.test(w)), 'pelo demais para no teto e avisa');
  const glb = a.m.M.toGlb(a.m.root, []), j = JSON.parse(new TextDecoder().decode(glb.slice(20, 20 + new DataView(glb.buffer).getUint32(12, true)))); is(j.materials.some(m => m.alphaMode === 'MASK' && m.doubleSided) && j.nodes.some(n => /_pelo$/.test(n.name)), 'GLB leva as mechas com recorte');
  const fbx = new TextDecoder('latin1').decode(a.m.M.toFbx(a.m.root)); is(/b\x00\x01Model/.test(fbx) && !fbx.includes('b_pelo'), 'FBX leva a peça e vai sem elas');
}
console.log('tufos');
{
  const veste = (tufos, o = {}) => { const m = monta({ partes: [{ nome: 'b', tipo: 'massa', material: { cor: '#8d6242' }, bolas: [[0, 0, 0, .2]], tufos, ...o }] }), l = malhas(m); return { m, l: l.filter(q => q.userData.tufos) } }, V = T.Vector3;
  /* cada mecha: raiz, anéis em volta do eixo e ponta; "v" pontos por mecha */
  const mechas = q => { const { n, v, lados } = q.userData.tufos, p = q.geometry.attributes.position, em = i => new V().fromBufferAttribute(p, i); return Array.from({ length: n }, (_, k) => { const a = k * v, aneis = []; for (let i = a + 1; i < a + v - 1; i += lados + 1) aneis.push(Array.from({ length: lados }, (_, j) => em(i + j))); return { raiz: em(a), ponta: em(a + v - 1), aneis } }) };
  const t0 = performance.now(), a = veste({ de: [0, 0, .2], comprimento: [.03, .07], evitar: [[0, .2, 0, .06]] }), ms = performance.now() - t0, q = a.l[0], L = q ? mechas(q) : [];
  is(a.l.length === 1 && L.length > 80 && ms < 4000 && !a.m.w.some(w => !/^Subi/.test(w)), 'uma malha só, com as mechas todas, e monta rápido', [a.l.length, L.length, Math.round(ms), a.m.w]);
  const eixo = r => r.reduce((s, v) => s.add(v), new V()).divideScalar(r.length), meio = L.map(f => { const r = f.aneis[2], c = eixo(r), n = c.clone().normalize(), d = f.ponta.clone().sub(f.raiz), u = d.addScaledVector(n, -d.dot(n)).normalize().cross(n), vao = e => Math.max(...r.map(v => v.clone().sub(c).dot(e))) - Math.min(...r.map(v => v.clone().sub(c).dot(e))); return { alto: vao(n), largo: vao(u) } });
  is(L.length && meio.every(f => f.alto > f.largo * .5), 'mecha é gorda: a grossura passa de metade da largura (folha não serve)', meio.slice(0, 3));
  is(L.length && L.every(f => f.raiz.length() < .2 && f.ponta.length() > .2) && L.every(f => Math.max(...f.aneis.at(-1).map(v => v.distanceTo(eixo(f.aneis.at(-1))))) < .62 * Math.max(...f.aneis[2].map(v => v.distanceTo(eixo(f.aneis[2]))))), 'raiz enterrada, ponta pra fora e afinando');
  const z = L.filter(f => Math.abs(f.raiz.z) < .12); is(z.length && z.filter(f => f.ponta.z < f.raiz.z).length > z.length * .97, 'corre pra longe do "de"');
  const comp = l => l.reduce((s, f) => s + f.raiz.distanceTo(f.ponta), 0) / l.length; is(comp(L.filter(f => f.raiz.z < -.1)) > 1.5 * comp(L.filter(f => f.raiz.z > .11)), 'curta perto, comprida longe');
  is(L.length && !L.some(f => f.aneis[1].some(v => v.distanceTo(new V(0, .2, 0)) < .04)), '"evitar" deixa sem mecha');
  /* cobre: todo ponto da pele, longe do "evitar", tem uma mecha perto */
  const P = Array.from({ length: 400 }, (_, i) => { const y = 1 - 2 * (i + .5) / 400, r = Math.sqrt(1 - y * y), g = i * 2.39996; return new V(Math.cos(g) * r, y, Math.sin(g) * r).multiplyScalar(.2) }).filter(p => p.distanceTo(new V(0, .2, 0)) > .1 && p.z < .15), nua = P.filter(p => !L.some(f => f.aneis.some(r => eixo(r).distanceTo(p) < .02))); is(L.length && nua.length < P.length * .04, 'sem buraco na pelagem', nua.length + '/' + P.length);
  const pra = q => { const p = q.geometry.attributes.position, m = q.geometry.attributes.normal, I = q.geometry.index.array; let ok = 0; for (let i = 0; i < I.length; i += 3) { const v = [0, 1, 2].map(k => new V().fromBufferAttribute(p, I[i + k])), n = [0, 1, 2].reduce((s, k) => s.add(new V().fromBufferAttribute(m, I[i + k])), new V()); if (v[1].sub(v[0]).cross(v[2].sub(v[0])).dot(n) > 0) ok++ } return ok / (I.length / 3) }, esp = veste({ sentido: [1, 0, 0] }, { pos: [1, 0, 0], espelhar: 'x' }).l;
  is(q && pra(q) > .99 && esp.length === 2 && esp.every(e => pra(e) > .99) && esp.map(e => mechas(e).reduce((s, f) => s + f.ponta.x - f.raiz.x, 0)).map(Math.sign).join() === '1,-1', 'frente pra fora, e a cópia espelhada penteia pro lado certo');
  const c = veste({ caminho: [[.3, 0, .3], [.3, 0, -.3]], comprimento: .05 }).l[0], r = c && mechas(c); is(r && r.filter(f => f.ponta.z < f.raiz.z).length > r.length * .85, '"caminho": segue a linha, como num rabo');
  is(veste({ comprimento: .006 }).m.w.some(w => /tufos pediam/.test(w)), 'tufo demais para no teto e avisa');
  const pint = veste({ comprimento: .05 }, { pintura: [{ pos: [.2, 0, 0], raio: .15, cor: '#20c0ff', borda: .4 }] }).l[0], cor = (q, p) => { const g = q.geometry, k = mechas(q).map((f, i) => [f.aneis[2][0].distanceTo(p), i]).sort((a, b) => a[0] - b[0])[0][1], i = (k + 1) * q.userData.tufos.v - 1, K = g.attributes.color, m = q.material.color; return [m.r * K.getX(i), m.g * K.getY(i), m.b * K.getZ(i)] }; is(pint && cor(pint, new V(.2, 0, 0))[2] > cor(pint, new V(.2, 0, 0))[0] * 3 && cor(pint, new V(-.2, 0, 0))[0] > cor(pint, new V(-.2, 0, 0))[2], 'nasce na cor da pintura');
  const fogo = veste({ riscos: 0 }, { material: { cor: '#ffee55', emissivo: '#ffdd22', intensidade_emissiva: 1.5 } }).l[0]; is(fogo && fogo.material.emissive.g > .3 && !fogo.material.map && q.material.map, 'material que acende continua aceso, e "riscos":0 tira a pincelada');
  const glb = a.m.M.toGlb(a.m.root, []), j = JSON.parse(new TextDecoder().decode(glb.slice(20, 20 + new DataView(glb.buffer).getUint32(12, true)))); is(j.nodes.some(n => /b_tufos$/.test(n.name)) && new TextDecoder('latin1').decode(a.m.M.toFbx(a.m.root)).includes('b_tufos'), 'vai no GLB e no FBX: é forma de verdade');
}
console.log('pano');
{
  const V = T.Vector3, bola = { nome: 'bola', tipo: 'esfera', tamanho: [.3], lados: 48, pos: [0, .3, 0] }, tece = (o, partes = [bola]) => { const t0 = performance.now(), m = monta({ partes: [...partes, { nome: 'pano', tipo: 'pano', tamanho: [1.4, 1.4], sobre: 'bola', ...o }] }), l = malhas(m).filter(q => q.userData.pano), q = l[0]; m.root.updateMatrixWorld(true); const g = q?.userData.pano, P = q ? Array.from({ length: g.n * g.m }, (_, i) => new V().fromBufferAttribute(q.geometry.attributes.position, i).applyMatrix4(q.matrixWorld)) : []; if (q) P.forEach(p => { p.y -= m.root.position.y }); return { m, l, q, P, n: g?.n, k: g?.m, ms: performance.now() - t0, tris: q && q.geometry.index.count / 3 } };
  const a = tece({}); is(a.l.length === 1 && a.P.length > 3000 && a.ms < 9000 && !a.m.w.some(w => !/^Subi/.test(w)), 'tece rápido e numa malha só', [a.l.length, a.P.length, Math.round(a.ms), a.m.w]);
  const c = new V(0, .3, 0); is(a.P.length && Math.min(...a.P.map(p => p.distanceTo(c))) > .294 && Math.min(...a.P.map(p => p.y)) > -.002, 'não atravessa a peça nem o chão', a.P.length && [Math.min(...a.P.map(p => p.distanceTo(c))), Math.min(...a.P.map(p => p.y))]);
  is(a.P.length && Math.max(...a.P.map(p => p.y)) < .63 && a.P.some(p => p.y < .02), 'cai: encosta em cima e chega no chão');
  const fio = (r, i, j) => r.P[j * r.n + i].distanceTo(r.P[j * r.n + i + 1]) / (1.4 / (r.n - 1)), f = []; if (a.q) for (let j = 0; j < a.k; j += 3) for (let i = 0; i + 1 < a.n; i += 3) f.push(fio(a, i, j)); f.sort((x, y) => x - y); is(f.length && f[f.length >> 1] > .95 && f[Math.floor(f.length * .98)] < 1.09, 'é tecido, não borracha: não estica', [f[f.length >> 1], f[Math.floor(f.length * .98)]]);
  /* dobras: na altura do meio da bola pra baixo, o raio sobe e desce em volta */
  const dobras = r => { const b = new Array(120).fill(0); r.P.forEach(p => { if (p.y > .1 && p.y < .16) { const i = Math.floor((Math.atan2(p.x, p.z) / (2 * Math.PI) + 1) * 120) % 120; b[i] = Math.max(b[i], Math.hypot(p.x, p.z)) } }); const l = b.map((v, i) => v || b[(i + 119) % 120]), s = l.map((_, i) => (l[(i + 119) % 120] + l[i] * 2 + l[(i + 1) % 120]) / 4); let n = 0; s.forEach((v, i) => { const e = [1, 2, 3, 4].map(k => s[(i + 120 - k) % 120]), d = [1, 2, 3, 4].map(k => s[(i + k) % 120]); if (v > Math.max(...e) && v >= Math.max(...d) && v - Math.min(...e, ...d) > .004) n++ }); return n };
  const mole = dobras(a), duro = dobras(tece({ rigidez: 1 })); is(mole >= 6 && duro < mole, 'dobra em volta, e pano duro dobra menos', [mole, duro]);
  const cort = tece({ tamanho: [1.2, 1], sobre: undefined, pos: [0, 1.5, 0], rot: [90, 0, 0], preso: 'cima', franzir: .4 }), topo = cort.P.slice(0, cort.n), base = cort.P.slice(-cort.n), larg = l => Math.max(...l.map(p => p.x)) - Math.min(...l.map(p => p.x)); is(cort.q && topo.every(p => Math.abs(p.y - 2) < .01) && Math.abs(larg(topo) - .72) < .05 && base.every(p => p.y > .9 && p.y < 1.12) && Math.max(...base.map(p => p.z)) - Math.min(...base.map(p => p.z)) > .03, 'cortina: presa em cima, franzida, pendurada e ondulando', cort.q && [topo[0], larg(topo), base[0]]);
  const band = tece({ tamanho: [.9, .5], sobre: undefined, pos: [.45, 1.5, 0], rot: [90, 0, 0], preso: [[0, 0], [0, .5], [0, 1]], vento: [6, 0, 1.5] }), solta = band.P.filter((_, i) => i % band.n === band.n - 1); is(band.q && solta.reduce((s, p) => s + p.x, 0) / solta.length > .45, 'bandeira: o vento segura o pano esticado', solta.length && solta.reduce((s, p) => s + p.x, 0) / solta.length);
  const area = r => { let s = 0; for (let j = 0; j + 1 < r.k; j++) for (let i = 0; i + 1 < r.n; i++) { const o = j * r.n + i; s += r.P[o + 1].clone().sub(r.P[o]).cross(r.P[o + r.n].clone().sub(r.P[o])).length() } return s }, red = tece({ redondo: true }); is(red.q && area(red) < area(a) * .85 && area(red) > area(a) * .7, '"redondo" corta os cantos', red.q && [area(red), area(a)]);
  const b = tece({}); is(a.q && a.P.every((p, i) => p.distanceTo(b.P[i]) < 1e-9), 'a mesma spec dá sempre o mesmo pano');
  is(/não achei "mesa"/i.test(tece({ sobre: 'mesa' }).m.w.join()), 'peça que não existe avisa');
  const mesa = tece({ sobre: 'mesa', tamanho: [1.3, 1.3] }, [{ nome: 'mesa', tipo: 'grupo', partes: [{ nome: 'tampo', tipo: 'caixa', tamanho: [.8, .05, .8], pos: [0, .7, 0] }, { nome: 'pe', tipo: 'cilindro', tamanho: [.05, .7], pos: [0, .35, 0] }] }]), dentro = mesa.P.filter((_, k) => Math.abs(k % mesa.n / (mesa.n - 1) - .5) < .27 && Math.abs(Math.floor(k / mesa.n) / (mesa.k - 1) - .5) < .27); is(mesa.q && dentro.length > 100 && dentro.every(p => p.y > .715) && mesa.P.some(p => p.y < .55), 'cai em cima de grupo também: toalha de mesa', dentro.length && Math.min(...dentro.map(p => p.y)));
}
console.log('pintura');
{
  const f = (o, s = {}) => { const m = monta({ ...s, partes: [{ nome: 'b', tipo: 'massa', material: { cor: '#804020' }, bolas: [[0, 0, 0, .2]], pintura: [{ pos: [.2, 0, 0], raio: .15, cor: '#20c0ff', borda: .5 }], ...o }] }); return { m, l: malhas(m) } };
  /* cor final do vértice mais perto do ponto, em sRGB */
  const cor = (q, p) => { const g = q.geometry, P = g.attributes.position, K = g.attributes.color; let b = 0, d = 1e9; for (let i = 0; i < P.count; i++) { const e = Math.hypot(P.getX(i) - p[0], P.getY(i) - p[1], P.getZ(i) - p[2]); if (e < d) { d = e; b = i } } const c = q.material.color; return '#' + new T.Color(c.r * K.getX(b) / 255, c.g * K.getY(b) / 255, c.b * K.getZ(b) / 255).convertLinearToSRGB().getHexString() }, perto = (a, b) => [1, 3, 5].every(i => Math.abs(parseInt(a.substr(i, 2), 16) - parseInt(b.substr(i, 2), 16)) < 6);
  const a = f({}).l[0]; is(perto(cor(a, [.2, 0, 0]), '#20c0ff') && perto(cor(a, [-.2, 0, 0]), '#804020'), 'pinta no lugar, com cor mais clara que a peça, e o resto fica', [cor(a, [.2, 0, 0]), cor(a, [-.2, 0, 0])]);
  is(perto(cor(f({ simetria: 'x' }).l[0], [-.2, 0, 0]), '#20c0ff'), 'simetria pinta os dois lados');
  const e = f({ pos: [1, 0, 0], espelhar: 'x' }).l; is(e.length === 2 && perto(cor(e[1], [-.2, 0, 0]), '#20c0ff') && perto(cor(e[1], [.2, 0, 0]), '#804020'), 'a cópia espelhada leva a pintura junto');
  const p = f({ pelo: { comprimento: .02 } }).l.find(q => q.userData.mechas), c = cor(p, [.21, 0, 0]); is(parseInt(c.slice(5), 16) > parseInt(c.slice(1, 3), 16) * 2, 'o pelo nasce na cor da pintura', c);
  is(/pintura 1 precisa/.test(f({ pintura: [{ raio: 1 }] }).m.w.join()), 'pintura sem lugar ou cor avisa');
}
console.log('guia e orçamento');
{
  const guia = Guia.criar(Motor.criar(T));
  is(/"distribuir"/.test(guia.KIT) && /"varredura"/.test(guia.KIT) && /"deformar"/.test(guia.KIT) && /"voxelizar"/.test(guia.KIT) && /"subtrair"/.test(guia.KIT), 'guia ensina os operadores livres');
  const spec = { orcamento_triangulos: 20000, partes: [{ nome: 'a', tipo: 'esfera', tamanho: [.3], lados: 32, pos: [0, .3, 0] }] };
  const m = monta(spec), avisos = Validar.criar(T, m.M).validar(m.s, m.root, m.w);
  is(!avisos.some(a => /triângulos/.test(a.texto)), 'orcamento_triangulos sobe o alvo do validador', avisos);
}
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
