// O guia ensina à IA tudo que o motor faz e continua curto. Com tema, vai só o que o modelo precisa.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), T = req('three'), M = req('../public/motor/bigorna.js').criar(T), G = req('../public/motor/guia.js').criar(M), g = G.guideText();
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))) };
const falta = l => l.trim().split(/\s+/).filter(n => !g.includes('"' + n + '"'));
const confere = (nome, l) => { const f = falta(l); is(!f.length, nome, f) };
confere('peças', 'caixa cilindro cone esfera toro folhagem organico massa humano curva cinta decalque tronco folha folhas rocha contorno lamina grupo afunilada almofada moldura engrenagem rachada aneis malha varredura extrusao grade tela led vidro pano');
confere('operadores e acabamento', 'distribuir pelo tufos pintura repetir espelhar deformar voxelizar cortar intersectar unir facetado variar_cor manchas semente travado animacoes orcamento_triangulos sombra');
confere('campos', 'nome tipo tamanho pos rot escala material chanfro borda redonda lados bolas tubos fusao detalhe simetria expressao roupas cobre manga decote decote_fundo folga dobras bufante abre comprimento altura idade sexo etnia musculo cabeca formas pose rosto tronco quadril abertura roupa_base forca borda arrepio densidade evitar comprimento sentido subtrair pontos raios virada fechada paleta pixels imagem nitido suave base_larga irregular ramos raizes inicio fim comprimento raio curvatura abertura subramos inclinacao arredondar espessura_base espessura_fio corte rampa partes topo parede estufamento fundo dentes dente furo espessura placas fenda miolo fio relevo y giro centro faces perfil escala_perfil torcer cima segmentos plano origem normal u forma w h r altura');
confere('distribuir e deformar', 'em curva superficie n orientar frente tangente manter alvo lado baixo tras esquerda direita afastamento circulo retangulo passo variacao rotacao_var eixo afunilar entortar ruido');
confere('materiais', 'materiais base cor rugosidade metalico opacidade transparente emissivo intensidade_emissiva lado_duplo textura veio tijolo ladrilho tecido escovado ruido pixel desgaste escala_textura forca_textura giro_textura arranhoes quantidade');
confere('animação', 'faz girar voltas tempo balancar graus deslizar ate pulsar modo ida atraso alternar');
is(Object.keys(M.PAL).every(k => g.includes(k)), 'paleta inteira');
confere('mãos e poses do humano', Object.keys(M.HUM_DEDOS).concat(Object.keys(M.HUM_POSES)).join(' '));
is(g.length < 23000, 'cabe em 23.000 caracteres (antes de aumentar o limite, veja o que dá pra enxugar)', g.length);

console.log('temas');
const ids = (G.TEMAS ?? []).map(t => t.id), HOJE = 20741; // tamanho do guia inteiro antes de existir tema
is(ids.join() === 'pessoa,bicho,maquina,construcao,natureza,objeto' && G.TEMAS.every(t => t.nome && t.para), 'os seis, com nome e pra que serve', G.TEMAS);
const extra = 'roupas distribuir deformar pelo tufos pintura voxelizar cortar intersectar unir'.split(' '), tudo = [...M.TIPOS, ...extra];
const pedido = Object.fromEntries(ids.map(t => [t, G.guideText([t])])), explica = (txt, n) => new RegExp('^- (tipo )?"' + n + '"(:| =|:\\[| do )', 'm').test(txt), indice = txt => txt.split('TAMBÉM EXISTEM')[1] ?? '', cita = (txt, n) => indice(txt).includes('\n- "' + n + '" (');
{ const orfas = tudo.filter(n => !ids.some(t => explica(pedido[t].split('TAMBÉM EXISTEM')[0], n))); is(ids.length && !orfas.length, 'toda peça e operador do motor aparece em pelo menos um tema', orfas) }
for (const t of ids) { const corpo = pedido[t].split('TAMBÉM EXISTEM')[0], some = tudo.filter(n => explica(corpo, n) === cita(pedido[t], n)); is(!some.length, t + ': cada peça está explicada ou no índice, nunca nos dois', some); is(pedido[t].length < HOJE, t + ': menor que o guia inteiro de antes', pedido[t].length) }
if (ids.length) {
  is(/RECEITA/.test(pedido.pessoa) && !/RECEITA/.test(pedido.maquina) && !/RECEITA/.test(g), 'a receita só vai no tema dela');
  for (const t of ids) { const r = (pedido[t].split('RECEITA DE')[1] ?? '').split('TAMBÉM EXISTEM')[0], some = tudo.filter(n => r.includes('"' + n + '"') && cita(pedido[t], n)); is(!some.length, t + ': a receita só usa peça que o tema explica', some) }
  is(/queixo_largura/.test(pedido.pessoa) && /surpreso/.test(pedido.pessoa) && !/queixo_largura/.test(pedido.maquina) && !/\{\{/.test(g + Object.values(pedido).join()), 'as listas do motor entram no lugar');
  const dois = G.guideText(['pessoa', 'objeto']), l = dois.split('\n').filter(x => x.length > 20); is(explica(dois, 'humano') && explica(dois, 'lamina') && !cita(dois, 'lamina') && new Set(l).size === l.length, 'dois temas somam sem repetir linha', l.filter((x, i) => l.indexOf(x) !== i));
  is(G.guideText([]) === g && G.guideText(['tudo']) === g && G.guideText(['pessoa', 'tudo']) === g && !/TAMBÉM EXISTEM/.test(g) && G.guideText(['objeto', 'pessoa']) === dois, 'sem tema ou com "tudo" vai o guia inteiro, e a ordem não importa');
  let erro = ''; try { G.guideText(['carro']) } catch (e) { erro = e.message } is(/"carro".*pessoa.*objeto/.test(erro), 'tema errado diz quais existem', erro);
  const s = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/guia.mjs', import.meta.url)), '--conferir'], { encoding: 'utf8' }); is(s.status === 0, 'temas.js bate com os arquivos de guia/ (se falhar: npm run guia)', s.stderr);
  console.log('  caracteres: tudo ' + g.length + ', ' + ids.map(t => t + ' ' + pedido[t].length).join(', '));
}
console.log(fails ? '\n' + fails + ' falha(s)' : '\nTudo certo'); process.exit(fails ? 1 : 0);
