'use client';
import { useEffect, useState } from 'react';
import { CATEGORIAS } from '../../lib/categorias';
import { ler, type Achado } from '../../lib/zip';

type Estado = 'pronto' | 'subindo' | 'ok' | 'existe' | 'erro';
type Item = Achado & { chave: number; estado: Estado; aviso?: string; foto2?: string; id?: string };
const TOKEN = 'bigorna.token'; // o mesmo que o editor lembra
const FORMATO = `Salve cada modelo num arquivo .spec.json separado, no formato da Bigorna, e ponha na raiz do JSON dois campos a mais: "titulo" (em português, com acento, como "Baú do tesouro") e "categoria" (uma destas: ${CATEGORIAS.join(', ')}).`;
const pedido = (site: string, token: string) => `${FORMATO}

Junte só os .spec.json num .zip (sem .glb nem imagens: o limite é 4,5 MB e 40 modelos por zip) e envie pra galeria:

curl -X POST ${site}/api/modelos/zip -H "Authorization: Bearer ${token || '<token>'}" --data-binary @modelos.zip

A resposta lista "publicados" e "recusados". Corrija os recusados pelo motivo que vier e mande só eles de novo. Não mostre o token em lugar nenhum.`;
let proxima = 0;

export function Subir() {
  const [itens, setItens] = useState<Item[]>([]), [erros, setErros] = useState<string[]>([]);
  const [token, setToken] = useState(''), [lembrar, setLembrar] = useState(false), [em, setEm] = useState(false), [subindo, setSubindo] = useState(false), [copiado, setCopiado] = useState('');
  useEffect(() => { try { const t = localStorage.getItem(TOKEN); if (t) { setToken(t); setLembrar(true); } } catch {} }, []);

  const muda = (chave: number, m: Partial<Item>) => setItens((l) => l.map((i) => (i.chave === chave ? { ...i, ...m } : i)));
  async function receber(f: File[]) {
    if (!f.length) return;
    const r = await ler(f);
    setErros(r.erros);
    setItens((l) => [...l.filter((i) => i.estado !== 'ok'), ...r.achados.map((a) => ({ ...a, chave: proxima++, estado: 'pronto' as Estado, foto2: a.foto && URL.createObjectURL(a.foto) }))]);
  }
  /** Devolve false quando o token não vale: aí não adianta tentar os outros. */
  async function subir(i: Item, substituir = false) {
    muda(i.chave, { estado: 'subindo', aviso: undefined });
    try {
      const r = await fetch('/api/modelos', { method: 'POST', headers: { Authorization: 'Bearer ' + token.trim() }, body: JSON.stringify({ spec: i.spec, titulo: i.titulo, categoria: i.categoria, substituir }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) muda(i.chave, { estado: 'ok', id: j.id, foto2: `/api/modelos/${j.id}/capa?v=${j.versao}` });
      else muda(i.chave, r.status === 409 ? { estado: 'existe', aviso: 'Já existe um com esse título. Mude o título ou substitua.' } : { estado: 'erro', aviso: j.erro ?? (r.status === 413 ? 'O arquivo é grande demais.' : `O servidor respondeu ${r.status}.`) });
      return r.status !== 401;
    } catch { muda(i.chave, { estado: 'erro', aviso: 'Não consegui falar com o servidor.' }); return true; }
  }
  const faltam = itens.filter((i) => i.estado !== 'ok' && i.estado !== 'subindo');
  async function todos() {
    try { if (lembrar) localStorage.setItem(TOKEN, token.trim()); else localStorage.removeItem(TOKEN); } catch {}
    setSubindo(true);
    // de trás pra frente: a galeria mostra o mais novo primeiro, então a ordem da lista se mantém
    for (const i of [...faltam].reverse()) if (i.estado !== 'existe' && !(await subir(i))) break;
    setSubindo(false);
  }

  return (
    <>
      <label className={em ? 'solta em' : 'solta'} onDragOver={(e) => { e.preventDefault(); setEm(true); }} onDragLeave={() => setEm(false)}
        onDrop={(e) => { e.preventDefault(); setEm(false); receber([...e.dataTransfer.files]); }}>
        <strong>Arraste o .zip aqui</strong>
        <span>ou clique pra escolher. Também aceita vários .spec.json de uma vez.</span>
        <input id="arquivos" type="file" multiple accept=".zip,.json,.png" onChange={(e) => { receber([...(e.target.files ?? [])]); e.target.value = ''; }} />
      </label>
      {erros.length > 0 && <ul className="erros" role="alert">{erros.map((e) => <li key={e}>{e}</li>)}</ul>}

      {itens.length > 0 && (
        <form onSubmit={(e) => { e.preventDefault(); todos(); }}>
          <ul className="fila">
            {itens.map((i) => (
              <li key={i.chave} data-estado={i.estado}>
                {i.foto2 ? <img src={i.foto2} alt="" /> : <span className="sem-foto" />}
                <div className="campos">
                  <input aria-label="Título" value={i.titulo} maxLength={80} required disabled={i.estado === 'ok' || i.estado === 'subindo'} onChange={(e) => muda(i.chave, { titulo: e.target.value, estado: 'pronto', aviso: undefined })} />
                  <select aria-label="Categoria" value={i.categoria} disabled={i.estado === 'ok' || i.estado === 'subindo'} onChange={(e) => muda(i.chave, { categoria: e.target.value })}>{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select>
                  {i.aviso && <p>{i.aviso}</p>}
                </div>
                {i.estado === 'ok' ? <a href={`/editor?modelo=${i.id}`}>Publicado, ver</a>
                  : i.estado === 'subindo' ? <span>Subindo…</span>
                  : <span className="acoes-item">
                      {i.estado === 'existe' && <button type="button" className="botao secundario" disabled={subindo} onClick={() => subir(i, true)}>Substituir</button>}
                      <button type="button" className="tirar" disabled={subindo} aria-label={`Tirar ${i.titulo} da lista`} onClick={() => setItens((l) => l.filter((x) => x.chave !== i.chave))}>×</button>
                    </span>}
              </li>
            ))}
          </ul>
          {faltam.length > 0 && (
            <div className="publicar">
              <input id="token" type="password" placeholder="Token do servidor" aria-label="Token do servidor" autoComplete="off" required value={token} onChange={(e) => setToken(e.target.value)} />
              <label><input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} /> Lembrar neste navegador</label>
              <button className="botao" id="publicar" disabled={subindo}>{subindo ? 'Publicando…' : `Publicar ${faltam.length === 1 ? '1 modelo' : faltam.length + ' modelos'}`}</button>
            </div>
          )}
          {!faltam.length && !subindo && <p className="pronto" role="status">Tudo publicado. <a href="/#galeria">Ver na galeria</a></p>}
        </form>
      )}

      <section className="dica">
        <h2>Ou deixe a IA subir sozinha</h2>
        <p>Copie as instruções e cole na conversa. Elas levam o token que estiver preenchido aqui, e quem tem ele também pode trocar e apagar modelos.</p>
        {!itens.length && <input type="password" placeholder="Token do servidor" aria-label="Token pras instruções" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} />}
        <button type="button" className="botao secundario" aria-live="polite" onClick={async () => { try { await navigator.clipboard.writeText(pedido(location.origin, token.trim())); setCopiado('Copiado'); } catch { setCopiado('Não consegui copiar'); } setTimeout(() => setCopiado(''), 2000); }}>{copiado || 'Copiar instruções'}</button>
      </section>
    </>
  );
}
