// O guia vai inteiro pra IA: tem que ensinar tudo que o motor faz e continuar curto.
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), T = req('three'), M = req('../public/motor/bigorna.js').criar(T), G = req('../public/motor/guia.js').criar(M), g = G.guideText();
let fails = 0; const is = (c, m, x) => { if (!c) fails++; console.log((c ? '  ok    ' : '  FALHA ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))) };
const falta = l => l.trim().split(/\s+/).filter(n => !g.includes('"' + n + '"'));
const confere = (nome, l) => { const f = falta(l); is(!f.length, nome, f) };
confere('peças', 'caixa cilindro cone esfera toro folhagem organico massa humano curva cinta decalque tronco folha folhas rocha contorno lamina grupo afunilada almofada moldura engrenagem rachada aneis malha varredura extrusao grade tela led vidro');
confere('operadores e acabamento', 'distribuir pelo pintura repetir espelhar deformar voxelizar cortar intersectar unir facetado variar_cor manchas semente travado animacoes orcamento_triangulos sombra');
confere('campos', 'nome tipo tamanho pos rot escala material chanfro borda redonda lados bolas tubos fusao detalhe simetria expressao roupas cobre manga decote decote_fundo folga dobras bufante abre comprimento altura idade sexo etnia musculo cabeca formas pose rosto tronco quadril abertura roupa_base forca borda arrepio densidade evitar comprimento sentido subtrair pontos raios virada fechada paleta pixels imagem nitido suave base_larga irregular ramos raizes inicio fim comprimento raio curvatura abertura subramos inclinacao arredondar espessura_base espessura_fio corte rampa partes topo parede estufamento fundo dentes dente furo espessura placas fenda miolo fio relevo y giro centro faces perfil escala_perfil torcer cima segmentos plano origem normal u forma w h r altura');
confere('distribuir e deformar', 'em curva superficie n orientar frente tangente manter alvo lado baixo tras esquerda direita afastamento circulo retangulo passo variacao rotacao_var eixo afunilar entortar ruido');
confere('materiais', 'materiais base cor rugosidade metalico opacidade transparente emissivo intensidade_emissiva lado_duplo textura veio tijolo ladrilho tecido escovado ruido pixel desgaste escala_textura forca_textura giro_textura arranhoes quantidade');
confere('animação', 'faz girar voltas tempo balancar graus deslizar ate pulsar modo ida atraso alternar');
is(Object.keys(M.PAL).every(k => g.includes(k)), 'paleta inteira');
is(g.length < 22000, 'cabe em 22.000 caracteres (antes de aumentar o limite, veja o que dá pra enxugar)', g.length);
console.log(fails ? '\n' + fails + ' falha(s)' : '\nTudo certo'); process.exit(fails ? 1 : 0);
