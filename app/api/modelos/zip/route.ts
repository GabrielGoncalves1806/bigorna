import { comToken } from '../../../../lib/auth';
import { SemBanco } from '../../../../lib/banco';
import { ErroDeSpec } from '../../../../lib/bigorna';
import { JaExiste, publicar } from '../../../../lib/galeria';
import { ler } from '../../../../lib/zip';

export const runtime = 'nodejs';
export const maxDuration = 60;
const LIMITE = 40, TEMPO = 45_000;

/** O corpo é o próprio .zip, com um .spec.json por modelo. Feito pra uma IA chamar com curl: a resposta diz o que houve com cada um. */
export const POST = comToken(async (req) => {
  const inicio = Date.now(), substituir = new URL(req.url).searchParams.get('substituir') === '1';
  const { achados, erros } = await ler([new File([await req.arrayBuffer()], 'modelos.zip')]);
  if (!achados.length) return Response.json({ erro: 'Nenhum modelo no zip. ' + erros.join(' ') }, { status: 400 });
  if (achados.length > LIMITE) return Response.json({ erro: `São ${achados.length} modelos; mande até ${LIMITE} por zip.` }, { status: 400 });
  const publicados: object[] = [], recusados: object[] = erros.map((motivo) => ({ motivo }));
  for (const a of achados.reverse()) { // a galeria mostra o mais novo primeiro: assim fica na ordem dos arquivos
    if (Date.now() - inicio > TEMPO) { recusados.push({ arquivo: a.arquivo, motivo: 'Não deu tempo. Mande este de novo.' }); continue; }
    try {
      const { id, titulo, categoria, problemas } = await publicar({ spec: a.spec, titulo: a.titulo, categoria: a.categoria, substituir });
      publicados.push({ id, titulo, categoria, ver: new URL(`/editor?modelo=${id}`, req.url).href, ...(problemas.length ? { problemas } : {}) });
    } catch (e) {
      if (e instanceof SemBanco) return Response.json({ erro: e.message }, { status: 503 });
      if (!(e instanceof ErroDeSpec)) console.error(e);
      recusados.push({ arquivo: a.arquivo, titulo: a.titulo, motivo: e instanceof JaExiste ? 'Já existe um modelo com esse título. Mude o "titulo".' : e instanceof ErroDeSpec ? e.message : 'O servidor falhou neste modelo.' });
    }
  }
  return Response.json({ publicados, recusados }, { status: publicados.length ? 201 : 422 });
});
