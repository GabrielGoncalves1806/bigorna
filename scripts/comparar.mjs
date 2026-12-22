/* Compara um modelo com a foto de referência, no terminal.
   npm run comparar -- modelo.spec.json foto.jpg saida.png [giro altura] */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import Manifold from 'manifold-3d';

const req = createRequire(import.meta.url), THREE = req('three'), sharp = req('sharp'), motor = (n) => req(`../public/motor/${n}.js`), [, , arquivo, foto, saida, giro, altura] = process.argv;
if (!saida) { console.error('Uso: npm run comparar -- modelo.spec.json foto.jpg saida.png [giro altura]'); process.exit(1); }

const humano = motor('humano'), solidos = await Manifold();
humano.rosto = motor('rosto');
solidos.setup();
const M = motor('bigorna').criar(THREE, { humano, manifold: solidos }), C = motor('comparar').criar(THREE, motor('vistas').criar(THREE)), spec = JSON.parse(readFileSync(arquivo, 'utf8'));
M.registerSpecMaterials(spec);
M.ensureNames(spec.partes);
const { root } = M.buildSpec(spec), { data, info } = await sharp(foto).rotate().resize(900, 900, { fit: 'inside', withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const nome = (k) => { const { n } = M.nodeRef(spec, k.split('.').map(Number)); return n && M.addrOf(spec, n); };
const r = C.comparar(root, { w: info.width, h: info.height, rgba: data }, { nome, ...(giro != null && { giro: +giro }), ...(altura != null && { altura: +altura }) });
console.log(C.texto(r));
await sharp(Buffer.from(r.rgba), { raw: { width: r.largura, height: r.altura, channels: 4 } }).png().toFile(saida);
