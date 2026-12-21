// Publica na galeria os modelos de uma pasta: npm run publicar -- ~/Documents/Bigorna [https://site]
// Título, categoria e ordem vêm de scripts/galeria.json. O que já está publicado fica como está; --substituir troca.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, resolve, sep } from 'node:path';
const args = process.argv.slice(2), substituir = args.includes('--substituir'), [pasta, site = 'http://localhost:5180'] = args.filter(a => !a.startsWith('--')), token = process.env.BIGORNA_MCP_TOKEN;
if (!pasta || !token) { console.error(pasta ? 'Falta BIGORNA_MCP_TOKEN (no .env.local ou no ambiente).' : 'Uso: npm run publicar -- <pasta> [site] [--substituir]'); process.exit(1) }
// Os rascunhos têm "__<id>" no fim do nome do arquivo, e o id cresce com a data: o último de cada nome é o mais novo
const arquivos = new Map();
for (const f of readdirSync(pasta, { recursive: true }).filter(f => f.endsWith('.spec.json') && !f.split(sep).includes('lixeira') && basename(f) !== 'projeto_aberto.spec.json').sort((a, b) => basename(a) < basename(b) ? -1 : 1))
  if (statSync(resolve(pasta, f)).isFile()) arquivos.set(basename(f, '.spec.json').split('__')[0], resolve(pasta, f));
const lista = JSON.parse(readFileSync(new URL('galeria.json', import.meta.url), 'utf8')), nomes = new Set(lista.map(l => l[0]));
const fila = [...lista.filter(l => arquivos.has(l[0])), ...[...arquivos.keys()].filter(n => !nomes.has(n)).map(n => [n])].reverse();// a galeria mostra o mais novo primeiro
let falhas = 0;
for (const [nome, titulo, categoria] of fila) {
  const r = await fetch(new URL('/api/modelos', site), { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify({ spec: JSON.parse(readFileSync(arquivos.get(nome), 'utf8')), titulo, categoria, substituir }) }), j = await r.json().catch(() => ({}));
  if (r.status === 401) { console.error(j.erro); process.exit(1) }
  if (!r.ok && r.status !== 409) falhas++;
  console.log(r.ok ? 'publicado ' : r.status === 409 ? 'já estava ' : 'FALHOU    ', titulo ?? nome, r.ok || r.status === 409 ? '' : j.erro ?? r.status);
}
console.log(`${fila.length} modelos, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
