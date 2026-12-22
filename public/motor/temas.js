/* Gerado de guia/*.md por scripts/guia.mjs (npm run guia). Não edite aqui. */
(function(r,f){if(typeof module==='object'&&module.exports)module.exports=f();else r.BigornaTemas=f()})(typeof self!=='undefined'?self:this,function(){return {
 "base": {
  "Peças": "KIT (único vocabulário permitido; cada parte é um objeto; os números entre [ ] são o campo \"tamanho\"; \"pontos\" são locais à peça):\n- tipo \"caixa\": [largura_x, altura_y, profundidade_z]; \"chanfro\" = quina em m (padrão 0.008); \"borda\":\"chanfro\" (padrão, reta, barata) ou \"redonda\" (uns 240 triângulos: só em peça grande)\n- \"cilindro\": [raio, altura], eixo no Y local (deite com \"rot\"); \"lados\" 8 a 24\n- \"cone\": [raio_base, altura]\n- \"esfera\": [raio]\n- \"toro\": [raio_maior, espessura]\n- \"curva\": tubo suave com tampas por \"pontos\":[[x,y,z],...]. tamanho[0]=raio, ou \"raios\":[r1,r2,...] = raio em cada ponto (cipó, caule, cabo).\n- \"contorno\": polígono livre extrudado: \"contorno\":[[x,y],...] (3 ou mais pontos no XY local, sem se cruzar); tamanho[2]=profundidade. Silhueta irregular, folha larga, placa. \"arredondar\" (m) arredonda as quinas: um número, ou lista com um raio por ponto (0 = viva). Cartão ou crachá: 4 pontos + \"arredondar\". Logo ou emblema (âncora, escudo, seta): UM contorno com a silhueta inteira, não várias caixas giradas; por cima da face, fino (ex. 0.4 mm). Veja o exemplo \"cracha\".\n- \"grupo\": \"partes\":[...] (até 6 níveis) + \"pos\",\"rot\",\"escala\" (número ou [x,y,z]; toda peça aceita). Filhos em coordenadas LOCAIS; a origem do grupo é o pivô de giro e escala. Filho sem material herda o do grupo. \"repetir\" vale em grupo (4 pernas iguais).\n- \"aneis\": forma LIVRE em camadas, de baixo pra cima: \"aneis\":[{\"y\":0,\"raio\":0.5},...], \"lados\" 3 a 96 (padrão 8). \"raio\" e \"y\" aceitam LISTA, que se repete em volta: com \"lados\":14, \"raio\":[0.6,0.5] e \"y\":[-0.05,0.05] dão 7 pontas caídas. \"raio\":0 fecha em bico. Por anel: \"giro\" (graus; meio passo faz losangos) e \"centro\":[x,z] (entorta). Borda com espessura: comece por um anel menor por dentro. Copa, tronco, cristal, cogumelo, vaso, torre, chapéu. Sem \"tamanho\".\n- \"malha\": forma LIVRE ponto a ponto: \"pontos\":[[x,y,z],...]. Sem \"faces\", embrulha numa casca convexa (pedra, gema: 8 a 20 pontos). Com \"faces\":[[0,1,2],[2,3,4,5],...] (índices a partir de 0) faz qualquer forma, até com reentrância; feche todos os lados.",
  "Operadores": "OPERADORES (em qualquer peça ou grupo):\n- \"distribuir\" = muitas cópias de UMA peça (dente, espinho, escama, rebite, balaústre, pedra, folha). Escolha onde:\n  {\"em\":\"curva\",\"pontos\":[[x,y,z],...] (somados ao pos),\"n\":12,\"orientar\":\"frente\"|\"tangente\" (o +Z ou o +Y da peça segue a curva; sem isso ficam todas iguais),\"fechada\":true}\n  {\"em\":\"superficie\",\"alvo\":\"corpo\" (outra peça do MESMO grupo; o \"pos\" é ignorado),\"n\":40,\"lado\":\"cima\"|\"baixo\"|\"frente\"|\"tras\"|\"esquerda\"|\"direita\",\"afastamento\":-0.01 (negativo enterra)}: o +Y da cópia aponta pra fora; \"orientar\":\"manter\" não gira. Sem alvo: \"forma\":\"esfera\"|\"caixa\"|\"cilindro\"|\"plano\" + \"tamanho\"\n  {\"em\":\"grade\",\"grade\":[4,1,3],\"passo\":[0.2,0,0.2]} (centrada no pos)\n  Em todos: \"escala\":[1,0.5] (da primeira à última), \"variacao\" 0-1, \"rotacao_var\" em graus, \"semente\". Máximo 240 cópias. Poucas em linha reta: \"repetir\".\n- \"deformar\" = {\"eixo\":\"y\",\"afunilar\":0.6 ou [a,b],\"entortar\":[0.1,0] (metros que o topo desvia, em curva),\"torcer\":35 (graus),\"ruido\":0.01 (metros),\"semente\":2}, da base ao topo no eixo. Em peça de poucos vértices (caixa) o ruído só desalinha as quinas.\n- \"voxelizar\" = {\"tamanho\":0.05} vira cubinhos, ~12 triângulos por cubinho exposto: use 6 a 12 na maior medida.\n- \"cortar\" = FURO E RECORTE DE VERDADE: \"cortar\":[{\"tipo\":\"cilindro\",\"tamanho\":[0.05,0.4],\"rot\":[90,0,0]},...]. Cada item é uma peça do kit (aceita rot, repetir, distribuir, espelhar, grupo) com \"pos\" a partir do CENTRO da peça cortada, e no giro dela. Pra atravessar, passe 1 cm ou mais dos dois lados: nunca termine rente à face. \"material\" no cortador pinta a parede do furo. Janela, porta, cano, encaixe, boca, casa oca (corte uma caixa menor por dentro). Não simule buraco com peça preta. Veja o exemplo \"lampiao\".\n- \"intersectar\":[...] = sobra só o que está dentro dessas peças (dado = caixa com \"intersectar\" uma esfera; fatia, cúpula, lente).\n- \"unir\":true num GRUPO = funde numa casca só, sem face escondida; cada parte mantém o material, mas deixa de animar e de ser selecionada sozinha. Corpo rígido e impressão 3D. Cortes e uniões vêm antes de \"deformar\" e \"voxelizar\". \"decalque\" e \"folha\" são planos: não entram em corte nem união.",
  "Acabamento": "ACABAMENTO (na peça, no grupo ou na raiz):\n- \"facetado\" = true (ou 0 a 1 = quanto os vértices saem do lugar; padrão 0.5): triângulos chapados (pedra, low poly). false tira uma peça da regra; \"aneis\" e \"malha\" já nascem assim.\n- \"variar_cor\" = true (ou 0 a 1; padrão 0.35): cada triângulo num tom, mais escuro embaixo. Só com facetado: em peça lisa vira retalho.\n- \"manchas\" = true (ou 0 a 1, padrão 0.3) ou {\"forca\":0.4,\"tamanho\":0.05 (m)}: tom que varia SUAVE (sujeira, desbotado, areia, terra, madeira velha). É a escolha pra peça lisa.\n- \"semente\" (número, em tudo que é irregular): mude entre peças parecidas; a mesma semente repete o resultado.\n- LOW POLY: VOCÊ desenha as facetas. Veja quantos lados, onde a silhueta dobra e onde tem ponta, e ponha um anel em cada dobra; varie os números das listas e use \"variar_cor\". Não empilhe \"cone\" liso. Ex. de camada de pinheiro: {\"nome\":\"camada\",\"tipo\":\"aneis\",\"lados\":14,\"aneis\":[{\"y\":0.1,\"raio\":0.4},{\"y\":[-0.06,0.06],\"raio\":[0.66,0.55]},{\"y\":[0,0.11],\"raio\":[0.65,0.54]},{\"y\":[0.3,0.36],\"raio\":[0.4,0.36],\"giro\":13},{\"y\":0.62,\"raio\":0.1}],\"material\":\"folha_verde\",\"variar_cor\":0.4}",
  "Material": "MATERIAL (campo \"material\" da peça): nome da paleta, \"#HEX\", nome criado em \"materiais\" na raiz, ou objeto {\"base\":\"madeira\",\"cor\":\"#654321\",\"rugosidade\":0.9}. O que se repete vai em \"materiais\":{\"nome_material\":{...}}, e \"base\" herda de outro. Propriedades: \"nome\" (exibido), \"cor\" (#RGB, #RRGGBB ou #RRGGBBAA), \"rugosidade\" 0-1, \"metalico\" 0-1, \"opacidade\" 0-1 (1 = sólido), \"transparente\", \"emissivo\" (#HEX de luz própria) + \"intensidade_emissiva\" 0-3, \"lado_duplo\" (só superfície fina, como folha; nunca pra esconder erro). Metal: \"metalico\" 0.7 a 1 e \"rugosidade\" 0.25 a 0.5 (polido é baixa, fosco é alta). Na paleta, led, tela e lava já acendem.\n- \"textura\" no material: \"veio\" (madeira), \"tijolo\", \"ladrilho\" (piso/azulejo), \"tecido\" (trama), \"escovado\" (metal), \"ruido\" (irregular suave), \"pixel\" (quadradinhos de tom), \"pelo\" (fios), \"desgaste\" (partes gastas) ou um PNG (link pelo servidor MCP, ou \"data:image/png;base64,...\"; sem \"cor\", sai nas cores dela). Segue a forma sozinha, com relevo e brilho. \"escala_textura\" = m que uma repetição cobre (veio 0.4, tijolo 0.5, ladrilho 0.6, tecido 0.12, escovado 0.3, ruido 0.35, desgaste 0.4; em \"pixel\", UM quadradinho, 0.02), \"forca_textura\" 0-1 (padrão 0.6), \"giro_textura\":90 (vira os riscos; o veio já corre no comprimento), \"relevo\" 0-1 (padrão 0.5; 0 desliga; em \"pixel\" e PNG, 0). Ou junto: \"textura\":{\"tipo\":\"pixel\",\"escala\":0.04,\"forca\":0.5,\"semente\":5}. \"manchas\" soma com textura; \"variar_cor\" não.\n- Realista (escaneado): \"textura\":{\"tipo\":\"/texturas/nogueira_cor.jpg\",\"normal\":\"/texturas/nogueira_normal.jpg\",\"aspereza\":\"/texturas/nogueira_arm.jpg\",\"escala\":0.8,\"veio\":true} (madeira) ou \"la_cor\", \"la_normal\", \"la_arm\" com \"escala\":0.27 (estofado); \"cor\" tinge. Aceita links próprios de JPG.\n- \"arranhoes\" no material, sozinho ou sobre textura: 0 a 1 (0.2 = pouco uso, 0.5 = usado, 1 = surrado) ou {\"quantidade\":0.5,\"cor\":\"#b8bcc2\",\"metalico\":0.9,\"semente\":3}. Sem \"cor\", o risco é um tom mais claro da peça; com \"cor\" e \"metalico\", mostra o metal embaixo da tinta. O desenho cobre 0.5 m: em peça pequena (fecho, alça) baixe \"escala_textura\" pra 0.15. Não vale em transparente.",
  "Campos": "CAMPOS de toda peça: \"nome\" (snake_case), \"tipo\", \"tamanho\", \"pos\" [x,y,z] = CENTRO da peça, \"rot\" [rx,ry,rz] em graus, \"material\", \"repetir\" {\"n\":4,\"passo\":[x,y,z]}, \"espelhar\" \"x\"|\"y\"|\"z\" (cria também a cópia do outro lado da origem do pai; vale pra grupo; não descreva os dois lados à mão).\n\"travado\":true numa peça = o usuário travou: não altere nem remova.\n\"animacoes\" no nível raiz, só se pedirem movimento: {\"ligada\":[{\"alvo\":\"grupo/peca\",\"faz\":\"girar\",\"eixo\":\"y\",\"voltas\":1,\"tempo\":2}]}. \"faz\": \"girar\" (voltas em cada \"tempo\" s; negativo inverte), \"balancar\" (\"graus\"), \"deslizar\" (\"ate\":[dx,dy,dz] a partir da posição), \"pulsar\" (\"escala\":1.1). Eixo é o LOCAL da peça (cilindro e engrenagem giram em \"y\"); o pivô é a origem da peça ou do grupo. Vai e volta por padrão; \"modo\":\"ida\" só vai (abrir porta). \"atraso\" em s. \"alternar\":true inverte uma sim, uma não, as cópias de \"repetir\".",
  "Regras": "REGRAS:\n- Unidades em metros. Y pra cima, chão em y=0, centro do objeto em x=0 e z=0, frente virada pra +Z.\n- Na folha FRENTE (câmera em +Z) o +X fica à direita. Na folha LADO (câmera em +X) a frente fica à ESQUERDA. Na folha TOPO a frente fica EMBAIXO. As referências podem ter o lado espelhado: confirme pelos detalhes.\n- Orçamento: até uns 8000 triângulos (modelo principal mais rico: \"orcamento_triangulos\":14000 na raiz; bicho realista: 60000, veja \"cabeca_cervo\"; pessoa: 90000) e 80 partes folha escritas, sem contar grupos e cópias.\n- SOMBRA nos cantos vem pronta (encosto, furo, chão): não imite com peça escura. \"sombra\" 0-1 na raiz (padrão 0.8; 0 desliga: objeto que voa ou gira solto).\n- Fidelidade: proporções, posição e tamanho de cada parte, número de itens repetidos e cores batem com a referência. Não invente partes que ela não mostra.\n- Detalhe que o kit já faz (rejunte, veio, risco, rachadura, fita, repetição) não se monta peça por peça.\n- Objeto complexo: grupos nomeados por função (\"estrutura\", \"copa\"). O que se move ou se repete junto fica no mesmo grupo, com a origem no ponto de articulação."
 },
 "temas": [
  {
   "id": "pessoa",
   "nome": "Pessoa",
   "para": "gente, personagem humano, NPC",
   "usa": [
    "massa",
    "pelo",
    "pintura",
    "cinta"
   ],
   "pecas": [
    {
     "nome": "humano",
     "resumo": "corpo de gente pronto, com pose, mãos e rosto realista ou anime",
     "texto": "- \"humano\": corpo pronto, com mão, pé e rosto. Pé em y=0, olha pra +Z; \"_e\" = esquerda DELE (+X), \"_d\" = direita. \"altura\" m, \"idade\" 10-80, \"sexo\":\"masculino\"|\"feminino\", \"etnia\":\"branca\"|\"negra\"|\"asiatica\", \"musculo\" e \"peso\" 0-1 (0.5), \"cabeca\" = tamanho dela (1; anime 1.15), \"olhos\" e \"sobrancelha\" = cor, \"material\" = pele. \"rosto\":\"anime\", com \"expressao\":\"bravo\" ou {\"bravo\":0.5,...} ({{expressoes}}); \"sem\" deixa só o pescoço. No anime, o resumo traz \"encaixe_cabeca\" (pos, rot, escala): use num grupo pra chapéu, com as medidas do \"cabelo\". \"formas\":{\"nariz_largura\":-0.5,...} de -1 a 1: {{formas}}. No anime, em vez das do rosto: {{formas_anime}} (\"cilio\":-1 = traço simples, de homem; \"iris\":-1 = pontinho); e \"olhar\":[lado,cima,junta] de -1 a 1. \"busto\":true = só do peito pra cima. \"pose\":\"parado\"|\"a\"|\"t\"|\"andando\"|\"sentado\"|\"guarda\", ou {\"base\":\"parado\",\"mao_e\":[x,y,z],\"pe_d\":[x,y,z],\"cotovelo_e\" e \"joelho_d\":[x,y,z] = pra que lado apontam,\"tronco\" e \"cabeca\":[inclina,gira,tomba] em graus,\"quadril\":[x,y,z] = desloca,\"abertura\":m entre os pés}. Mão, também dentro de \"pose\": \"dedos_e\":\"aberta\"|\"relaxada\"|\"segurando\"|\"varinha\"|\"punho\"|\"apontando\"; \"eixo_e\":[x,y,z] = direção do objeto, saindo do lado do polegar; \"palma_e\" = pra onde ela olha. O centro da pegada para no ponto de \"mao_e\": ponha o objeto ali. Vem com roupa de baixo (\"roupa_base\" = material). ~32 mil triângulos; não aceita cortar nem unir. O resumo devolve \"humanos\": onde ficou cada parte (topo, mao_d, medidas da cintura...). Encaixe acessório por esses números, nunca no chute."
    },
    {
     "nome": "roupas",
     "resumo": "camisa, calça, saia e túnica que nascem do corpo do \"humano\"",
     "texto": "- \"roupas\" do \"humano\": já na medida e na pose: [{\"cobre\":\"tronco\"|\"pernas\"|\"saia\", \"material\":..., \"comprimento\":0-1 (pernas e saia: da cintura ao tornozelo; tronco: 0 para na cintura, 1 desce 17 cm), \"folga\" m (tronco 0.01, pernas 0.02), \"dobras\" 0-1 (0.5), \"borda\":\"rasgada\"}]. Só no tronco: \"manga\" 0 (regata) a 1 (pulso), \"decote\":\"redondo\"|\"v\"|\"alto\", \"decote_fundo\" m. Só nas pernas: \"bufante\" 0-1 enche antes da barra. Na saia: \"abre\" 0-0.5. Tronco e saia passam por fora da calça (\"por_dentro\":true inverte). \"detalhe\" 0-2 (2; use 1 pra pesar 4x menos). Túnica = tronco + saia curta e cinto na emenda."
    },
    {
     "nome": "cabelo",
     "resumo": "mechas esculpidas na cabeça do \"humano\": espetado, liso, rabo, curto",
     "texto": "- \"cabelo\" do \"humano\": {\"material\":...,\"mechas\":[...]}. Um casco fecha a cabeça e tudo segue a pose, nos dois rostos (\"volume\" 0-1, 0.4; \"casco\":false tira; \"costeleta\" 0-1, 0.4). Medidas da cabeça: queixo [0,0,0], topo y 0.246, lados x ±0.1, testa z 0.11, nuca z -0.12, ombro y -0.1. Mecha: {\"nasce\":\"topo\"|\"coroa\"|\"frente\"|\"tempora\"|\"lado\"|\"tras\"|\"nuca\" (+ _e ou _d) ou [giro, altura] em graus ([0,0] = frente, [90,0] = esquerda dele, [0,90] = topo), \"ponta\":[x,y,z], \"grossura\" m (0.05; espeto 0.12), \"passa\":[[x,y,z],...] se cai comprida, \"curva\" -1 a 1 (0.12), \"chata\" e \"afina\" 0-1 (0.45 e 0.5), \"espelhar\":true, \"material\"}. Leque: \"ate\":{\"nasce\",\"ponta\",\"passa\"} da última, \"n\":7, \"varia\" 0-1. Coque: \"bolas\":[{\"pos\",\"raio\"}]."
    }
   ],
   "operadores": [],
   "regras": "- Gente: o corpo é um \"humano\", nunca \"massa\", caixas ou esferas soltas. Sapato e acessório vão por cima, em peças separadas.",
   "receita": "Com renderizar_vistas, olhe o render a cada etapa (a cabeça com \"foco\" no cabelo). Sem ele, monte tudo nesta ordem. A = o valor que você pôs em \"altura\". As medidas em A valem pra adulto em pé (\"parado\"); em outra pose, use as do resumo (\"humanos\").\n1. Referência: pose e lista de roupas e acessórios, de dentro pra fora.\n2. Corpo: um \"humano\", já na pose. Na raiz, \"orcamento_triangulos\":90000. Com anime e \"cabeca\":1.15 o total passa 8% de \"altura\": divida a altura pedida por 1.08.\n3. Rosto: realista, ou \"anime\" com \"cabeca\":1.15 e \"expressao\". O anime é SÓ A FRENTE da cabeça: sem \"cabelo\", capuz ou capacete ela fica aberta atrás.\n4. Cabelo: \"cabelo\" do \"humano\". Olhe a silhueta da referência e conte as pontas: uma mecha grossa por ponta, primeiro as de trás e de cima, depois lados, por último a franja. 12 a 25 mechas bastam. Rosto conhecido se faz nas \"formas\": compare olho, queixo e sobrancelha com a referência. Exemplos: \"goku\" e \"goku_busto\" (espetos e rosto), \"sasuke\" (espetos pra trás e franja comprida), \"cabelo_longo\", \"cabelo_rabo\", \"cabelo_curto\".\n5. Roupa: \"roupas\" com \"detalhe\":1. Camisa e colete juntos: \"folga\" 0.008 e 0.028, a de dentro com \"comprimento\":0. Com saia, afaste a mão solta: \"mao_e\":[0.17A,0.49A,0.05A]. O pé vem descalço. Sapato: \"grupo\" com \"espelhar\":\"x\", pos [0.114A (mulher 0.1A), 0, 0.009A] e uma \"massa\" de \"fusao\" 0.03: bolas {\"pos\":[0.028,0.043,0.145],\"raio\":[0.064,0.043,0.092]}, {\"pos\":[0.015,0.055,0.055],\"raio\":[0.055,0.058,0.08]}, {\"pos\":[0.002,0.052,-0.02],\"raio\":[0.048,0.052,0.055]} e tubo [[0.003,0.07,-0.005,0.056],[0,0.13,0,0.058]]. Bota de cano alto: leve o tubo até [-0.008,0.3,0,0.08] e use calça com \"comprimento\":0.8, que some dentro dela.\n6. Acessórios. Cinto: \"cinta\" com \"fechada\":true e 12 pontos numa elipse de centro [0, 0.575A, 0.02A], raio x 0.09A e raio z 0.06A, mais 0.03 de folga por cima de roupa (0.015 sobre a pele). Coisa na mão: \"mao_d\" e \"eixo_d\" na pose, e o objeto nesse ponto e direção. Lança: \"segurando\", com o eixo cruzando o antebraço. Varinha, pincel: \"dedos_d\":\"varinha\", \"mao_d\":[-0.145A,0.71A,0.22A], \"eixo_d\":[0.08,0.62,0.78]."
  },
  {
   "id": "bicho",
   "nome": "Bicho",
   "para": "animal, monstro, criatura, personagem que não é gente",
   "usa": [
    "varredura"
   ],
   "pecas": [
    {
     "nome": "massa",
     "resumo": "malha lisa que funde formas: corpo, cabeça, músculo",
     "texto": "- \"massa\": UMA malha lisa e fechada que funde formas: bicho, pessoa, rosto. \"bolas\":[[x,y,z,raio],...] e \"tubos\":[[[x,y,z,raio],[x,y,z,raio],...],...] (2 pontos = reto; 3 a 16 = curva suave), em coordenadas locais. Forma também pode ser objeto: bola {\"pos\":[x,y,z],\"raio\":[rx,ry,rz],\"rot\":[...]} (achatada: músculo, crânio, focinho) e tubo {\"pontos\":[...]}, os dois com \"fusao\" e \"detalhe\" PRÓPRIOS. \"fusao\" (m, padrão 0.05; 0 = sem derreter); \"detalhe\" da peça 0.25-12 (padrão 1 ≈ 2000 triângulos); \"detalhe\" da forma 1-8 afina a malha SÓ em volta dela (pálpebra, boca, dedo). \"simetria\":\"x\" espelha na mesma malha: escreva um lado só. \"subtrair\":{\"bolas\":[...],\"tubos\":[...]} corta por último, até o que foi somado ali (narina, linha da boca). Até 96 formas. Sem \"tamanho\"."
    }
   ],
   "operadores": [
    {
     "nome": "pelo",
     "resumo": "pelagem em mechas por cima de uma peça",
     "texto": "- \"pelo\" = pelagem de verdade por cima da peça (bicho, gola, tapete): {\"de\":[x,y,z]} = de onde o pelo nasce e corre pra longe (focinho, redemoinho), em coordenadas da peça; sem ele, \"sentido\":[x,y,z]. \"comprimento\" em m: 0.02 ou [perto,longe] ([0.007,0.034] num cervo). \"arrepio\" 0-1 (0.3), \"densidade\" 0-3 (1), \"evitar\":[[x,y,z,raio],...] = sem pelo (olho, nariz). Até 30 mil triângulos por peça; pelo rente e barato: só \"textura\":\"pelo\" no material."
    },
    {
     "nome": "tufos",
     "resumo": "pelo grosso esculpido: juba, estatueta",
     "texto": "- \"tufos\" = pelo GROSSO, de forma, em mechas gordas sobrepostas (estatueta, juba, desenho; fio fino é \"pelo\"): {\"de\":[x,y,z]} = de onde corre, ou \"sentido\":[x,y,z], ou \"caminho\":[[x,y,z],...] = segue a linha (rabo). \"comprimento\" m: 0.05 ou [perto,longe]; \"largura\" m (0.44 do comprimento); \"levantar\" 0-1 = ponta pra fora (0.4; juba 0.6), \"curva\" 0-1, \"densidade\" (1), \"evitar\" como no \"pelo\", \"riscos\" 0-1 = pincelada (0.7; 0 lisa). Leva a cor da \"pintura\". 80 triângulos cada. Uma peça por região: rosto, juba, tronco, rabo."
    },
    {
     "nome": "pintura",
     "resumo": "manchas de cor macias na pele ou no couro",
     "texto": "- \"pintura\" = manchas de cor macias em \"massa\" e malha densa; o pelo nasce na cor dela: [{\"pos\":[x,y,z],\"raio\":0.05 ou [rx,ry,rz],\"cor\":\"#c4705a\",\"forca\":0-1,\"borda\":0-1 (1 = bem difusa)},...], em coordenadas da peça. Rosto: lábio, bochecha, nariz, barba; bicho: garganta, testa, contorno do olho. Veja \"busto_humano\"."
    }
   ],
   "regras": "- Bicho e personagem que não é gente: corpo, cabeça e membros em 1 ou poucas \"massa\" (\"tubos\" nos membros e pescoço); roupa e acessórios por cima, em peças separadas. Não monte o corpo com caixas e esferas soltas.",
   "receita": "Com renderizar_vistas, olhe o render a cada etapa, ao lado da referência e NO MESMO ÂNGULO (a cabeça com \"foco\"). Exemplo pronto, escrito nesta ordem: \"filhote_couraca\".\n1. Referência: com mais de uma vista, meça antes de modelar. O lado dá y e z, o topo dá x e z, a frente confere, e a escala transforma pixel em metro. Anote as 5 coisas que fazem ele ser ele (a borda do casco, a luz no olho...). Frente em +Z.\n2. Corpo: uma \"massa\" com \"simetria\":\"x\" e \"detalhe\":3. Tronco em bola achatada; pescoço e cauda em tubos. Confira de lado e de cima antes de seguir.\n3. Patas: uma \"massa\" por par: bola no ombro, tubo até o pé, bola achatada no pé. Garra: tubo que afina, com raios r, 0.8r e 0.3r. Ruga é tubo em RELEVO, com 1/4 do raio da perna: cavada vira mancha preta, fina demais vira babado.\n4. Cabeça: outra \"massa\", \"detalhe\":4 ou mais: crânio, bochechas, focinho e queixo. Rosto em cunha, pro olho aparecer de frente e de lado. Boca: tubo fino em \"subtrair\", com \"detalhe\":3 nele, subindo na bochecha (sorriso).\n5. Olho: é o que dá vida. Copie este grupo e mude só \"pos\", \"rot\" (o segundo número vira pra fora), \"escala\" (= raio do olho) e as cores. Afunde metade na pele:\n  {\"nome\":\"olho\",\"tipo\":\"grupo\",\"espelhar\":\"x\",\"pos\":[0.041,0.247,0.258],\"rot\":[-4,42,0],\"escala\":0.019,\"partes\":[{\"nome\":\"globo\",\"tipo\":\"massa\",\"detalhe\":1.5,\"fusao\":0.01,\"material\":{\"cor\":\"#160c07\",\"rugosidade\":0.06},\"bolas\":[[0,0,0,1]],\"pintura\":[{\"pos\":[0,0,1],\"raio\":0.82,\"cor\":\"#7d4712\",\"borda\":0.25},{\"pos\":[0,-0.5,0.85],\"raio\":[0.72,0.5,0.72],\"cor\":\"#f0ad3a\",\"borda\":0.8},{\"pos\":[0,0.08,1],\"raio\":0.6,\"cor\":\"#0e0604\",\"borda\":0.22}]},{\"nome\":\"brilho\",\"tipo\":\"esfera\",\"tamanho\":[0.22],\"lados\":12,\"pos\":[-0.22,0.36,0.88],\"escala\":[1,1.2,0.35],\"material\":{\"cor\":\"#ffffff\",\"emissivo\":\"#ffffff\",\"intensidade_emissiva\":0.9}},{\"nome\":\"contorno\",\"tipo\":\"toro\",\"tamanho\":[0.76,0.07],\"lados\":32,\"pos\":[0,0,0.66],\"material\":\"#1a100c\"},{\"nome\":\"palpebra\",\"tipo\":\"toro\",\"tamanho\":[0.86,0.11],\"lados\":32,\"pos\":[0,0,0.56],\"material\":\"#8d6a40\"}]}\n6. Cor: \"pintura\" em degradê (\"borda\":1), não uma peça por cor: barriga clara, pé terroso, máscara em volta do olho. A última cobre as de antes. A luz clareia muito: use um tom mais escuro que o da imagem.\n7. Casco, escama, couraça: uma cúpula escura e as placas por cima, com \"distribuir\" em \"superficie\" e \"alvo\" nela. A placa é fina em Y, que aponta pra fora. Se você roda código, encaixe melhor: Voronoi a partir do centro de cada placa, canto redondo, cada uma uma \"malha\" com \"facetado\":false.\n8. Só no fim o miúdo: pelo, musgo, antena, flor, gota.\n9. Compare de novo, liste TODOS os defeitos e corrija juntos. Conte com 5 rodadas ou mais: a primeira versão nunca é a boa."
  },
  {
   "id": "maquina",
   "nome": "Máquina",
   "para": "máquina, veículo, robô, eletrônico, peça técnica",
   "usa": [
    "moldura",
    "afunilada",
    "vidro",
    "varredura",
    "decalque"
   ],
   "pecas": [
    {
     "nome": "engrenagem",
     "resumo": "roda dentada",
     "texto": "- \"engrenagem\": [raio, espessura], eixo no Y local; \"dentes\" (12), \"dente\" (altura do dente), \"furo\" (raio)."
    },
    {
     "nome": "extrusao",
     "resumo": "retângulo ou círculo puxado de uma face, em qualquer direção",
     "texto": "- \"extrusao\": forma plana puxada. \"plano\":{\"origem\":[x,y,z] (centro da forma, a partir do \"pos\"),\"normal\":[nx,ny,nz] (direção da puxada),\"u\":[ux,uy,uz] (eixo horizontal, perpendicular à normal)}, \"forma\":{\"tipo\":\"retangulo\",\"w\":m,\"h\":m} ou {\"tipo\":\"circulo\",\"r\":m}, \"altura\": m puxados. Pino saindo de uma face."
    },
    {
     "nome": "grade",
     "resumo": "ripas horizontais",
     "texto": "- \"grade\": [largura, altura, profundidade, n_ripas] (ripas horizontais)"
    },
    {
     "nome": "tela",
     "resumo": "monitor aceso",
     "texto": "- \"tela\": [largura, altura, espessura] (emissiva)"
    },
    {
     "nome": "led",
     "resumo": "luzinha redonda",
     "texto": "- \"led\": [raio] (eixo Z, virado pra +Z)"
    }
   ],
   "operadores": [],
   "regras": "",
   "receita": ""
  },
  {
   "id": "construcao",
   "nome": "Construção",
   "para": "casa, torre, ponte, loja, cenário",
   "usa": [
    "grade",
    "decalque",
    "rocha",
    "pano"
   ],
   "pecas": [
    {
     "nome": "moldura",
     "resumo": "quadro com furo, nicho ou gaveta",
     "texto": "- \"moldura\": [largura, altura, profundidade] + \"parede\" (espessura da borda). Furo atravessa em Z; \"fundo\" (espessura) fecha atrás e vira nicho/gaveta aberta pra +Z."
    },
    {
     "nome": "afunilada",
     "resumo": "caixa que afina: funil, telhado, frente inclinada",
     "texto": "- \"afunilada\": [largura_base, altura, profundidade_base] + \"topo\":[largura, profundidade, desloc_x, desloc_z] (deslocar inclina). Com \"parede\" (espessura) vira funil OCO, aberto em cima e embaixo. Funil, pirâmide cortada, frente inclinada: não empilhe caixas."
    },
    {
     "nome": "vidro",
     "resumo": "placa translúcida",
     "texto": "- \"vidro\": [largura, altura, profundidade] (translúcido; aceita \"chanfro\" e \"borda\")"
    },
    {
     "nome": "varredura",
     "resumo": "perfil qualquer seguindo um caminho: trilho, chifre, corrimão",
     "texto": "- \"varredura\": um \"perfil\":[[x,y],...] qualquer (3 a 64 pontos) deslizando por \"pontos\":[[x,y,z],...]. \"escala_perfil\":[1,0.2] ou lista = afina/engrossa pelo caminho ([[larg,alt],...] muda a proporção); \"torcer\" em graus; \"cima\":[x,y,z] = pra onde o +Y do perfil aponta (padrão +Y; mude se o caminho sobe reto); \"fechada\":true emenda; \"segmentos\". Sem \"tamanho\". Garra, chifre, costela chata, corrimão, trilho, moldura."
    }
   ],
   "operadores": [],
   "regras": "",
   "receita": ""
  },
  {
   "id": "natureza",
   "nome": "Natureza",
   "para": "árvore, planta, pedra, cristal, terreno",
   "usa": [
    "rachada"
   ],
   "pecas": [
    {
     "nome": "folhagem",
     "resumo": "copa cônica irregular",
     "texto": "- \"folhagem\": [raio, altura, profundidade] copa cônica irregular de poucos polígonos, com borda ondulada: sobreponha camadas em alturas diferentes."
    },
    {
     "nome": "organico",
     "resumo": "volume arredondado irregular: arbusto, copa",
     "texto": "- \"organico\": [raio_x, raio_y, raio_z] volume liso arredondado, ~500 triângulos, levemente irregular (arbusto, copa, barriga); \"lados\" ajusta a resolução."
    },
    {
     "nome": "tronco",
     "resumo": "árvore com galhos e raízes numa peça só",
     "texto": "- \"tronco\": tubo curvo AFUNILADO com tampas por \"pontos\":[[x,y,z],...] (o 1º é a base). tamanho[0]=raio da base; tamanho[1]=afunilamento (padrão 0.72; menor = mais grosso até o topo). \"base_larga\" 0-1 (pé largo, padrão 0.3), \"irregular\" 0-0.1 (casca, padrão 0.035). Galhos: \"ramos\":{\"n\":5,\"inicio\":0.35,\"fim\":0.92 (faixa onde nascem, 0-1),\"comprimento\":0.5,\"raio\":0.4 (fração do raio local),\"curvatura\":0.25,\"abertura\":0.6 (quanto saem pro lado),\"subramos\":2 (por galho, máx 4)}. \"raizes\":{\"n\":5,\"comprimento\":0.5,\"raio\":0.45}. Uma peça gera tronco, galhos e raízes: prefira isso a dezenas de peças soltas."
    },
    {
     "nome": "folha",
     "resumo": "uma folha",
     "texto": "- \"folha\": [largura, comprimento]; \"curvatura\" (ex 0.3) dobra no comprimento."
    },
    {
     "nome": "folhas",
     "resumo": "tufo de folhas: grama, palmeira",
     "texto": "- \"folhas\": [largura, comprimento, quantidade] tufo saindo do mesmo ponto (grama, agave, samambaia, palmeira); \"inclinacao\" em graus (padrão 55), \"curvatura\" (padrão 0.4)."
    },
    {
     "nome": "rocha",
     "resumo": "pedra facetada",
     "texto": "- \"rocha\": [raio_x, raio_y, raio_z] pedra facetada de base achatada; \"irregular\" 0-1 (padrão 0.5; maior = mais angular); \"borda\":\"redonda\" suaviza (seixo)."
    }
   ],
   "operadores": [],
   "regras": "- Natureza: silhueta torta e assimétrica; varie inclinação, escala, posição e \"semente\". Árvore: 1 \"tronco\" com \"ramos\" e \"raizes\" + 3 a 6 \"folhagem\"/\"organico\" desalinhadas nas pontas dos galhos, não uma pilha de cones iguais. Copa folha por folha: um raminho em \"malha\" (folha = 4 a 8 triângulos) com \"distribuir\" em \"superficie\", alvo = \"tronco\" fino com \"ramos\"; \"folha\" e \"folhas\" são caras pra centenas de cópias. Plantas: \"folhas\" e \"curva\" com \"raios\". Pedras: \"rocha\" de tamanhos diferentes, meio sobrepostas.",
   "receita": ""
  },
  {
   "id": "objeto",
   "nome": "Objeto",
   "para": "arma, móvel, ferramenta, comida, item de jogo",
   "usa": [
    "moldura",
    "afunilada",
    "vidro",
    "varredura"
   ],
   "pecas": [
    {
     "nome": "lamina",
     "resumo": "silhueta que afina até o fio: faca, espada, machado",
     "texto": "- \"lamina\": \"contorno\" no XY que AFINA até o fio. \"espessura_base\" (m, padrão 0.04), \"espessura_fio\" (m, padrão 0.002), \"corte\": lado afiado, \"x\"|\"-x\"|\"y\"|\"-y\" ou [dx,dy] (machado, faca, enxada); sem \"corte\" afia tudo (espada, lança). \"rampa\" (m) = largura do bisel; sem ela vai do fio à base. Fio curvo: 5 ou mais pontos. Sem \"tamanho\"."
    },
    {
     "nome": "almofada",
     "resumo": "bloco estofado: sofá, colchão, travesseiro",
     "texto": "- \"almofada\": [largura, altura, profundidade] com faces estufadas (passa um pouco do \"tamanho\"). \"estufamento\": 0.2 quase caixa, 0.4 padrão, 0.55 sofá, 0.8 travesseiro. Sofá, colchão, assento, encosto e pufe: use esta, não \"caixa\" nem \"massa\"."
    },
    {
     "nome": "cinta",
     "resumo": "fita achatada: cinto, alça, correia",
     "texto": "- \"cinta\": FITA achatada por \"pontos\":[[x,y,z],...] (alça, cinto, cordão de crachá, correia, faixa): [largura, espessura]. Sem \"virada\" a fita abraça (cinto, alça de mochila); \"virada\":[x,y,z] aponta a face larga pra lá (deitada no peito: [0,0,1]). \"fechada\":true fecha o laço."
    },
    {
     "nome": "pano",
     "resumo": "tecido: toalha, capa, cortina",
     "texto": "- \"pano\": tecido por física: cai e dobra sozinho. \"tamanho\":[largura, comprimento]. COBRIR: \"sobre\":\"mesa\" ou [\"mesa\",\"vaso\"] = peças do MESMO grupo; o chão (y=0) também segura. PENDURAR: \"preso\":\"cima\"|\"cantos\"|[[u,v],...] (0-1; v=0 é em cima), com \"rot\":[90,0,0] pra começar em pé. \"franzir\" 0-0.8 (cortina 0.4), \"vento\":[x,y,z] (bandeira: 3 a 8), \"rigidez\" 0-1 (0.12; seda 0.02, lona 0.6), \"redondo\" 0-1 (cantos), \"espessura\" (0.003; 0 pesa metade), \"semente\" = outro caimento, \"detalhe\" 0.4-2 (1 = 45 mil triângulos)."
    },
    {
     "nome": "decalque",
     "resumo": "imagem ou pixel art colada numa face: logo, número",
     "texto": "- \"decalque\": imagem num plano fino virado pra +Z (logo, etiqueta, número, código, rosto pintado), em PIXEL ART: \"paleta\":{\"a\":\"#e8701e\",\"b\":\"#1f3a5f\"} (uma letra por cor) e \"pixels\":[\"aab.\",\"a..b\"] (de cima pra baixo; \".\" = transparente), até 128x128. [largura, altura] em m; um deles 0 = segue a proporção. Imagem de verdade: \"imagem\":\"https://.../logo.png\" (o servidor MCP baixa) ou \"data:image/png;base64,...\" no lugar de paleta e pixels; só PNG (JPG não), reduzida pra 512 px, transparência recorta. \"nitido\":true mantém pixel duro; \"suave\":true borra. Ponha 0.1 a 0.3 mm À FRENTE da face (pos z = face + 0.0002) e gire com \"rot\" pras outras faces. Silhueta grande e lisa: \"contorno\"."
    },
    {
     "nome": "rachada",
     "resumo": "placas com luz nas fendas: lava, magia",
     "texto": "- \"rachada\": silhueta em placas com miolo ACESO nas fendas (lava, magia, gelo, minério). \"contorno\":[[x,y],...] no XY, \"espessura\" (m, em Z), \"placas\" 2-60 (padrão 12), \"fenda\" (m, padrão 0.012), \"miolo\" (material da luz; vira degradê), \"material\" das placas, \"fio\" (m; afina até a borda: lâmina), \"relevo\" 0-1. Sem \"tamanho\"."
    }
   ],
   "operadores": [],
   "regras": "",
   "receita": ""
  }
 ]
}});
