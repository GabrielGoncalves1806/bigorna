---
nome: Pessoa
para: gente, personagem humano, NPC
usa: massa, pelo, pintura, cinta
---

## Peças

### humano | corpo de gente pronto, com pose, mãos e rosto realista ou anime
- "humano": corpo anatômico pronto (mão, pé e rosto inclusive). Pé em y=0, olha pra +Z; "_e" = esquerda DELE (+X), "_d" = direita. "altura" m, "idade" 10-80, "sexo":"masculino"|"feminino", "etnia":"branca"|"negra"|"asiatica", "musculo" e "peso" 0-1 (0.5), "cabeca" = tamanho dela (1; anime 1.15), "olhos" e "sobrancelha" = cor, "material" = pele. "rosto":"anime" troca pelo rosto de anime, com "expressao":"bravo" ou {"bravo":0.5,...} ({{expressoes}}); "sem" deixa só o pescoço. No anime, o resumo traz "encaixe_cabeca" (pos, rot, escala): use num grupo pro cabelo; dentro dele o queixo é a origem, o topo fica em y 0.246, os lados em x ±0.09 e a frente é +Z. "formas":{"nariz_largura":-0.5,...} de -1 a 1: {{formas}}. "pose":"parado"|"a"|"t"|"andando"|"sentado"|"guarda", ou {"base":"parado","mao_e":[x,y,z],"pe_d":[x,y,z],"cotovelo_e" e "joelho_d":[x,y,z] = pra que lado apontam,"tronco" e "cabeca":[inclina,gira,tomba] em graus,"quadril":[x,y,z] = desloca,"abertura":m entre os pés}. Mão, também dentro de "pose": "dedos_e":"aberta"|"relaxada"|"segurando"|"varinha"|"punho"|"apontando"; "eixo_e":[x,y,z] = direção do objeto, saindo do lado do polegar; "palma_e" = pra onde ela olha. O centro da pegada para no ponto de "mao_e": ponha o objeto ali. Vem com roupa de baixo ("roupa_base" = material). ~32 mil triângulos; não aceita cortar nem unir. O resumo devolve "humanos": onde ficou cada parte (topo, olho_e, mao_d, ombro_e, medidas da cintura...). Encaixe cabelo, roupa e acessório por esses números, nunca no chute.

### roupas | camisa, calça, saia e túnica que nascem do corpo do "humano"
- "roupas" do "humano": pano que nasce do corpo, já na medida e na pose: "roupas":[{"cobre":"tronco"|"pernas"|"saia", "material":..., "comprimento":0-1 (pernas e saia: da cintura ao tornozelo; tronco: 0 para na cintura, 1 desce 17 cm), "folga" m (tronco 0.01, pernas 0.02), "dobras" 0-1 (0.5), "borda":"rasgada"}]. Só no tronco: "manga" 0 (regata) a 1 (pulso), "decote":"redondo"|"v"|"alto", "decote_fundo" m. Só nas pernas: "bufante" 0-1 enche antes da barra. Na saia: "abre" 0-0.5. Tronco e saia passam por fora da calça ("por_dentro":true inverte). "detalhe" 0-2 (2; use 1 pra pesar 4x menos). Túnica = tronco + saia curta, com um cinto na emenda.

## Regras

- Gente: o corpo é um "humano", nunca "massa", caixas ou esferas soltas. Cabelo, sapato e acessório vão por cima, em peças separadas.

## Receita

