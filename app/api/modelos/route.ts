import { comToken } from '../../../lib/auth';
import { listar, SemBanco } from '../../../lib/banco';
import { ErroDeSpec, lerJson } from '../../../lib/bigorna';
import { JaExiste, publicar } from '../../../lib/galeria';

export const runtime = 'nodejs';
export const maxDuration = 60;

function falha(e: unknown) {
  const status = e instanceof JaExiste ? 409 : e instanceof ErroDeSpec ? 400 : e instanceof SemBanco ? 503 : 500;
  if (status === 500) console.error(e);
  return Response.json({ erro: status === 500 ? 'O servidor falhou ao falar com o banco.' : (e as Error).message }, { status });
}

/** A galeria é pública. */
export async function GET() {
  try { return Response.json(await listar()); } catch (e) { return falha(e); }
}

/** Corpo: {"spec", "titulo", "categoria", "substituir"}. */
export const POST = comToken(async (req) => {
  try { return Response.json(await publicar(lerJson(await req.text(), 'O pedido')), { status: 201 }); } catch (e) { return falha(e); }
});
