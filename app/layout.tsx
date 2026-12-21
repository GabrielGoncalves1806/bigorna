import type { Metadata, Viewport } from 'next';
import { Archivo, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const texto = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--fonte' });
const codigo = JetBrains_Mono({ subsets: ['latin'], variable: '--fonte-codigo' });

export const metadata: Metadata = {
  title: 'Bigorna: modelagem 3D com a sua IA',
  description: 'A IA monta o modelo com peças prontas, confere o resultado e corrige. Você ajusta no editor e exporta em GLB, FBX ou STL.',
};
export const viewport: Viewport = { themeColor: '#0e0f11', colorScheme: 'dark' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${texto.variable} ${codigo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
