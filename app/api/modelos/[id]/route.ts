import { comToken } from '../../../../lib/auth';
import { apagar, pegar } from '../../../../lib/banco';

export const runtime = 'nodejs';
type Contexto = { params: Promise<{ id: string }> };
const sumiu = () => Response.json({ erro: 'Esse modelo não está publicado.' }, { status: 404 });

export async function GET(_req: Request, { params }: Contexto) {
  const m = await pegar((await params).id);
  return m ? Response.json({ ...m, spec: JSON.parse(m.spec) }) : sumiu();
}

export async function DELETE(req: Request, { params }: Contexto) {
  const { id } = await params;
  return comToken(async () => ((await apagar(id)) ? Response.json({ removido: id }) : sumiu()))(req);
}
