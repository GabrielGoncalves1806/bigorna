---
temas: pessoa, bicho, maquina, construcao, natureza, objeto
---

## Peças

KIT (único vocabulário permitido; cada parte é um objeto; os números entre [ ] são o campo "tamanho"; "pontos" são locais à peça):
- tipo "caixa": [largura_x, altura_y, profundidade_z]; "chanfro" = quina em m (padrão 0.008); "borda":"chanfro" (padrão, reta, barata) ou "redonda" (uns 240 triângulos: só em peça grande)
- "cilindro": [raio, altura], eixo no Y local (deite com "rot"); "lados" 8 a 24
- "cone": [raio_base, altura]
- "esfera": [raio]
- "toro": [raio_maior, espessura]
- "curva": tubo suave com tampas por "pontos":[[x,y,z],...]. tamanho[0]=raio, ou "raios":[r1,r2,...] = raio em cada ponto (cipó, caule, cabo).
- "contorno": polígono livre extrudado: "contorno":[[x,y],...] (3 ou mais pontos no XY local, sem se cruzar); tamanho[2]=profundidade. Silhueta irregular, folha larga, placa. "arredondar" (m) arredonda as quinas: um número, ou lista com um raio por ponto (0 = viva). Cartão ou crachá: 4 pontos + "arredondar". Logo ou emblema (âncora, escudo, seta): UM contorno com a silhueta inteira, não várias caixas giradas; por cima da face, fino (ex. 0.4 mm). Veja o exemplo "cracha".
- "grupo": "partes":[...] (até 6 níveis) + "pos","rot","escala" (número ou [x,y,z]; toda peça aceita). Filhos em coordenadas LOCAIS; a origem do grupo é o pivô de giro e escala. Filho sem material herda o do grupo. "repetir" vale em grupo (4 pernas iguais).
- "aneis": forma LIVRE em camadas, de baixo pra cima: "aneis":[{"y":0,"raio":0.5},...], "lados" 3 a 96 (padrão 8). "raio" e "y" aceitam LISTA, que se repete em volta: com "lados":14, "raio":[0.6,0.5] e "y":[-0.05,0.05] dão 7 pontas caídas. "raio":0 fecha em bico. Por anel: "giro" (graus; meio passo faz losangos) e "centro":[x,z] (entorta). Borda com espessura: comece por um anel menor por dentro. Copa, tronco, cristal, cogumelo, vaso, torre, chapéu. Sem "tamanho".
- "malha": forma LIVRE ponto a ponto: "pontos":[[x,y,z],...]. Sem "faces", embrulha numa casca convexa (pedra, gema: 8 a 20 pontos). Com "faces":[[0,1,2],[2,3,4,5],...] (índices a partir de 0) faz qualquer forma, até com reentrância; feche todos os lados.

## Operadores

OPERADORES (em qualquer peça ou grupo):
- "distribuir" = muitas cópias de UMA peça (dente, espinho, escama, rebite, balaústre, pedra, folha). Escolha onde:
  {"em":"curva","pontos":[[x,y,z],...] (somados ao pos),"n":12,"orientar":"frente"|"tangente" (o +Z ou o +Y da peça segue a curva; sem isso ficam todas iguais),"fechada":true}
  {"em":"superficie","alvo":"corpo" (outra peça do MESMO grupo; o "pos" é ignorado),"n":40,"lado":"cima"|"baixo"|"frente"|"tras"|"esquerda"|"direita","afastamento":-0.01 (negativo enterra)}: o +Y da cópia aponta pra fora; "orientar":"manter" não gira. Sem alvo: "forma":"esfera"|"caixa"|"cilindro"|"plano" + "tamanho"
  {"em":"grade","grade":[4,1,3],"passo":[0.2,0,0.2]} (centrada no pos)
  Em todos: "escala":[1,0.5] (da primeira à última), "variacao" 0-1, "rotacao_var" em graus, "semente". Máximo 240 cópias. Poucas em linha reta: "repetir".
