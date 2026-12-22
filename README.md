# Bigorna

Modelagem 3D por blocos, feita pra IA. Em vez de escrever Python pro Blender às cegas, a IA devolve uma **spec JSON** com peças de um kit fechado, **vê o resultado** em 4 vistas, corrige só o que ficou ruim e exporta em GLB, FBX ou STL.

Dá pra usar de dois jeitos, com o mesmo motor: pela **interface web** ou como **servidor MCP**. O que ficar bom vai pra **galeria**, na home do site.

![Interface da Bigorna com um pulverizador industrial](docs/interface.png)

| | | |
|---|---|---|
| ![Pinheiro low poly](docs/pinheiro_lowpoly.jpg) | ![Machado](docs/machado.jpg) | ![Pulverizador](docs/pulverizador_v3.jpg) |
| ![Bancada espacial](docs/bancada_espacial.jpg) | ![Espada de lava](docs/espada_lava.jpg) | ![Cristais](docs/cristais.jpg) |
| ![Sofá](docs/sofa.jpg) | ![Capivara guerreira](docs/capivara.jpg) | ![Faca](docs/faca.jpg) |

As specs dessas imagens estão em [`exemplos/`](exemplos).

## Rodar local

```bash
npm install
npm start        # http://localhost:5180 (o editor fica em /editor)
```

Só o editor também abre sem instalar nada: dois cliques em `public/index.html`. Precisa de internet, porque o three.js vem de CDN.

## Servidor MCP

Fica em `/api/mcp` (Streamable HTTP). A spec vai e volta em cada chamada; só `publicar_modelo` guarda alguma coisa.

| Ferramenta | O que faz |
|---|---|
| `guia` | Peças, materiais, regras e receita pra escrever uma spec. `tema` escolhe o assunto: `pessoa`, `bicho`, `maquina`, `construcao`, `natureza`, `objeto` ou `tudo` (vale uma lista). Sem tema, vem a base e a lista |
| `validar_spec` | Tipo ou material desconhecido, peça flutuando, enterrada ou escondida, escala absurda |
| `criar_modelo` | Resumo, problemas e GLB em base64 (`incluir_glb: false` pula o arquivo) |
| `aplicar_patch` | Aplica só o que muda e devolve a spec corrigida |
| `renderizar_vistas` | Imagem com FRENTE, LADO, TOPO e 3/4, ou uma vista só de qualquer ângulo (`camera`) |
| `comparar` | Acha de que ângulo a foto de referência foi tirada, põe foto e modelo lado a lado e mede onde a silhueta não bate, peça por peça |
| `listar_exemplos`, `pegar_exemplo` | Specs prontas de referência |
| `publicar_modelo` | Guarda a spec no banco e põe na galeria, com capa gerada sozinha |
| `listar_publicados`, `pegar_publicado` | Modelos da galeria, pra continuar a partir de um deles |

Toda chamada precisa de `Authorization: Bearer <token>`. O token é a variável `BIGORNA_MCP_TOKEN`; sem ela configurada, ninguém entra.

```bash
cp .env.example .env.local
openssl rand -hex 32      # gera um token: cola ele no .env.local
npm start
```

### Testar com o MCP Inspector

```bash
npx @modelcontextprotocol/inspector
```

Transporte **Streamable HTTP**, URL `http://localhost:5180/api/mcp` e o cabeçalho `Authorization` com `Bearer <token>`.

### Conectar no Claude Code

```bash
claude mcp add --transport http bigorna <url>/api/mcp --header "Authorization: Bearer <token>"
```

### Salvar o GLB direto em disco

Base64 ocupa a conversa da IA. Pra só gravar o arquivo, `/api/glb` recebe a spec e devolve o binário:

```bash
curl -f <url>/api/glb -H "Authorization: Bearer <token>" --data-binary @exemplos/sofa.spec.json -o sofa.glb
```

## Galeria

Ver é público; publicar pede o `BIGORNA_MCP_TOKEN`. O jeito mais fácil é a página **`/subir`**: arrasta um .zip com vários `.spec.json`, confere título e categoria e publica tudo. Também dá pelo botão **Publicar** do editor, pela ferramenta `publicar_modelo` ou uma pasta inteira de specs:

```bash
npm run publicar -- ~/Documents/Bigorna            # no servidor local
npm run publicar -- ~/Documents/Bigorna <url>      # no site
```

