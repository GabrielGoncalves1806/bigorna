import { connection } from 'next/server';
import { listar, temBanco, type Modelo } from '../lib/banco';
import { Galeria } from './galeria';
import { Logo } from './logo';

export default async function Home() {
  await connection(); // a galeria vem do banco a cada visita, e não do build
  let modelos: Modelo[] = [], falhou = false;
  if (temBanco()) {
    try { modelos = await listar(); } catch (e) { console.error(e); falhou = true; }
  }
  return (
    <>
      <header className="topo">
        <a href="/" className="marca"><Logo /></a>
        <nav aria-label="Principal">
          <a href="#galeria">Galeria</a>
        </nav>
        <a className="botao" href="/editor">Abrir editor</a>
      </header>
      <main>
        <section className="abertura">
          <h1>Modelagem 3D pra fazer com a sua IA</h1>
          <p>Ela monta o modelo com peças prontas, confere o resultado e corrige. Você ajusta no editor e exporta em GLB, FBX ou STL.</p>
          <div className="acoes">
            <a className="botao" href="/editor">Abrir editor</a>
            <a className="botao secundario" href="#galeria">Ver galeria</a>
          </div>
        </section>
        <section id="galeria" className="galeria" aria-labelledby="titulo-galeria">
          {falhou
            ? <><h2 id="titulo-galeria">Galeria</h2><p className="vazio">A galeria não carregou. Recarregue a página em instantes.</p></>
            : <Galeria modelos={modelos} />}
        </section>
      </main>
    </>
  );
}
