/* Junta guia/*.md em public/motor/temas.js, que o site e o MCP leem. O site abre com dois cliques, sem servidor, e aí não dá pra buscar .md.
   node scripts/guia.mjs              grava
   node scripts/guia.mjs --conferir   só diz se está em dia */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..'), pasta = join(raiz, 'guia'), saida = join(raiz, 'public/motor/temas.js');
const lista = (v) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);

/** Cabeçalho entre --- e seções "## Nome". Linha em branco é só pra ler melhor: não vai pro pedido. */
function ler(id) {
  const [, cab, corpo] = readFileSync(join(pasta, id + '.md'), 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? [];
  if (!cab) throw new Error(`guia/${id}.md: faltou o cabeçalho entre ---`);
  const campos = Object.fromEntries(cab.split('\n').map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()])), secoes = {};
  for (const s of corpo.split(/^## /m).slice(1)) {
    const [nome, ...linhas] = s.split('\n');
    secoes[nome.trim()] = linhas.filter((l) => l.trim()).join('\n');
  }
  return { campos, secoes };
}

/** "### nome | pra que serve" e, embaixo, a explicação inteira. */
const itens = (id, s) => (s ?? '').split(/^### /m).filter(Boolean).map((b) => {
  const [, nome, resumo, texto] = b.match(/^(\S+) \| (.+)\n([\s\S]+)$/) ?? [];
  if (!nome) throw new Error(`guia/${id}.md: escreva "### nome | pra que serve" e a explicação embaixo. Veio: ${b.slice(0, 60)}`);
  return { nome, resumo, texto: texto.trimEnd() };
});

const { campos, secoes: base } = ler('base'), ordem = lista(campos.temas);
const temas = ordem.map((id) => {
  const { campos: c, secoes: s } = ler(id);
  return { id, nome: c.nome, para: c.para, usa: lista(c.usa), pecas: itens(id, s['Peças']), operadores: itens(id, s.Operadores), regras: s.Regras ?? '', receita: s.Receita ?? '' };
});

const nomes = temas.flatMap((t) => [...t.pecas, ...t.operadores].map((p) => p.nome)), arquivos = readdirSync(pasta).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
for (const n of nomes) if (nomes.indexOf(n) !== nomes.lastIndexOf(n)) throw new Error(`"${n}" está explicada em dois temas. Deixe em um e ponha em "usa" no outro.`);
for (const t of temas) for (const n of t.usa) if (!nomes.includes(n)) throw new Error(`guia/${t.id}.md usa "${n}", que nenhum tema explica.`);
for (const a of arquivos) if (a !== 'base' && !ordem.includes(a)) throw new Error(`guia/${a}.md não está em "temas", no cabeçalho de base.md.`);

const js = `/* Gerado de guia/*.md por scripts/guia.mjs (npm run guia). Não edite aqui. */
(function(r,f){if(typeof module==='object'&&module.exports)module.exports=f();else r.BigornaTemas=f()})(typeof self!=='undefined'?self:this,function(){return ${JSON.stringify({ base, temas }, null, 1)}});
`;
if (process.argv.includes('--conferir')) {
  let atual = '';
  try { atual = readFileSync(saida, 'utf8'); } catch {}
  if (atual !== js) { console.error('public/motor/temas.js está velho. Rode: npm run guia'); process.exit(1); }
} else {
  writeFileSync(saida, js);
  console.log(`temas.js: base e ${temas.length} temas, ${(js.length / 1e3).toFixed(1)} KB`);
}