Uma IA com terminal sobe sozinha (só os `.spec.json` no zip, até 4,5 MB e 40 modelos):

```bash
curl -X POST <url>/api/modelos/zip -H "Authorization: Bearer <token>" --data-binary @modelos.zip
```

Título, categoria e ordem do `npm run publicar` vêm de `scripts/galeria.json`. O endereço do modelo sai do título, e publicar por cima de outro só com `substituir` (`--substituir` no comando).

Pra tirar um modelo do ar:

```bash
curl -X DELETE <url>/api/modelos/<id> -H "Authorization: Bearer <token>"
```

O banco é o Postgres da variável `DATABASE_URL`. Sem ela, o servidor local usa um banco embutido na pasta `.dados/`.

## Deploy na Vercel

1. **Add New > Project** e importa este repositório. O framework (Next.js) é detectado sozinho.
2. Em **Environment Variables**, cria `BIGORNA_MCP_TOKEN` com um valor longo e aleatório.
3. Em **Storage**, cria um Postgres (Neon) e liga no projeto: isso cria a `DATABASE_URL`. Se já tem um banco, cria a variável na mão.
4. **Deploy**. A home abre na raiz, o editor em `/editor`, os dois sem senha, e o MCP fica em `/api/mcp`.

A resposta de uma função aceita até 4,5 MB. Se o GLB em base64 passar disso, `criar_modelo` avisa e devolve só o resumo. O que fica salvo na interface (rascunhos, itens, chave do GPT) mora no navegador e é separado por endereço: o site publicado não enxerga o que foi salvo abrindo o arquivo local.

## A spec

```json
{"nome":"banco","partes":[
  {"nome":"assento","tipo":"almofada","tamanho":[0.5,0.12,0.4],"estufamento":0.5,"pos":[0,0.5,0],"material":"tecido"},
  {"nome":"pe","tipo":"cilindro","tamanho":[0.02,0.46],"pos":[0.2,0.23,0.14],"material":"madeira","espelhar":"x"},
  {"nome":"pe_tras","tipo":"cilindro","tamanho":[0.02,0.46],"pos":[0.2,0.23,-0.14],"material":"madeira","espelhar":"x"}]}
```

E uma correção traz só o que muda. O endereço é o nome da peça (`grupo/peca`) e `null` apaga o campo:

```json
{"mudar":{"assento":{"estufamento":0.8}},"remover":["pe_tras"],"adicionar":[{"em":"","partes":[]}]}
```

Forma livre, quando as peças prontas não bastam:

- **`aneis`:** camadas de baixo pra cima. `raio` e `y` aceitam lista, que se repete em volta: `"raio":[0.6,0.5]` já faz pontas. Serve pra copa, cristal, vaso, tronco.
- **`malha`:** ponto a ponto. Só com `pontos`, vira uma casca convexa (pedra, gema); com `faces`, qualquer forma.
- **`lamina`:** silhueta que afina da `espessura_base` até a `espessura_fio`. `"corte":"x"` afia um lado (machado, faca); sem `corte`, o contorno todo (espada).

Pelo, na peça: **`"pelo"`** planta fio fino e realista; **`"tufos"`** planta mecha gorda esculpida, de estatueta ou desenho. Os dois seguem um sentido, nascem na cor da `pintura` e animam junto com a peça.

Tecido: **`pano`** cai por física em cima de outra peça (`"sobre"`) ou pende dos pontos presos (`"preso"`): toalha, capa, cortina, bandeira. As dobras saem sozinhas.

Low poly, na peça, no grupo ou na raiz da spec: **`"facetado": true`** deixa cada triângulo chapado, e **`"variar_cor": true`** dá um tom diferente pra cada face (no GLB; o FBX não leva).

Material realista, com textura escaneada (cor, relevo e aspereza). Vale o que está em [`public/texturas/`](public/texturas) ou um link de JPG ou PNG:

```json
{"materiais":{"nogueira":{"textura":{"tipo":"/texturas/nogueira_cor.jpg","normal":"/texturas/nogueira_normal.jpg","aspereza":"/texturas/nogueira_arm.jpg","escala":0.8,"veio":true}}}}
```

