---
nome: Construção
para: casa, torre, ponte, loja, cenário
usa: grade, decalque, rocha, pano
---

## Peças

### moldura | quadro com furo, nicho ou gaveta
- "moldura": [largura, altura, profundidade] + "parede" (espessura da borda). Furo atravessa em Z; "fundo" (espessura) fecha atrás e vira nicho/gaveta aberta pra +Z.

### afunilada | caixa que afina: funil, telhado, frente inclinada
- "afunilada": [largura_base, altura, profundidade_base] + "topo":[largura, profundidade, desloc_x, desloc_z] (deslocar inclina). Com "parede" (espessura) vira funil OCO, aberto em cima e embaixo. Funil, pirâmide cortada, frente inclinada: não empilhe caixas.

### vidro | placa translúcida
- "vidro": [largura, altura, profundidade] (translúcido; aceita "chanfro" e "borda")

### varredura | perfil qualquer seguindo um caminho: trilho, chifre, corrimão
- "varredura": um "perfil":[[x,y],...] qualquer (3 a 64 pontos) deslizando por "pontos":[[x,y,z],...]. "escala_perfil":[1,0.2] ou lista = afina/engrossa pelo caminho ([[larg,alt],...] muda a proporção); "torcer" em graus; "cima":[x,y,z] = pra onde o +Y do perfil aponta (padrão +Y; mude se o caminho sobe reto); "fechada":true emenda; "segmentos". Sem "tamanho". Garra, chifre, costela chata, corrimão, trilho, moldura.
