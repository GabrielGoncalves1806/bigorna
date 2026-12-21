import type { NextConfig } from 'next';

const config: NextConfig = {
  // O editor é um HTML puro em public/; /editor entrega ele. A raiz é a home, em app/page.tsx.
  rewrites: async () => ({ beforeFiles: [{ source: '/editor', destination: '/index.html' }], afterFiles: [], fallback: [] }),
  // A Manifold lê o .wasm do lado do próprio arquivo: fica fora do pacote, e o .wasm vai junto na função.
  serverExternalPackages: ['manifold-3d', '@electric-sql/pglite'],
  // O Postgres embutido só serve pra rodar local: na Vercel o banco vem de DATABASE_URL.
  outputFileTracingExcludes: { '/*': ['./node_modules/@electric-sql/**/*', './.dados/**/*'] },
  images: { localPatterns: [{ pathname: '/api/modelos/*/capa' }] },
  // Os exemplos são lidos do disco na hora, então precisam ir junto com a função.
  outputFileTracingIncludes: { '/api/mcp': ['./exemplos/**/*', './node_modules/manifold-3d/*.wasm', './public/texturas/*'], '/api/modelos/zip': ['./node_modules/manifold-3d/*.wasm', './public/texturas/*'], '/api/modelos': ['./node_modules/manifold-3d/*.wasm', './public/texturas/*'], '/api/glb': ['./node_modules/manifold-3d/*.wasm', './public/texturas/*'] },
};
export default config;
