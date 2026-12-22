// Servidor MCP de verdade (next start), chamado como um cliente chama. Precisa do build: npm run test:mcp
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..'), TOKEN = 'token-so-deste-teste';
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x)?.slice(0, 400))) };
const porta = await new Promise(r => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)) }) });
const dados = mkdtempSync(join(tmpdir(), 'bigorna-teste-'));// banco só deste teste: DATABASE_URL vazia ganha do .env.local
const sobe = (env, p) => new Promise((ok, no) => { const f = spawn(process.execPath, [resolve(raiz, 'node_modules/next/dist/bin/next'), 'start', '-p', p, '-H', '127.0.0.1'], { cwd: raiz, env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', DATABASE_URL: '', BIGORNA_DADOS: dados, ...env } }); let t = ''; const v = d => { t += d; if (/Ready/.test(t)) ok(f) }; f.stdout.on('data', v); f.stderr.on('data', v); f.on('exit', c => no(new Error('servidor caiu ' + c + t))) });
const base = `http://127.0.0.1:${porta}`, srv = await sobe({ BIGORNA_MCP_TOKEN: TOKEN }, porta); srv.removeAllListeners('exit');
try {
  let id = 0; const bruto = (method, params, tok = TOKEN) => fetch(base + '/api/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-06-18', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
  const rpc = async (m, p) => { const r = await bruto(m, p), t = await r.text(); if (!r.ok) throw new Error(r.status + ' ' + t); const d = t.startsWith('{') ? t : t.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5)).join(''); const j = JSON.parse(d); if (j.error) throw new Error(JSON.stringify(j.error)); return j.result };
  const usa = (name, args = {}) => rpc('tools/call', { name, arguments: args }), txt = (r, i = 0) => r.content[i].text;

  console.log('token');
  is((await bruto('tools/list', {}, null)).status === 401 && (await bruto('tools/list', {}, 'errado')).status === 401, 'sem token ou com token errado dá 401');
  is((await fetch(base + '/api/mcp')).status === 401 && (await fetch(base + '/api/glb', { method: 'POST', body: '{}' })).status === 401, 'vale pra todas as rotas da API');

  console.log('ferramentas');
  const ini = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'teste', version: '1' } }); is(ini.serverInfo.name === 'bigorna', 'inicializa');
  const l = (await rpc('tools/list', {})).tools.map(t => t.name).sort(); is(l.join() === 'aplicar_patch,comparar,criar_modelo,guia,listar_exemplos,listar_publicados,pegar_exemplo,pegar_publicado,publicar_modelo,renderizar_vistas,validar_spec', 'lista as 11', l);
  { const base = txt(await usa('guia')), pes = txt(await usa('guia', { tema: 'pessoa' })), dois = txt(await usa('guia', { tema: ['pessoa', 'objeto'] })), inteiro = txt(await usa('guia', { tema: 'tudo' }));
    is(/"cilindro": \[/.test(base) && /REGRAS/.test(base) && !/"almofada": \[/.test(base) && ['pessoa', 'bicho', 'maquina', 'construcao', 'natureza', 'objeto', 'tudo'].every(t => base.includes('"' + t + '"')), 'guia sem tema traz a base e a lista de temas', base.slice(0, 300));
    is(/"humano": corpo/.test(pes) && /RECEITA/.test(pes) && !/"almofada": \[/.test(pes) && /TAMBÉM EXISTEM/.test(pes) && /aplicar_patch/.test(pes), 'guia de um tema traz as peças, a receita e o índice do resto', pes.length);
    is(/"humano": corpo/.test(dois) && /"almofada": \[/.test(dois), 'aceita mais de um tema'); is(/"almofada": \[/.test(inteiro) && /"humano": corpo/.test(inteiro) && /"engrenagem": \[/.test(inteiro) && /REGRAS/.test(inteiro), '"tudo" traz o guia inteiro');
    is((await usa('guia', { tema: 'carro' }).catch(e => ({ isError: true, e: e.message }))).isError, 'tema que não existe é erro') }
  const ex = JSON.parse(txt(await usa('listar_exemplos'))); is(ex.some(e => e.nome === 'sofa') && ex.length >= 7, 'lista exemplos', ex); is(ex.find(e => e.nome === 'lampiao').usa.includes('cortar') && ex.find(e => e.nome === 'mimico').usa.join().includes('animacoes') && !ex.find(e => e.nome === 'sofa').usa.includes('cortar'), 'e diz o que cada um ensina', ex.map(e => [e.nome, e.usa]));
  const sofa = JSON.parse(txt(await usa('pegar_exemplo', { nome: 'sofa' }))); is(sofa.partes.some(p => p.tipo === 'almofada'), 'pega exemplo');
  const pn = JSON.parse(txt(await usa('pegar_exemplo', { nome: 'pinheiro_lowpoly' }))), fx = JSON.parse(txt(await usa('aplicar_patch', { spec: pn, patch: { facetado: true, variar_cor: false } }), 1)); is(pn.variar_cor > 0 && fx.facetado === true && fx.variar_cor === false && /"lamina"/.test(txt(await usa('guia', { tema: 'objeto' }))), 'lamina, facetado e variar_cor chegam pelo MCP');
  is((await usa('pegar_exemplo', { nome: '../package' })).isError, 'nome inválido não lê arquivo de fora');
  const c = await usa('criar_modelo', { spec: sofa }), r = JSON.parse(txt(c)), b = Buffer.from(c.content[1].resource.blob, 'base64');
  is(b.subarray(0, 4).toString() === 'glTF' && b.readUInt32LE(8) === b.length && b.length === r.glb.bytes && r.resumo.triangulos > 1000, 'criar_modelo devolve GLB com magic glTF', r);
  is((await usa('criar_modelo', { spec: JSON.stringify(sofa), incluir_glb: false })).content.length === 1, 'aceita spec em texto, e GLB é opcional');
  const gigante = { partes: Array.from({ length: 40 }, (_, i) => ({ nome: 'm' + i, tipo: 'massa', detalhe: 3, bolas: [[0, 0, 0, .3 + i / 1000]], pos: [i, .3, 0] })) }, g = await usa('criar_modelo', { spec: gigante }); is(g.content.length === 1 && /4,5 MB/.test(JSON.parse(txt(g)).glb.aviso), 'GLB grande demais avisa em vez de quebrar', txt(g));
  const p = await usa('aplicar_patch', { spec: sofa, patch: { mudar: { assento: { estufamento: .8 } }, remover: ['almofada_solta'] } }), nova = JSON.parse(txt(p, 1)); is(JSON.parse(txt(p)).mudancas === 2 && nova.partes.length === sofa.partes.length - 1 && nova.partes.find(q => q.nome === 'assento').estufamento === .8, 'aplicar_patch devolve a spec corrigida');
  is((await usa('aplicar_patch', { spec: sofa, patch: { mudar: { nada: { pos: [0, 0, 0] } } } })).isError, 'patch sem alvo é erro legível');
  const v = JSON.parse(txt(await usa('validar_spec', { spec: { partes: [{ nome: 'a', tipo: 'caixa', material: 'kriptonita', pos: [0, .05, 0] }, { nome: 'b', tipo: 'esfera', pos: [0, 3, 0] }] } }))); is(!v.ok && v.problemas.some(q => /kriptonita/.test(q.texto)) && v.problemas.some(q => q.peca === 'b' && /flutuando/.test(q.texto)), 'validar_spec aponta os problemas', v);
  is((await usa('validar_spec', { spec: { nome: 'vazia' } })).isError, 'spec sem peças é erro legível');
  const im = (await usa('renderizar_vistas', { spec: sofa, tamanho: 512 })).content[0]; is(im.type === 'image' && Buffer.from(im.data, 'base64').subarray(1, 4).toString() === 'PNG', 'renderizar_vistas devolve PNG');
  const fo = await usa('renderizar_vistas', { spec: sofa, tamanho: 512, foco: sofa.partes[0].nome }), fj = JSON.parse(txt(fo, 1)); is(fo.content[0].type === 'image' && fj.foco === sofa.partes[0].nome && fj.quadro_m > 0 && fj.regua_m > 0, 'renderizar_vistas enquadra o foco e diz a régua', fj);
  { const furo = { partes: [{ nome: 'b', tipo: 'caixa', tamanho: [1, 1, 1], pos: [0, .5, 0], material: 'osso', cortar: { tipo: 'cilindro', tamanho: [.2, 2], material: 'laranja' } }] }, r = JSON.parse(txt(await usa('validar_spec', { spec: furo }))); is(r.ok && !r.problemas.length && r.resumo.malhas === 2, 'corte de verdade funciona no servidor', r); const g = await fetch(base + '/api/glb', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify(furo) }); is(g.ok && JSON.parse(Buffer.from(await g.arrayBuffer()).subarray(20).toString('latin1').split('\0')[0].match(/^{.*}/)[0]).materials.length === 2, 'e na rota do GLB') }
  const fe = await usa('renderizar_vistas', { spec: sofa, foco: 'nao_existe' }); is(fe.isError && /Não achei "nao_existe"/.test(txt(fe)), 'foco que não existe é erro legível', txt(fe));
  const solta = JSON.parse(txt(await usa('validar_spec', { nome: 'solta', partes: [{ nome: 'a', tipo: 'caixa', pos: [0, .1, 0] }] }))); is(solta.resumo.nome === 'solta' && solta.ok, 'aceita a spec sem o envelope {"spec": ...}', solta);
  { const lado = await usa('renderizar_vistas', { spec: sofa, tamanho: 512, camera: { giro: 35, altura: 12 } }), li = Buffer.from(lado.content[0].data, 'base64'), lj = JSON.parse(txt(lado, 1)); is(li.subarray(1, 4).toString() === 'PNG' && li.readUInt32BE(16) === 512 && lj.camera.giro === 35, 'renderizar_vistas com "camera" desenha uma vista só, daquele ângulo', lj.camera);
    const foto = 'data:image/png;base64,' + lado.content[0].data, cp = await usa('comparar', { spec: sofa, imagem: foto }), cj = JSON.parse(txt(cp, 1)); is(cp.content[0].type === 'image' && Math.abs(cj.camera.giro - 35) <= 8 && cj.semelhanca > 92 && /Silhueta/.test(cj.leia), 'comparar acha o ângulo da foto e mede', [cj.camera, cj.semelhanca, cj.leia]);
    const magro = structuredClone(sofa); magro.partes = magro.partes.slice(0, Math.ceil(magro.partes.length / 2)); const c2 = JSON.parse(txt(await usa('comparar', { spec: magro, imagem: foto, giro: 35, altura: 12 }), 1)); is(c2.semelhanca < cj.semelhanca - 5 && c2.diferencas.length && c2.camera.giro === 35, 'modelo diferente da foto: aponta onde', c2.leia);
    const ruim = await usa('comparar', { spec: sofa, imagem: 'data:image/png;base64,AAAA' }), nada = await usa('comparar', { spec: sofa }); is(ruim.isError && /imagem/.test(txt(ruim)) && nada.isError && /imagem/.test(txt(nada)), 'imagem ruim ou faltando é erro legível', [txt(ruim), txt(nada)]) }
  const vz = await usa('renderizar_vistas', { tamanho: 512 }); is(vz.isError && /Faltou a spec/.test(txt(vz)), 'sem spec nenhuma, o erro explica o formato', txt(vz));
  { const { createServer: srvHttp } = await import('node:http'), { createRequire } = await import('node:module'), Mo = createRequire(import.meta.url)('../public/motor/bigorna.js').criar(createRequire(import.meta.url)('three'));
    const g = new Uint8Array(4 * 4 * 4); for (let i = 0; i < 16; i++) g.set(i % 5 ? [232, 112, 30, 255] : [0, 0, 0, 0], i * 4);
    const png = Buffer.from(Mo.pngBytes(4, 4, g)), img = srvHttp((q, r) => { if (q.url === '/logo.png') { r.writeHead(200, { 'Content-Type': 'image/png' }); r.end(png) } else { r.writeHead(404); r.end() } });
    await new Promise(r => img.listen(0, '127.0.0.1', r)); const u = `http://127.0.0.1:${img.address().port}`;
    try {
      const dec = imagem => ({ nome: 'img', partes: [{ nome: 'placa', tipo: 'caixa', tamanho: [.3, .3, .02], pos: [0, .15, 0] }, { nome: 'logo', tipo: 'decalque', tamanho: [.2, 0], imagem, pos: [0, .15, .0102] }] });
      const vi = await usa('renderizar_vistas', { spec: dec(u + '/logo.png'), tamanho: 512 }), vj = JSON.parse(txt(vi, 1)); is(vi.content[0].type === 'image' && vj.resumo.pecas === 2, 'decalque com link de PNG: o servidor baixa e monta', vj);
      const tx = JSON.parse(txt(await usa('validar_spec', { spec: { materiais: { quadro: { textura: u + '/logo.png', escala_textura: .2 } }, partes: [{ nome: 'q', tipo: 'caixa', tamanho: [.4, .4, .4], pos: [0, .2, 0], material: 'quadro' }] } }))); is(tx.ok && !tx.problemas.some(q => /textura/.test(q.texto)), 'textura de material por link: o servidor baixa', tx.problemas);
      const to = JSON.parse(txt(await usa('validar_spec', { spec: { materiais: { q: { textura: { tipo: u + '/logo.png', escala: .2 } } }, partes: [{ nome: 'q', tipo: 'caixa', tamanho: [.4, .4, .4], pos: [0, .2, 0], material: 'q' }] } }))); is(to.ok && !to.problemas.length, 'link também dentro de "textura":{"tipo"}', to.problemas);
      const v4 = await usa('validar_spec', { spec: dec(u + '/nao.png') }); is(v4.isError && /respondeu 404/.test(txt(v4)), 'link de imagem quebrado é erro legível', txt(v4));
      const cr = await usa('criar_modelo', { spec: dec(u + '/logo.png') }), gl = Buffer.from(cr.content[1].resource.blob, 'base64'), js = JSON.parse(gl.subarray(20, 20 + gl.readUInt32LE(12)).toString()); is(js.images?.length === 1 && js.materials.some(m => m.alphaMode === 'MASK'), 'o GLB leva a imagem baixada', js.materials);
    } finally { img.close() }
  }
  { const p = tipo => ({ spec: { materiais: { m: { textura: { tipo, normal: '/texturas/la_normal.jpg', aspereza: '/texturas/la_arm.jpg', escala: .3 } } }, partes: [{ nome: 'a', tipo: 'caixa', tamanho: [.4, .4, .4], pos: [0, .2, 0], material: 'm' }] } });
    const ok = JSON.parse(txt(await usa('validar_spec', p('/texturas/la_cor.jpg')))); is(ok.ok && !ok.problemas.length, 'textura fotográfica da casa carrega no servidor', ok.problemas);
    const g = await fetch(base + '/api/glb', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify(p('/texturas/la_cor.jpg').spec) }), n = (await g.arrayBuffer()).byteLength; is(g.ok && n > 3e6 && n < 4.5e6, 'e vai inteira no GLB', n);
    for (const ruim of ['/texturas/../../.env.local', '/texturas/nada.jpg', '/etc/passwd']) { const e = await usa('validar_spec', p(ruim)); is(e.isError && /Não existe a textura/.test(txt(e)), 'não lê arquivo de fora: ' + ruim, txt(e)) } }
  const f = await fetch(base + '/api/glb', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify(sofa) }); is(f.ok && Buffer.from(await f.arrayBuffer()).equals(b), '/api/glb entrega o mesmo arquivo, em binário');

  console.log('galeria');
  const api = (c, o = {}, tok = TOKEN) => fetch(base + '/api/modelos' + c, { ...o, headers: tok ? { Authorization: 'Bearer ' + tok } : {} }), home = async () => (await fetch(base + '/')).text();
  is(/Nada publicado ainda/.test(await home()), 'a home abre com a galeria vazia');
  is((await api('', { method: 'POST', body: '{}' }, null)).status === 401 && (await api('/sofa', { method: 'DELETE' }, 'errado')).status === 401, 'publicar e apagar pedem token');
  const pu = JSON.parse(txt(await usa('publicar_modelo', { spec: sofa, titulo: 'Sofá de teste', categoria: 'Móveis' }))); is(pu.id === 'sofa_de_teste' && pu.triangulos === r.resumo.triangulos && !pu.animado, 'publicar_modelo guarda', pu);
  const de = await usa('publicar_modelo', { spec: sofa, titulo: 'Sofá de teste' }); is(de.isError && /Já existe/.test(txt(de)) && (await api('', { method: 'POST', body: JSON.stringify({ spec: sofa, titulo: 'Sofá de teste' }) })).status === 409, 'mesmo título não apaga o que já está lá', txt(de));
  is(JSON.stringify(JSON.parse(txt(await usa('pegar_publicado', { id: pu.id })))) === JSON.stringify(sofa), 'pegar_publicado devolve a spec igual, na mesma ordem');
  is((await usa('pegar_publicado', { id: 'nada' })).isError && (await api('/nada', {}, null)).status === 404 && (await api('/nada/capa', {}, null)).status === 404, 'id que não existe é erro legível');
  const tr = JSON.parse(txt(await usa('publicar_modelo', { spec: nova, titulo: 'Sofá de teste', categoria: 'Móveis', substituir: true }))); is(tr.id === pu.id && tr.versao !== pu.versao && JSON.parse(txt(await usa('listar_publicados'))).length === 1, 'substituir troca sem duplicar', tr);
  is((await api('', { method: 'POST', body: JSON.stringify({ spec: sofa, titulo: 'x', categoria: 'Nada' }) })).status === 400 && (await api('', { method: 'POST', body: 'lixo' })).status === 400, 'categoria errada e corpo quebrado dão 400');
  const cp = await api('/sofa_de_teste/capa', {}, null), cb = Buffer.from(await cp.arrayBuffer()); is(cp.headers.get('content-type') === 'image/png' && cb.subarray(1, 4).toString() === 'PNG' && cb.readUInt32BE(16) === 640, 'a capa é um PNG de 640, sem token');
  is(/Sofá de teste/.test(await home()), 'o publicado aparece na home');
  const nav = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal'] });
  try {
    const g = await nav.newPage(); g.on('pageerror', e => is(false, 'erro na página: ' + e.message));
    const ultimo = () => g.evaluate(() => localStorage.getItem('bigorna.ultimo')), meu = JSON.stringify({ nome: 'meu_projeto', partes: [{ nome: 'a', tipo: 'caixa', pos: [0, .5, 0] }] });
    await g.goto(base + '/editor'); await g.evaluate(m => localStorage.setItem('bigorna.ultimo', m), meu);
    await g.goto(base + '/'); await g.click('.grade a'); await g.waitForFunction(() => /aberto da galeria/.test(document.body.textContent));
    is(g.url().endsWith('/editor?modelo=sofa_de_teste') && await ultimo() === meu, 'o card abre no editor sem tomar o lugar do projeto aberto');
    await g.click('#bPub'); await g.type('#pTok', 'errado'); await g.click('#pGo'); await g.waitForFunction(() => /Token ausente ou errado/.test(document.querySelector('#pMsg').textContent)); is(true, 'token errado aparece na janela');
    await g.$eval('#pTok', (e, t) => { e.value = t }, TOKEN); await g.click('#pGo'); await g.waitForFunction(() => document.querySelector('#pGo').textContent === 'Substituir'); is(true, 'título repetido pede pra confirmar');
    await g.click('#pGo'); await g.waitForFunction(() => !document.querySelector('#pDlg').open); is((await (await api('', {}, null)).json())[0].versao !== tr.versao, 'e o botão Publicar do editor troca o modelo');
    await g.click('#bUndo'); is(JSON.parse(await ultimo()).nome === 'meu_projeto' && !g.url().includes('modelo='), 'desfazer volta pro projeto que estava aberto');
    const zd = mkdtempSync(join(tmpdir(), 'bigorna-zip-')), cx = n => ({ nome: n, partes: [{ nome: 'a', tipo: 'caixa', pos: [0, .5, 0] }] });
    writeFileSync(join(zd, '01-barco-azul.spec.json'), JSON.stringify(cx('barco'))); writeFileSync(join(zd, '02-x.spec.json'), JSON.stringify({ ...cx('x'), titulo: 'Baú de prata', categoria: 'moveis' })); writeFileSync(join(zd, 'outro.json'), '{"a":1}'); execFileSync('zip', ['-q', '-r', 'm.zip', '.'], { cwd: zd });
    await g.goto(base + '/subir', { waitUntil: 'networkidle0' }); await (await g.$('#arquivos')).uploadFile(join(zd, 'm.zip')); await g.waitForSelector('.fila li');
    const fila = await g.$$eval('.fila li', l => l.map(x => [x.querySelector('input').value, x.querySelector('select').value].join('/'))), er = await g.$eval('.erros', e => e.textContent); is(fila.join() === 'Barco azul/Veículos,Baú de prata/Móveis' && /outro\.json/.test(er), '/subir lê o zip, tira título e categoria e avisa do que não serve', [fila, er]);
    await g.$eval('#token', e => e.select()); await g.type('#token', 'errado'); await g.click('#publicar'); await g.waitForSelector('li[data-estado=erro]'); is((await (await api('', {}, null)).json()).length === 1, 'com token errado nada sobe');
    await g.$eval('#token', e => e.select()); await g.type('#token', TOKEN); await g.click('#publicar'); await g.waitForSelector('.pronto'); const ids = (await (await api('', {}, null)).json()).map(m => m.id); is(ids.slice(0, 2).join() === 'barco_azul,bau_de_prata', 'publica todos, na ordem da lista', ids);
    await (await g.$('#arquivos')).uploadFile(join(zd, 'm.zip')); await g.waitForSelector('li[data-estado=pronto]'); await g.click('#publicar'); await g.waitForFunction(() => document.querySelectorAll('li[data-estado=existe]').length === 2); is(true, 'repetido pede pra substituir em vez de apagar');
    for (const i of ['barco_azul', 'bau_de_prata']) await api('/' + i, { method: 'DELETE' });
    const zip = readFileSync(join(zd, 'm.zip')), manda = (q = '', tok = TOKEN) => api('/zip' + q, { method: 'POST', body: zip }, tok); is((await manda('', null)).status === 401, 'mandar o zip direto pede token');
    const z1 = await manda(), zj = await z1.json(); is(z1.status === 201 && zj.publicados.map(p => p.titulo + '/' + p.categoria).join() === 'Baú de prata/Móveis,Barco azul/Veículos' && zj.recusados.length === 1, 'uma IA sobe o zip inteiro numa chamada', zj);
    const z2 = await manda(), z2j = await z2.json(); is(z2.status === 422 && z2j.recusados.filter(r => /Já existe/.test(r.motivo)).length === 2 && (await manda('?substituir=1')).status === 201, 'repetido volta como recusado, e ?substituir=1 troca', z2j);
    is((await api('/zip', { method: 'POST', body: 'lixo' })).status === 400, 'zip quebrado dá 400');
    for (const i of ['barco_azul', 'bau_de_prata']) await api('/' + i, { method: 'DELETE' }); rmSync(zd, { recursive: true, force: true });
  } finally { await nav.close() }
  is((await api('/sofa_de_teste', { method: 'DELETE' })).ok && /Nada publicado ainda/.test(await home()), 'apagar tira da home');

  console.log('interface');
  const h = await (await fetch(base + '/editor')).text(); is(h.includes('<title>Bigorna</title>') && (await Promise.all(['bigorna', 'guia'].map(n => fetch(`${base}/motor/${n}.js`)))).every(q => q.ok), '/editor abre a ferramenta, sem pedir token');
  is(JSON.stringify(JSON.parse(readFileSync(resolve(raiz, '.next/server/app/api/mcp/route.js.nft.json'), 'utf8')).files).includes('exemplos/sofa.spec.json'), 'os exemplos vão junto no deploy');
  for (const r of ['mcp', 'glb', 'modelos', 'modelos/zip']) is(/manifold\.wasm/.test(readFileSync(resolve(raiz, `.next/server/app/api/${r}/route.js.nft.json`), 'utf8')), `o .wasm dos cortes vai junto em /api/${r}`);
} finally { srv.kill() }
const p2 = porta + 1 > 65535 ? porta - 1 : porta + 1, s2 = await sobe({ BIGORNA_MCP_TOKEN: '' }, p2); s2.removeAllListeners('exit');
try { const r = await fetch(`http://127.0.0.1:${p2}/api/mcp`, { method: 'POST', headers: { Authorization: 'Bearer ' } }); is(r.status === 401, 'sem a variável configurada, ninguém entra', r.status) } finally { s2.kill() }
rmSync(dados, { recursive: true, force: true });
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
