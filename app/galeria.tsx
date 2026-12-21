'use client';
import Image from 'next/image';
import { useState } from 'react';
import type { Modelo } from '../lib/banco';
import { CATEGORIAS } from '../lib/categorias';

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function Galeria({ modelos }: { modelos: Modelo[] }) {
  const [categoria, setCategoria] = useState('');
  const [busca, setBusca] = useState('');
  const termo = simples(busca.trim()), filtrando = !!(categoria || termo);
  const lista = modelos.filter((m) => (!categoria || m.categoria === categoria) && simples(`${m.titulo} ${m.categoria}`).includes(termo));
  return (
    <>
      <div className="galeria-topo">
        <h2 id="titulo-galeria">Galeria</h2>
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar modelo" aria-label="Buscar modelo" />
      </div>
      {modelos.length > 0 && (
        <div className="filtros" role="group" aria-label="Categoria">
          {['', ...CATEGORIAS.filter((c) => modelos.some((m) => m.categoria === c))].map((c) => (
            <button key={c} type="button" aria-pressed={categoria === c} onClick={() => setCategoria(c)}>{c || 'Tudo'}</button>
          ))}
        </div>
      )}
      <ul className={filtrando ? 'grade' : 'grade com-destaque'}>
        {lista.map((m, i) => (
          <li key={m.id}>
            <a href={`/editor?modelo=${encodeURIComponent(m.id)}`}>
              <Image src={`/api/modelos/${encodeURIComponent(m.id)}/capa?v=${m.versao}`} alt="" width={640} height={640}
                sizes={!filtrando && i === 0 ? '(max-width: 700px) 100vw, 480px' : '(max-width: 700px) 50vw, 240px'} loading={i < 7 ? 'eager' : 'lazy'} />
              <span className="ficha"><strong>{m.titulo}</strong><small>{m.categoria}{m.animado && ', animado'}</small></span>
            </a>
          </li>
        ))}
      </ul>
      {!lista.length && <p className="vazio">{modelos.length ? 'Nenhum modelo com esse filtro.' : 'Nada publicado ainda. Abra o editor e clique em Publicar.'}</p>}
    </>
  );
}
