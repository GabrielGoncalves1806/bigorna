import { comToken } from '../../../lib/auth';
import { baixarImagens, ErroDeSpec, lerSpec, montar } from '../../../lib/bigorna';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** Spec no corpo, GLB binário na volta. Pra salvar direto em disco com curl, sem passar base64 pela conversa da IA. */
export const POST = comToken(async (req) => {
  try {
    const m = montar(await baixarImagens(lerSpec(await req.text())));
    return new Response(m.glb() as BodyInit, { headers: { 'Content-Type': 'model/gltf-binary', 'Content-Disposition': `attachment; filename="${m.M.slug(m.resumo.nome)}.glb"` } });
  } catch (e) {
    if (!(e instanceof ErroDeSpec)) console.error(e);
    return Response.json({ erro: (e as Error).message }, { status: e instanceof ErroDeSpec ? 400 : 500 });
  }
});
