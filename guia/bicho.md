---
nome: Bicho
para: animal, monstro, criatura, personagem que não é gente
usa: varredura
---

## Peças

### massa | malha lisa que funde formas: corpo, cabeça, músculo
- "massa": UMA malha lisa e fechada que funde formas: bicho, pessoa, rosto. "bolas":[[x,y,z,raio],...] e "tubos":[[[x,y,z,raio],[x,y,z,raio],...],...] (2 pontos = reto; 3 a 16 = curva suave), em coordenadas locais. Forma também pode ser objeto: bola {"pos":[x,y,z],"raio":[rx,ry,rz],"rot":[...]} (achatada: músculo, crânio, focinho) e tubo {"pontos":[...]}, os dois com "fusao" e "detalhe" PRÓPRIOS. "fusao" (m, padrão 0.05; 0 = sem derreter); "detalhe" da peça 0.25-12 (padrão 1 ≈ 2000 triângulos); "detalhe" da forma 1-8 afina a malha SÓ em volta dela (pálpebra, boca, dedo). "simetria":"x" espelha na mesma malha: escreva um lado só. "subtrair":{"bolas":[...],"tubos":[...]} corta por último, até o que foi somado ali (narina, linha da boca). Até 96 formas. Sem "tamanho".

## Operadores

### pelo | pelagem em mechas por cima de uma peça
- "pelo" = pelagem de verdade por cima da peça (bicho, gola, tapete): {"de":[x,y,z]} = de onde o pelo nasce e corre pra longe (focinho, redemoinho), em coordenadas da peça; sem ele, "sentido":[x,y,z]. "comprimento" em m: 0.02 ou [perto,longe] ([0.007,0.034] num cervo). "arrepio" 0-1 (0.3), "densidade" 0-3 (1), "evitar":[[x,y,z,raio],...] = sem pelo (olho, nariz). Até 30 mil triângulos por peça; pelo rente e barato: só "textura":"pelo" no material.

### tufos | pelo grosso esculpido: juba, estatueta
- "tufos" = pelo GROSSO, de forma, em mechas gordas sobrepostas (estatueta, juba, desenho; fio fino é "pelo"): {"de":[x,y,z]} = de onde corre, ou "sentido":[x,y,z], ou "caminho":[[x,y,z],...] = segue a linha (rabo). "comprimento" m: 0.05 ou [perto,longe]; "largura" m (0.44 do comprimento); "levantar" 0-1 = ponta pra fora (0.4; juba 0.6), "curva" 0-1, "densidade" (1), "evitar" como no "pelo", "riscos" 0-1 = pincelada (0.7; 0 lisa). Leva a cor da "pintura". 80 triângulos cada. Uma peça por região: rosto, juba, tronco, rabo.

### pintura | manchas de cor macias na pele ou no couro
- "pintura" = manchas de cor macias em "massa" e malha densa; o pelo nasce na cor dela: [{"pos":[x,y,z],"raio":0.05 ou [rx,ry,rz],"cor":"#c4705a","forca":0-1,"borda":0-1 (1 = bem difusa)},...], em coordenadas da peça. Rosto: lábio, bochecha, nariz, barba; bicho: garganta, testa, contorno do olho. Veja "busto_humano".

## Regras

- Bicho e personagem que não é gente: corpo, cabeça e membros em 1 ou poucas "massa" ("tubos" nos membros e pescoço); roupa e acessórios por cima, em peças separadas. Não monte o corpo com caixas e esferas soltas.

## Receita

Com renderizar_vistas, olhe o render a cada etapa, ao lado da referência e NO MESMO ÂNGULO (a cabeça com "foco"). Exemplo pronto, escrito nesta ordem: "filhote_couraca".
1. Referência: com mais de uma vista, meça antes de modelar. O lado dá y e z, o topo dá x e z, a frente confere, e a escala transforma pixel em metro. Anote as 5 coisas que fazem ele ser ele (a borda do casco, a luz no olho...). Frente em +Z.
2. Corpo: uma "massa" com "simetria":"x" e "detalhe":3. Tronco em bola achatada; pescoço e cauda em tubos. Confira de lado e de cima antes de seguir.
3. Patas: uma "massa" por par: bola no ombro, tubo até o pé, bola achatada no pé. Garra: tubo que afina, com raios r, 0.8r e 0.3r. Ruga é tubo em RELEVO, com 1/4 do raio da perna: cavada vira mancha preta, fina demais vira babado.
4. Cabeça: outra "massa", "detalhe":4 ou mais: crânio, bochechas, focinho e queixo. Rosto em cunha, pro olho aparecer de frente e de lado. Boca: tubo fino em "subtrair", com "detalhe":3 nele, subindo na bochecha (sorriso).
5. Olho: é o que dá vida. Copie este grupo e mude só "pos", "rot" (o segundo número vira pra fora), "escala" (= raio do olho) e as cores. Afunde metade na pele:
  {"nome":"olho","tipo":"grupo","espelhar":"x","pos":[0.041,0.247,0.258],"rot":[-4,42,0],"escala":0.019,"partes":[{"nome":"globo","tipo":"massa","detalhe":1.5,"fusao":0.01,"material":{"cor":"#160c07","rugosidade":0.06},"bolas":[[0,0,0,1]],"pintura":[{"pos":[0,0,1],"raio":0.82,"cor":"#7d4712","borda":0.25},{"pos":[0,-0.5,0.85],"raio":[0.72,0.5,0.72],"cor":"#f0ad3a","borda":0.8},{"pos":[0,0.08,1],"raio":0.6,"cor":"#0e0604","borda":0.22}]},{"nome":"brilho","tipo":"esfera","tamanho":[0.22],"lados":12,"pos":[-0.22,0.36,0.88],"escala":[1,1.2,0.35],"material":{"cor":"#ffffff","emissivo":"#ffffff","intensidade_emissiva":0.9}},{"nome":"contorno","tipo":"toro","tamanho":[0.76,0.07],"lados":32,"pos":[0,0,0.66],"material":"#1a100c"},{"nome":"palpebra","tipo":"toro","tamanho":[0.86,0.11],"lados":32,"pos":[0,0,0.56],"material":"#8d6a40"}]}
6. Cor: "pintura" em degradê ("borda":1), não uma peça por cor: barriga clara, pé terroso, máscara em volta do olho. A última cobre as de antes. A luz clareia muito: use um tom mais escuro que o da imagem.
7. Casco, escama, couraça: uma cúpula escura e as placas por cima, com "distribuir" em "superficie" e "alvo" nela. A placa é fina em Y, que aponta pra fora. Se você roda código, encaixe melhor: Voronoi a partir do centro de cada placa, canto redondo, cada uma uma "malha" com "facetado":false.
8. Só no fim o miúdo: pelo, musgo, antena, flor, gota.
9. Compare de novo, liste TODOS os defeitos e corrija juntos. Conte com 5 rodadas ou mais: a primeira versão nunca é a boa.
