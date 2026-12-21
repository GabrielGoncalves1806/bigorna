import type { Metadata } from 'next';
import { Logo } from '../logo';
import { Subir } from './subir';

export const metadata: Metadata = { title: 'Subir modelos: Bigorna', robots: { index: false } };

export default function Pagina() {
  return (
    <>
      <header className="topo">
        <a href="/" className="marca"><Logo /></a>
        <nav aria-label="Principal"><a href="/#galeria">Galeria</a></nav>
        <a className="botao secundario" href="/editor">Abrir editor</a>
      </header>
      <main className="subir"><h1>Subir modelos</h1><Subir /></main>
    </>
  );
}
