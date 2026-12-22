---
nome: Pessoa
para: gente, personagem humano, NPC
usa: massa, pelo, pintura, cinta
---

## Peças

### humano | corpo de gente pronto, com pose, mãos e rosto realista ou anime
- "humano": corpo pronto, com mão, pé e rosto. Pé em y=0, olha pra +Z; "_e" = esquerda DELE (+X), "_d" = direita. "altura" m, "idade" 10-80, "sexo":"masculino"|"feminino", "etnia":"branca"|"negra"|"asiatica", "musculo" e "peso" 0-1 (0.5), "cabeca" = tamanho dela (1; anime 1.15), "olhos" e "sobrancelha" = cor, "material" = pele. "rosto":"anime", com "expressao":"bravo" ou {"bravo":0.5,...} ({{expressoes}}); "sem" deixa só o pescoço. No anime, o resumo traz "encaixe_cabeca" (pos, rot, escala): use num grupo pra chapéu, com as medidas do "cabelo". "formas":{"nariz_largura":-0.5,...} de -1 a 1: {{formas}}. No anime, em vez das do rosto: {{formas_anime}} ("cilio":-1 = traço simples, de homem; "iris":-1 = pontinho); e "olhar":[lado,cima,junta] de -1 a 1. "busto":true = só do peito pra cima. "pose":"parado"|"a"|"t"|"andando"|"sentado"|"guarda", ou {"base":"parado","mao_e":[x,y,z],"pe_d":[x,y,z],"cotovelo_e" e "joelho_d":[x,y,z] = pra que lado apontam,"tronco" e "cabeca":[inclina,gira,tomba] em graus,"quadril":[x,y,z] = desloca,"abertura":m entre os pés}. Mão, também dentro de "pose": "dedos_e":"aberta"|"relaxada"|"segurando"|"varinha"|"punho"|"apontando"; "eixo_e":[x,y,z] = direção do objeto, saindo do lado do polegar; "palma_e" = pra onde ela olha. O centro da pegada para no ponto de "mao_e": ponha o objeto ali. Vem com roupa de baixo ("roupa_base" = material). ~32 mil triângulos; não aceita cortar nem unir. O resumo devolve "humanos": onde ficou cada parte (topo, mao_d, medidas da cintura...). Encaixe acessório por esses números, nunca no chute.

### roupas | camisa, calça, saia e túnica que nascem do corpo do "humano"
- "roupas" do "humano": já na medida e na pose: [{"cobre":"tronco"|"pernas"|"saia", "material":..., "comprimento":0-1 (pernas e saia: da cintura ao tornozelo; tronco: 0 para na cintura, 1 desce 17 cm), "folga" m (tronco 0.01, pernas 0.02), "dobras" 0-1 (0.5), "borda":"rasgada"}]. Só no tronco: "manga" 0 (regata) a 1 (pulso), "decote":"redondo"|"v"|"alto", "decote_fundo" m. Só nas pernas: "bufante" 0-1 enche antes da barra. Na saia: "abre" 0-0.5. Tronco e saia passam por fora da calça ("por_dentro":true inverte). "detalhe" 0-2 (2; use 1 pra pesar 4x menos). Túnica = tronco + saia curta e cinto na emenda.

### cabelo | mechas esculpidas na cabeça do "humano": espetado, liso, rabo, curto
- "cabelo" do "humano": {"material":...,"mechas":[...]}. Um casco fecha a cabeça e tudo segue a pose, nos dois rostos ("volume" 0-1, 0.4; "casco":false tira; "costeleta" 0-1, 0.4). Medidas da cabeça: queixo [0,0,0], topo y 0.246, lados x ±0.1, testa z 0.11, nuca z -0.12, ombro y -0.1. Mecha: {"nasce":"topo"|"coroa"|"frente"|"tempora"|"lado"|"tras"|"nuca" (+ _e ou _d) ou [giro, altura] em graus ([0,0] = frente, [90,0] = esquerda dele, [0,90] = topo), "ponta":[x,y,z], "grossura" m (0.05; espeto 0.12), "passa":[[x,y,z],...] se cai comprida, "curva" -1 a 1 (0.12), "chata" e "afina" 0-1 (0.45 e 0.5), "espelhar":true, "material"}. Leque: "ate":{"nasce","ponta","passa"} da última, "n":7, "varia" 0-1. Coque: "bolas":[{"pos","raio"}].

## Regras

- Gente: o corpo é um "humano", nunca "massa", caixas ou esferas soltas. Sapato e acessório vão por cima, em peças separadas.

## Receita

Com renderizar_vistas, olhe o render a cada etapa (a cabeça com "foco" no cabelo). Sem ele, monte tudo nesta ordem. A = o valor que você pôs em "altura". As medidas em A valem pra adulto em pé ("parado"); em outra pose, use as do resumo ("humanos").
1. Referência: pose e lista de roupas e acessórios, de dentro pra fora.
2. Corpo: um "humano", já na pose. Na raiz, "orcamento_triangulos":90000. Com anime e "cabeca":1.15 o total passa 8% de "altura": divida a altura pedida por 1.08.
3. Rosto: realista, ou "anime" com "cabeca":1.15 e "expressao". O anime é SÓ A FRENTE da cabeça: sem "cabelo", capuz ou capacete ela fica aberta atrás.
4. Cabelo: "cabelo" do "humano". Olhe a silhueta da referência e conte as pontas: uma mecha grossa por ponta, primeiro as de trás e de cima, depois lados, por último a franja. 12 a 25 mechas bastam. Rosto conhecido se faz nas "formas": compare olho, queixo e sobrancelha com a referência. Exemplos: "goku" e "goku_busto" (espetos e rosto), "sasuke" (espetos pra trás e franja comprida), "cabelo_longo", "cabelo_rabo", "cabelo_curto".
5. Roupa: "roupas" com "detalhe":1. Camisa e colete juntos: "folga" 0.008 e 0.028, a de dentro com "comprimento":0. Com saia, afaste a mão solta: "mao_e":[0.17A,0.49A,0.05A]. O pé vem descalço. Sapato: "grupo" com "espelhar":"x", pos [0.114A (mulher 0.1A), 0, 0.009A] e uma "massa" de "fusao" 0.03: bolas {"pos":[0.028,0.043,0.145],"raio":[0.064,0.043,0.092]}, {"pos":[0.015,0.055,0.055],"raio":[0.055,0.058,0.08]}, {"pos":[0.002,0.052,-0.02],"raio":[0.048,0.052,0.055]} e tubo [[0.003,0.07,-0.005,0.056],[0,0.13,0,0.058]]. Bota de cano alto: leve o tubo até [-0.008,0.3,0,0.08] e use calça com "comprimento":0.8, que some dentro dela.
6. Acessórios. Cinto: "cinta" com "fechada":true e 12 pontos numa elipse de centro [0, 0.575A, 0.02A], raio x 0.09A e raio z 0.06A, mais 0.03 de folga por cima de roupa (0.015 sobre a pele). Coisa na mão: "mao_d" e "eixo_d" na pose, e o objeto nesse ponto e direção. Lança: "segurando", com o eixo cruzando o antebraço. Varinha, pincel: "dedos_d":"varinha", "mao_d":[-0.145A,0.71A,0.22A], "eixo_d":[0.08,0.62,0.78].
