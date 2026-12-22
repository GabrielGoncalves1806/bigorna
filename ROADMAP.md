# Roadmap

Regra que vale pra tudo aqui: continuar de graça. O que é pesado roda no navegador de quem usa, e o servidor (Vercel grátis) só monta e desenha.

## Presets: mandar pra IA só o que o modelo precisa

**Problema.** O guia é um texto só pra tudo, de caneca a samurai. Está com 20,7 mil caracteres e cresce a cada peça nova. Quem vai fazer uma máquina recebe junto como vestir uma pessoa.

| Parte do guia hoje | Caracteres |
|---|---|
| Comum a todo modelo | 8,3 mil |
| Seres vivos (`humano`, `roupas`, `massa`, `pelo`, `pintura`) | 4,2 mil |
| Máquina e peça técnica | 3,5 mil |
| Natureza | 1,2 mil |

O resto são regras, paleta e formato. Separar enxuga, mas o ganho maior é abrir espaço pra **receita**: o passo a passo testado de cada assunto.

**Ideia.** Na aba Gerar, antes de copiar o pedido, a pessoa escolhe o que vai fazer. O pedido sai com:

1. **Base**: o que todo modelo usa.
2. **Tema escolhido**: as peças daquele assunto.
3. **Receita do tema**: a ordem de trabalho que já deu certo.
4. **Índice curto do resto**: uma linha por peça que ficou de fora, pra IA saber que existe e pedir.

**Temas.** Pessoa, bicho, máquina, construção, natureza, objeto. Dá pra marcar mais de um: samurai com espada é pessoa + objeto. "Tudo" continua existindo.

**Uma fonte só.** Cada tema é um arquivo `.md`, lido pelo site e pelo MCP. No MCP, a ferramenta `guia` passa a aceitar o tema: `guia("pessoa")`. Sem tema, devolve a base e a lista de temas.

**Receita da pessoa** (a primeira, porque é a que mais testamos):

1. Ler a referência: proporção, pose, lista de roupas e acessórios.
2. Corpo e pose com `humano`. Renderizar e comparar.
3. Rosto: `realista` ou `anime`, com expressão. Conferir de frente e de lado.
4. Cabelo, no grupo de `encaixe_cabeca`.
5. Roupa, de dentro pra fora, com `roupas`.
6. Acessórios e materiais, pelas medidas que vêm em `resumo.humanos`.

Só passa de etapa depois de olhar o render. Só entra na receita o que foi testado e ficou bom.

**Pronto quando**
- [x] O site deixa escolher um ou mais temas, e o pedido copiado muda junto.
- [x] `guia` do MCP aceita tema, e chamar sem tema continua funcionando.
- [x] Um teste garante que toda peça do motor aparece em pelo menos um tema.
- [x] O pedido de um tema só fica menor que o guia inteiro de hoje, já com a receita.
- [x] Uma IA que não participou daqui fez um modelo bom de pessoa usando só o pedido.

## Depois

- **Cabelo no motor**: modelos prontos (curto, longo, rabo, coque) que encaixam no rosto realista e no anime. Hoje o NPC sai careca, e o cabelo do samurai são 78 peças feitas por script.
- **Acessórios do corpo**: corda, atadura, sandália e gola, e um jeito de "grudar" uma peça na superfície de outra.
- **Luz de estúdio no editor**: sombra de verdade e três luzes, com botão de ligar e desligar.
- **`humano` leve**: versão com poucos triângulos, pra encher um jogo de NPC.
