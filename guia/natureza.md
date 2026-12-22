---
nome: Natureza
para: árvore, planta, pedra, cristal, terreno
usa: rachada
---

## Peças

### folhagem | copa cônica irregular
- "folhagem": [raio, altura, profundidade] copa cônica irregular de poucos polígonos, com borda ondulada: sobreponha camadas em alturas diferentes.

### organico | volume arredondado irregular: arbusto, copa
- "organico": [raio_x, raio_y, raio_z] volume liso arredondado, ~500 triângulos, levemente irregular (arbusto, copa, barriga); "lados" ajusta a resolução.

### tronco | árvore com galhos e raízes numa peça só
- "tronco": tubo curvo AFUNILADO com tampas por "pontos":[[x,y,z],...] (o 1º é a base). tamanho[0]=raio da base; tamanho[1]=afunilamento (padrão 0.72; menor = mais grosso até o topo). "base_larga" 0-1 (pé largo, padrão 0.3), "irregular" 0-0.1 (casca, padrão 0.035). Galhos: "ramos":{"n":5,"inicio":0.35,"fim":0.92 (faixa onde nascem, 0-1),"comprimento":0.5,"raio":0.4 (fração do raio local),"curvatura":0.25,"abertura":0.6 (quanto saem pro lado),"subramos":2 (por galho, máx 4)}. "raizes":{"n":5,"comprimento":0.5,"raio":0.45}. Uma peça gera tronco, galhos e raízes: prefira isso a dezenas de peças soltas.

### folha | uma folha
- "folha": [largura, comprimento]; "curvatura" (ex 0.3) dobra no comprimento.

### folhas | tufo de folhas: grama, palmeira
- "folhas": [largura, comprimento, quantidade] tufo saindo do mesmo ponto (grama, agave, samambaia, palmeira); "inclinacao" em graus (padrão 55), "curvatura" (padrão 0.4).

### rocha | pedra facetada
- "rocha": [raio_x, raio_y, raio_z] pedra facetada de base achatada; "irregular" 0-1 (padrão 0.5; maior = mais angular); "borda":"redonda" suaviza (seixo).

## Regras

- Natureza: silhueta torta e assimétrica; varie inclinação, escala, posição e "semente". Árvore: 1 "tronco" com "ramos" e "raizes" + 3 a 6 "folhagem"/"organico" desalinhadas nas pontas dos galhos, não uma pilha de cones iguais. Copa folha por folha: um raminho em "malha" (folha = 4 a 8 triângulos) com "distribuir" em "superficie", alvo = "tronco" fino com "ramos"; "folha" e "folhas" são caras pra centenas de cópias. Plantas: "folhas" e "curva" com "raios". Pedras: "rocha" de tamanhos diferentes, meio sobrepostas.