Se você tem renderizar_vistas, olhe o render antes de passar de etapa, e a cabeça de perto com "foco" no grupo do cabelo. Senão, monte tudo de uma vez, nesta ordem. A = o valor que você pôs em "altura". As medidas em A valem pra adulto em pé ("parado"); em outra pose, use as do resumo ("humanos").
1. Referência: pose e lista de roupas e acessórios, de dentro pra fora.
2. Corpo: um "humano", já na pose. Na raiz, "orcamento_triangulos":90000. Com anime e "cabeca":1.15 o total passa 8% de "altura": divida a altura pedida por 1.08.
3. Rosto: realista, ou "anime" com "cabeca":1.15 e "expressao". O anime é SÓ A FRENTE da cabeça: sem cabelo, capuz ou capacete ela fica aberta atrás.
4. Cabelo: um "grupo" na cabeça. Anime: pos, rot e escala do "encaixe_cabeca"; sem resumo, pos [0, 0.876A, 0.03A] e escala = cabeca x (0.6 + 0.35A). Realista: pos [0, 0.869A, 0.03A], escala A/1.75. Dentro, as medidas são sempre estas, nos dois rostos:
  Anime ou comprido: um casco, que fecha a cabeça, {"nome":"casco","tipo":"massa","detalhe":2,"fusao":0.03,"bolas":[{"pos":[0,0.15,-0.005],"raio":[0.106,0.122,0.128]},{"pos":[0,0.075,-0.05],"raio":[0.088,0.08,0.075]}],"subtrair":{"bolas":[{"pos":[0,0.06,0.12],"raio":[0.098,0.135,0.115],"fusao":0.01}]}}
  e as mechas numa "massa" com "detalhe":3, "fusao":0.006 e "simetria":"x". Cada tubo nasce fino no alto, engrossa colado no casco e acaba em ponta, encostado no vizinho. "tubos":[
  franja [[0,0.258,-0.03,0.02],[0.012,0.25,0.06,0.026],[0.018,0.205,0.116,0.022],[0.006,0.145,0.12,0.006]], [[0.02,0.256,-0.03,0.02],[0.047,0.24,0.055,0.026],[0.06,0.185,0.104,0.022],[0.042,0.13,0.114,0.006]], [[0.035,0.25,-0.03,0.02],[0.077,0.215,0.035,0.026],[0.094,0.15,0.072,0.021],[0.083,0.078,0.085,0.006]],
  lado [[0.045,0.245,-0.04,0.02],[0.095,0.185,0,0.028],[0.105,0.08,0.028,0.024],[0.1,-0.02,0.038,0.018],[0.088,-0.11,0.07,0.006]],
  trás [[0,0.256,-0.05,0.02],[0,0.195,-0.116,0.032],[0,0.06,-0.125,0.035],[0,-0.12,-0.13,0.031],[0.01,-0.29,-0.125,0.006]] e mais três iguais abrindo pro lado: no meio do comprimento em [0.053,0.05,-0.115], [0.091,0.04,-0.088] e [0.111,0.04,-0.045]]. Médio: acabe as de trás em y -0.05.
  Curto realista, de fios: {"nome":"curto","tipo":"massa","simetria":"x","detalhe":2,"fusao":0.015,"bolas":[{"pos":[0,0.15,-0.002],"raio":[0.092,0.092,0.11]}],"subtrair":{"bolas":[{"pos":[0,0.055,0.115],"raio":[0.12,0.13,0.1]},{"pos":[0,0,0],"raio":[0.15,0.09,0.2]},{"pos":[0.1,0.07,0],"raio":[0.03,0.05,0.035]}]},"pelo":{"de":[0,0.245,-0.05],"comprimento":0.022,"densidade":2,"arrepio":0.25}} (bagunçado: comprimento [0.045,0.02], arrepio 0.55). No anime não: a nuca abriria.
5. Roupa: "roupas" com "detalhe":1. Camisa e colete juntos: "folga" 0.008 e 0.028, a de dentro com "comprimento":0. Com saia, afaste a mão solta: "mao_e":[0.17A,0.49A,0.05A]. O pé vem descalço. Sapato: "grupo" com "espelhar":"x", pos [0.114A (mulher 0.1A), 0, 0.009A] e uma "massa" de "fusao" 0.03: bolas {"pos":[0.028,0.043,0.145],"raio":[0.064,0.043,0.092]}, {"pos":[0.015,0.055,0.055],"raio":[0.055,0.058,0.08]}, {"pos":[0.002,0.052,-0.02],"raio":[0.048,0.052,0.055]} e tubo [[0.003,0.07,-0.005,0.056],[0,0.13,0,0.058]]. Bota de cano alto: leve o tubo até [-0.008,0.3,0,0.08] e use calça com "comprimento":0.8, que some dentro dela.
6. Acessórios. Cinto: "cinta" com "fechada":true e 12 pontos numa elipse de centro [0, 0.575A, 0.02A], raio x 0.09A e raio z 0.06A, mais 0.03 de folga por cima de roupa (0.015 sobre a pele). Coisa na mão: "mao_d" e "eixo_d" na pose, e o objeto nesse ponto e direção. Lança: "segurando", com o eixo cruzando o antebraço. Varinha, pincel: "dedos_d":"varinha", "mao_d":[-0.145A,0.71A,0.22A], "eixo_d":[0.08,0.62,0.78].
