# Bigorna (nome provisório)

Modelagem 3D por blocos pra IA: em vez de escrever Python pro Blender às cegas, a IA devolve uma spec JSON
com peças de um kit fechado. A página monta o modelo, renderiza frente/lado/topo/3-4 e exporta.

Tudo mora no `index.html`. Abre com dois cliques ou `npm start` (http://127.0.0.1:5180). Precisa de internet: o three.js vem de CDN.

## Fluxo com outra IA

1. **Copiar guia**, mandar junto com as imagens e colar a resposta na aba Spec.
2. Pra corrigir, **Copiar correção** na mesma conversa, junto com a folha da aba Vistas. A resposta traz só o que muda:

```json
{"mudar":{"funil":{"pos":[0,1.8,0]},"rolo/eixo":{"chanfro":null}},"remover":["cano"],"adicionar":[{"em":"rolo","partes":[]}]}
```

O endereço é o nome da peça (`grupo/filho`) e `null` apaga o campo. O botão Refinar, dentro do claude.ai, usa o mesmo formato.

## Aba GPT

Gera e corrige direto pela API da OpenAI (`/v1/responses`), com a tua chave. Aceita imagem, texto ou os dois. A correção manda a folha das 4 vistas e recebe só o que muda.
A chave sai da página só pra `api.openai.com`, e só fica guardada no navegador (sem criptografia) se marcar "Lembrar". Não funciona dentro do claude.ai, que bloqueia a chamada.

## Grupos, travas e animação

- **Seleção:** `⌘` ou `Ctrl`+clique soma peças, no 3D ou na lista. Na lista, shift pega o intervalo. `⌘G` agrupa, `⇧⌘G` desfaz o grupo.
- **Botão direito** na peça: mover pra um grupo, trocar o pivô, travar, animar. Também dá pra arrastar na lista. Trocar de grupo não tira a peça do lugar.
- **Itens salvos:** botão direito e "Salvar como item" guarda a seleção com cores e animação, pra reusar em outro modelo. Fica no navegador, como os rascunhos.
- **`rachada`:** silhueta quebrada em placas com miolo aceso nas fendas (`exemplos/espada_lava.spec.json`). O brilho em volta é do motor do jogo: no Godot, ligar o glow no WorldEnvironment.
- **Travar (`L`)** grava `"travado": true`: a peça não move, não apaga, e a correção da IA não mexe nela.
- **Animar:** girar, balançar, deslizar e pulsar, com tempo e modo. Fica em `animacoes` na spec e só sai no **GLB**. As contínuas ganham `-loop` no nome, e o Godot liga a repetição sozinho.

## Exportação

| Formato | Quando usar |
|---|---|
| `.glb` | **Padrão, e o certo pra Godot.** Chega completo no Blender e no Godot. |
| `.fbx` | Binário 7.4. Completo no Blender. No Godot a forma e a cor chegam, mas metal, rugosidade e vidro não (limitação do importador dele). Não leva texturas. |
| `.stl` | Só a forma, sem material. |

Dentro do claude.ai, `.glb` e `.fbx` saem num `.zip`, porque lá esses formatos soltos são recusados.

## Teste

`npm install && npm test` exporta pelo botão no Chrome, importa no Blender e no Godot e confere cada peça: posição,
escala, triângulos, hierarquia e material. Roda como página local e simulando o claude.ai.
Antes disso, `test/patch.mjs` confere a correção por diferença e a interface, e
`test/anim.mjs` confere grupos, travas e a animação (inclusive a pose no Godot).
Caminhos alternativos: variáveis `CHROME`, `BLENDER` e `GODOT`.
