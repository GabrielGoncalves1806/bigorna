import { pegarCapa } from '../../../../../lib/banco';

export const runtime = 'nodejs';

/** O endereço leva ?v=<versão>, que muda quando o modelo é republicado: dá pra guardar em cache pra sempre. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const capa = await pegarCapa((await params).id);
  if (!capa) return new Response(null, { status: 404 });
  return new Response(capa as BodyInit, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable' } });
}
