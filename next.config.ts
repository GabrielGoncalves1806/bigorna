import type { NextConfig } from 'next';

const config: NextConfig = {
  // A interface é um HTML puro em public/; a raiz do site entrega ele.
  rewrites: async () => ({ beforeFiles: [{ source: '/', destination: '/index.html' }], afterFiles: [], fallback: [] }),
  // A Manifold lê o .wasm do lado do próprio arquivo: fica fora do pacote, e o .wasm vai junto na função.
  serverExternalPackages: ['manifold-3d'],
  // Os exemplos são lidos do disco na hora, então precisam ir junto com a função.
  outputFileTracingIncludes: { '/api/mcp': ['./exemplos/**/*', './node_modules/manifold-3d/*.wasm'], '/api/glb': ['./node_modules/manifold-3d/*.wasm'] },
};
export default config;
