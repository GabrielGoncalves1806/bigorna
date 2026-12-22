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
- "pelo" = pelagem de verdade por cima da peça (bicho, gola, tapete, cabelo): {"de":[x,y,z]} = de onde o pelo nasce e corre pra longe (focinho, redemoinho), em coordenadas da peça; sem ele, "sentido":[x,y,z]. "comprimento" em m: 0.02 ou [perto,longe] ([0.007,0.034] num cervo). "arrepio" 0-1 (0.3), "densidade" 0-3 (1), "evitar":[[x,y,z,raio],...] = sem pelo (olho, nariz). Até 30 mil triângulos por peça; pelo rente e barato: só "textura":"pelo" no material.

### tufos | pelo grosso esculpido: estatueta, juba, desenho
- "tufos" = pelo GROSSO, de forma, em mechas gordas que se sobrepõem (estatueta, juba, bicho de desenho; fio fino e realista é "pelo"): {"de":[x,y,z]} = de onde corre, ou "sentido":[x,y,z], ou "caminho":[[x,y,z],...] = segue a linha (rabo). "comprimento" em m: 0.05 ou [perto,longe]; "largura" em m (padrão 0.44 do comprimento); "levantar" 0-1 = quanto a ponta sai (0.4; juba 0.6), "curva" 0-1 (0.3), "densidade" (1), "evitar" como no "pelo", "riscos" 0-1 = pincelada (0.7; 0 = lisa). Nasce na cor da "pintura". Até 1500 por peça, ~80 triângulos cada. Uma peça por região, cada uma com o seu sentido e tamanho: rosto, juba, tronco, coxa, rabo.

### pintura | manchas de cor macias na pele ou no couro
- "pintura" = manchas de cor macias em "massa" e malha densa; o pelo nasce na cor dela: [{"pos":[x,y,z],"raio":0.05 ou [rx,ry,rz],"cor":"#c4705a","forca":0-1,"borda":0-1 (1 = bem difusa)},...], em coordenadas da peça. Rosto: lábio, bochecha, nariz, barba; bicho: garganta, testa, contorno do olho. Veja "busto_humano".

## Regras

- Bicho e personagem que não é gente: corpo, cabeça e membros em 1 ou poucas "massa" ("tubos" nos membros e pescoço); roupa e acessórios por cima, em peças separadas. Não monte o corpo com caixas e esferas soltas.
