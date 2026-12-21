// Servidor MCP de verdade (next start), chamado como um cliente chama. Precisa do build: npm run test:mcp
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..'), TOKEN = 'token-so-deste-teste';
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x)?.slice(0, 400))) };
const porta = await new Promise(r => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)) }) });
const sobe = (env, p) => new Promise((ok, no) => { const f = spawn(process.execPath, [resolve(raiz, 'node_modules/next/dist/bin/next'), 'start', '-p', p, '-H', '127.0.0.1'], { cwd: raiz, env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', ...env } }); let t = ''; const v = d => { t += d; if (/Ready/.test(t)) ok(f) }; f.stdout.on('data', v); f.stderr.on('data', v); f.on('exit', c => no(new Error('servidor caiu ' + c + t))) });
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
  const l = (await rpc('tools/list', {})).tools.map(t => t.name).sort(); is(l.join() === 'aplicar_patch,criar_modelo,guia,listar_exemplos,pegar_exemplo,renderizar_vistas,validar_spec', 'lista as 7', l);
  is(/"almofada"/.test(txt(await usa('guia'))) && /REGRAS/.test(txt(await usa('guia'))), 'guia traz KIT e RULES com almofada');
  const ex = JSON.parse(txt(await usa('listar_exemplos'))); is(ex.some(e => e.nome === 'sofa') && ex.length >= 7, 'lista exemplos', ex); is(ex.find(e => e.nome === 'lampiao').usa.includes('cortar') && ex.find(e => e.nome === 'mimico').usa.join().includes('animacoes') && !ex.find(e => e.nome === 'sofa').usa.includes('cortar'), 'e diz o que cada um ensina', ex.map(e => [e.nome, e.usa]));
  const sofa = JSON.parse(txt(await usa('pegar_exemplo', { nome: 'sofa' }))); is(sofa.partes.some(p => p.tipo === 'almofada'), 'pega exemplo');
  const pn = JSON.parse(txt(await usa('pegar_exemplo', { nome: 'pinheiro_lowpoly' }))), fx = JSON.parse(txt(await usa('aplicar_patch', { spec: pn, patch: { facetado: true, variar_cor: false } }), 1)); is(pn.variar_cor > 0 && fx.facetado === true && fx.variar_cor === false && /"lamina"/.test(txt(await usa('guia'))), 'lamina, facetado e variar_cor chegam pelo MCP');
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
  const f = await fetch(base + '/api/glb', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify(sofa) }); is(f.ok && Buffer.from(await f.arrayBuffer()).equals(b), '/api/glb entrega o mesmo arquivo, em binário');

  console.log('interface');
  const h = await (await fetch(base + '/')).text(); is(h.includes('<title>Bigorna</title>') && (await Promise.all(['bigorna', 'guia'].map(n => fetch(`${base}/motor/${n}.js`)))).every(q => q.ok), 'a raiz do site abre a ferramenta, sem pedir token');
  is(JSON.stringify(JSON.parse(readFileSync(resolve(raiz, '.next/server/app/api/mcp/route.js.nft.json'), 'utf8')).files).includes('exemplos/sofa.spec.json'), 'os exemplos vão junto no deploy');
  for (const r of ['mcp', 'glb']) is(/manifold\.wasm/.test(readFileSync(resolve(raiz, `.next/server/app/api/${r}/route.js.nft.json`), 'utf8')), `o .wasm dos cortes vai junto em /api/${r}`);
} finally { srv.kill() }
const p2 = porta + 1 > 65535 ? porta - 1 : porta + 1, s2 = await sobe({ BIGORNA_MCP_TOKEN: '' }, p2); s2.removeAllListeners('exit');
try { const r = await fetch(`http://127.0.0.1:${p2}/api/mcp`, { method: 'POST', headers: { Authorization: 'Bearer ' } }); is(r.status === 401, 'sem a variável configurada, ninguém entra', r.status) } finally { s2.kill() }
console.log(fails ? `\n${fails} falha(s)` : '\nTudo certo'); process.exit(fails ? 1 : 0);