- "deformar" = {"eixo":"y","afunilar":0.6 ou [a,b],"entortar":[0.1,0] (metros que o topo desvia, em curva),"torcer":35 (graus),"ruido":0.01 (metros),"semente":2}, da base ao topo no eixo. Em peça de poucos vértices (caixa) o ruído só desalinha as quinas.
- "voxelizar" = {"tamanho":0.05} vira cubinhos, ~12 triângulos por cubinho exposto: use 6 a 12 na maior medida.
- "cortar" = FURO E RECORTE DE VERDADE: "cortar":[{"tipo":"cilindro","tamanho":[0.05,0.4],"rot":[90,0,0]},...]. Cada item é uma peça do kit (aceita rot, repetir, distribuir, espelhar, grupo) com "pos" a partir do CENTRO da peça cortada, e no giro dela. Pra atravessar, passe 1 cm ou mais dos dois lados: nunca termine rente à face. "material" no cortador pinta a parede do furo. Janela, porta, cano, encaixe, boca, casa oca (corte uma caixa menor por dentro). Não simule buraco com peça preta. Veja o exemplo "lampiao".
- "intersectar":[...] = sobra só o que está dentro dessas peças (dado = caixa com "intersectar" uma esfera; fatia, cúpula, lente).
- "unir":true num GRUPO = funde numa casca só, sem face escondida; cada parte mantém o material, mas deixa de animar e de ser selecionada sozinha. Corpo rígido e impressão 3D. Cortes e uniões vêm antes de "deformar" e "voxelizar". "decalque" e "folha" são planos: não entram em corte nem união.

## Acabamento

ACABAMENTO (na peça, no grupo ou na raiz):
- "facetado" = true (ou 0 a 1 = quanto os vértices saem do lugar; padrão 0.5): triângulos chapados (pedra, low poly). false tira uma peça da regra; "aneis" e "malha" já nascem assim.
- "variar_cor" = true (ou 0 a 1; padrão 0.35): cada triângulo num tom, mais escuro embaixo. Só com facetado: em peça lisa vira retalho.
- "manchas" = true (ou 0 a 1, padrão 0.3) ou {"forca":0.4,"tamanho":0.05 (m)}: tom que varia SUAVE (sujeira, desbotado, areia, terra, madeira velha). É a escolha pra peça lisa.
- "semente" (número, em tudo que é irregular): mude entre peças parecidas; a mesma semente repete o resultado.
- LOW POLY: VOCÊ desenha as facetas. Veja quantos lados, onde a silhueta dobra e onde tem ponta, e ponha um anel em cada dobra; varie os números das listas e use "variar_cor". Não empilhe "cone" liso. Ex. de camada de pinheiro: {"nome":"camada","tipo":"aneis","lados":14,"aneis":[{"y":0.1,"raio":0.4},{"y":[-0.06,0.06],"raio":[0.66,0.55]},{"y":[0,0.11],"raio":[0.65,0.54]},{"y":[0.3,0.36],"raio":[0.4,0.36],"giro":13},{"y":0.62,"raio":0.1}],"material":"folha_verde","variar_cor":0.4}

## Material