Medidas em metros, Y pra cima, frente em +Z. A lista completa de peças está no botão **Copiar pedido** ou na ferramenta `guia`.

## Na interface

- **Gerar, copiar e colar:** marca o que vai ser (pessoa, máquina, natureza...), descreve o modelo, copia o pedido, manda pra tua IA com as imagens e cola a resposta ali mesmo. **Copiar correção** pede só o que muda.
- **Gerar, direto com o GPT:** gera e corrige pela API da OpenAI com a tua chave, que só é enviada pra `api.openai.com`. Fica guardada no navegador, sem criptografia, se marcar "Lembrar".
- **Seleção:** `⌘` ou `Ctrl`+clique soma peças, no 3D ou na lista. `⌘G` agrupa. O botão direito move de grupo, troca o pivô, trava e anima.
- **Comparar com a foto (aba Vistas):** escolhe a imagem de referência e ele mostra o que falta (vermelho) e o que sobra (azul). **Copiar correção** leva essas medidas junto. A foto não sai do navegador.
- **Travar (`L`):** a peça não move, não apaga, e a correção da IA não mexe nela.
- **Painéis:** arrasta a borda pra mudar a largura; dois cliques voltam ao padrão.
- **Animar:** girar, balançar, deslizar e pulsar.
- **Rascunhos e itens salvos:** ficam no navegador e, se escolher uma pasta na aba Arquivos (Chrome ou Edge), também viram arquivos `.json` em `rascunhos/` e `itens/`. Apagar move pra `lixeira/`. O modelo aberto fica em `projeto_aberto.spec.json`. O Chrome pede permissão de novo quando é reaberto.

## Exportação

| Formato | Quando usar |
|---|---|
| GLB | **O padrão.** Leva material, brilho e animação. As contínuas saem com `-loop` no nome, e o Godot repete sozinho |
| FBX | Completo no Blender. No Godot, perde metal, rugosidade e vidro (limitação do importador dele). Sem animação nem textura |
| STL | Só a forma |

O brilho em volta da `lava` é do motor do jogo: no Godot, liga o Glow no WorldEnvironment.

## Organização

```
app/page.tsx               home com a galeria
public/index.html          editor (/editor)
public/motor/bigorna.js    spec -> peças -> GLB/FBX, correção e animação (navegador e Node)
guia/*.md                  o que a IA precisa saber: base e um arquivo por tema, com a receita
public/motor/guia.js       monta o guia com os temas escolhidos (lê temas.js, gerado de guia/)
public/motor/validar.js    problemas da spec
public/motor/vistas.js     desenha as 4 vistas, a capa e qualquer ângulo, sem navegador
public/motor/comparar.js   compara o modelo com a foto de referência (navegador e Node)
lib/  app/api/             servidor MCP, banco e galeria
exemplos/  test/
```

Peça nova: a geometria entra em `makePart` e o nome em `TIPOS` (`bigorna.js`), mais a explicação no tema dela, em `guia/` (`### nome | pra que serve` e o texto embaixo). Outro tema que também use a peça põe o nome em `usa`. Depois, `npm run guia`: o site abre sem servidor e não consegue ler `.md`, então o texto vai pra `public/motor/temas.js`. O teste avisa se esquecer.

## Testes

```bash
node test/motor.mjs    # motor no Node, rápido
npm run test:mcp       # compila e testa o servidor MCP
npm test               # tudo
npm run comparar -- modelo.spec.json foto.jpg saida.png   # compara com a foto
```

O `npm test` completo usa Chrome, Blender e Godot instalados, porque confere cada peça exportada nos programas de destino. Caminhos alternativos nas variáveis `CHROME`, `BLENDER` e `GODOT`. `node scripts/fotos.mjs` refaz as imagens deste README.

## Licença

Veja [LICENSE](LICENSE).

O corpo da peça `humano` (`public/motor/humano.js`) vem do [MakeHuman](https://github.com/makehumancommunity/makehuman): malha, formas, ossos e pesos, todos em CC0. O programa do MakeHuman é AGPL e nada dele está aqui. Pra refazer o arquivo: `node scripts/humano.mjs <makehuman>/makehuman/data`.

O rosto anime (`public/motor/rosto.js`) vem do modelo HairSample_Male, do VRoid Studio, também CC0. Pra refazer: `node scripts/rosto.mjs HairSample_Male.vrm`.
