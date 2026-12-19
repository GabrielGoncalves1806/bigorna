import type { NextConfig } from 'next';

const config: NextConfig = {
  // A interface é um HTML puro em public/; a raiz do site entrega ele.
  rewrites: async () => ({ beforeFiles: [{ source: '/', destination: '/index.html' }], afterFiles: [], fallback: [] }),
  // Os exemplos são lidos do disco na hora, então precisam ir junto com a função.
  outputFileTracingIncludes: { '/api/mcp': ['./exemplos/**/*'] },
};
export default config;
