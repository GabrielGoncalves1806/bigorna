---
nome: Objeto
para: arma, móvel, ferramenta, comida, item de jogo
usa: moldura, afunilada, vidro, varredura
---

## Peças

### lamina | silhueta que afina até o fio: faca, espada, machado
- "lamina": "contorno" no XY que AFINA até o fio. "espessura_base" (m, padrão 0.04), "espessura_fio" (m, padrão 0.002), "corte": lado afiado, "x"|"-x"|"y"|"-y" ou [dx,dy] (machado, faca, enxada); sem "corte" afia tudo (espada, lança). "rampa" (m) = largura do bisel; sem ela vai do fio à base. Fio curvo: 5 ou mais pontos. Sem "tamanho".

### almofada | bloco estofado: sofá, colchão, travesseiro
- "almofada": [largura, altura, profundidade] com faces estufadas (passa um pouco do "tamanho"). "estufamento": 0.2 quase caixa, 0.4 padrão, 0.55 sofá, 0.8 travesseiro. Sofá, colchão, assento, encosto e pufe: use esta, não "caixa" nem "massa".

### cinta | fita achatada: cinto, alça, correia
- "cinta": FITA achatada por "pontos":[[x,y,z],...] (alça, cinto, cordão de crachá, correia, faixa): [largura, espessura]. Sem "virada" a fita abraça (cinto, alça de mochila); "virada":[x,y,z] aponta a face larga pra lá (deitada no peito: [0,0,1]). "fechada":true fecha o laço.

### pano | tecido: toalha, capa, cortina
- "pano": tecido por física: cai e dobra sozinho. "tamanho":[largura, comprimento]. COBRIR: "sobre":"mesa" ou ["mesa","vaso"] = peças do MESMO grupo; o chão (y=0) também segura. PENDURAR: "preso":"cima"|"cantos"|[[u,v],...] (0-1; v=0 é em cima), com "rot":[90,0,0] pra começar em pé. "franzir" 0-0.8 (cortina 0.4), "vento":[x,y,z] (bandeira: 3 a 8), "rigidez" 0-1 (0.12; seda 0.02, lona 0.6), "redondo" 0-1 (cantos), "espessura" (0.003; 0 pesa metade), "semente" = outro caimento, "detalhe" 0.4-2 (1 = 45 mil triângulos).

### decalque | imagem ou pixel art colada numa face: logo, número
- "decalque": imagem num plano fino virado pra +Z (logo, etiqueta, número, código, rosto pintado), em PIXEL ART: "paleta":{"a":"#e8701e","b":"#1f3a5f"} (uma letra por cor) e "pixels":["aab.","a..b"] (de cima pra baixo; "." = transparente), até 128x128. [largura, altura] em m; um deles 0 = segue a proporção. Imagem de verdade: "imagem":"https://.../logo.png" (o servidor MCP baixa) ou "data:image/png;base64,..." no lugar de paleta e pixels; só PNG (JPG não), reduzida pra 512 px, transparência recorta. "nitido":true mantém pixel duro; "suave":true borra. Ponha 0.1 a 0.3 mm À FRENTE da face (pos z = face + 0.0002) e gire com "rot" pras outras faces. Silhueta grande e lisa: "contorno".

### rachada | placas com luz nas fendas: lava, magia
- "rachada": silhueta em placas com miolo ACESO nas fendas (lava, magia, gelo, minério). "contorno":[[x,y],...] no XY, "espessura" (m, em Z), "placas" 2-60 (padrão 12), "fenda" (m, padrão 0.012), "miolo" (material da luz; vira degradê), "material" das placas, "fio" (m; afina até a borda: lâmina), "relevo" 0-1. Sem "tamanho".