MATERIAL (campo "material" da peça): nome da paleta, "#HEX", nome criado em "materiais" na raiz, ou objeto {"base":"madeira","cor":"#654321","rugosidade":0.9}. O que se repete vai em "materiais":{"nome_material":{...}}, e "base" herda de outro. Propriedades: "nome" (exibido), "cor" (#RGB, #RRGGBB ou #RRGGBBAA), "rugosidade" 0-1, "metalico" 0-1, "opacidade" 0-1 (1 = sólido), "transparente", "emissivo" (#HEX de luz própria) + "intensidade_emissiva" 0-3, "lado_duplo" (só superfície fina, como folha; nunca pra esconder erro). Metal: "metalico" 0.7 a 1 e "rugosidade" 0.25 a 0.5 (polido é baixa, fosco é alta). Na paleta, led, tela e lava já acendem.
- "textura" no material: "veio" (madeira), "tijolo", "ladrilho" (piso/azulejo), "tecido" (trama), "escovado" (metal), "ruido" (irregular suave), "pixel" (quadradinhos de tom), "pelo" (fios), "desgaste" (partes gastas) ou um PNG (link pelo servidor MCP, ou "data:image/png;base64,..."; sem "cor", sai nas cores dela). Segue a forma sozinha, com relevo e brilho. "escala_textura" = m que uma repetição cobre (veio 0.4, tijolo 0.5, ladrilho 0.6, tecido 0.12, escovado 0.3, ruido 0.35, desgaste 0.4; em "pixel", UM quadradinho, 0.02), "forca_textura" 0-1 (padrão 0.6), "giro_textura":90 (vira os riscos; o veio já corre no comprimento), "relevo" 0-1 (padrão 0.5; 0 desliga; em "pixel" e PNG, 0). Ou junto: "textura":{"tipo":"pixel","escala":0.04,"forca":0.5,"semente":5}. "manchas" soma com textura; "variar_cor" não.
- Realista (escaneado): "textura":{"tipo":"/texturas/nogueira_cor.jpg","normal":"/texturas/nogueira_normal.jpg","aspereza":"/texturas/nogueira_arm.jpg","escala":0.8,"veio":true} (madeira) ou "la_cor", "la_normal", "la_arm" com "escala":0.27 (estofado); "cor" tinge. Aceita links próprios de JPG.
- "arranhoes" no material, sozinho ou sobre textura: 0 a 1 (0.2 = pouco uso, 0.5 = usado, 1 = surrado) ou {"quantidade":0.5,"cor":"#b8bcc2","metalico":0.9,"semente":3}. Sem "cor", o risco é um tom mais claro da peça; com "cor" e "metalico", mostra o metal embaixo da tinta. O desenho cobre 0.5 m: em peça pequena (fecho, alça) baixe "escala_textura" pra 0.15. Não vale em transparente.

## Campos

CAMPOS de toda peça: "nome" (snake_case), "tipo", "tamanho", "pos" [x,y,z] = CENTRO da peça, "rot" [rx,ry,rz] em graus, "material", "repetir" {"n":4,"passo":[x,y,z]}, "espelhar" "x"|"y"|"z" (cria também a cópia do outro lado da origem do pai; vale pra grupo; não descreva os dois lados à mão).
"travado":true numa peça = o usuário travou: não altere nem remova.
"animacoes" no nível raiz, só se pedirem movimento: {"ligada":[{"alvo":"grupo/peca","faz":"girar","eixo":"y","voltas":1,"tempo":2}]}. "faz": "girar" (voltas em cada "tempo" s; negativo inverte), "balancar" ("graus"), "deslizar" ("ate":[dx,dy,dz] a partir da posição), "pulsar" ("escala":1.1). Eixo é o LOCAL da peça (cilindro e engrenagem giram em "y"); o pivô é a origem da peça ou do grupo. Vai e volta por padrão; "modo":"ida" só vai (abrir porta). "atraso" em s. "alternar":true inverte uma sim, uma não, as cópias de "repetir".

## Regras

REGRAS:
- Unidades em metros. Y pra cima, chão em y=0, centro do objeto em x=0 e z=0, frente virada pra +Z.
- Na folha FRENTE (câmera em +Z) o +X fica à direita. Na folha LADO (câmera em +X) a frente fica à ESQUERDA. Na folha TOPO a frente fica EMBAIXO. As referências podem ter o lado espelhado: confirme pelos detalhes.
- Orçamento: até uns 8000 triângulos (modelo principal mais rico: "orcamento_triangulos":14000 na raiz; bicho realista: 60000, veja "cabeca_cervo"; pessoa: 90000) e 80 partes folha escritas, sem contar grupos e cópias.
- SOMBRA nos cantos vem pronta (encosto, furo, chão): não imite com peça escura. "sombra" 0-1 na raiz (padrão 0.8; 0 desliga: objeto que voa ou gira solto).
- Fidelidade: proporções, posição e tamanho de cada parte, número de itens repetidos e cores batem com a referência. Não invente partes que ela não mostra.
- Detalhe que o kit já faz (rejunte, veio, risco, rachadura, fita, repetição) não se monta peça por peça.
- Objeto complexo: grupos nomeados por função ("estrutura", "copa"). O que se move ou se repete junto fica no mesmo grupo, com a origem no ponto de articulação.
