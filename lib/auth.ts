import { createHash, timingSafeEqual } from 'node:crypto';

const resumo = (s: string) => createHash('sha256').update(s).digest();

/** Sem BIGORNA_MCP_TOKEN configurado ninguém entra: melhor fechado do que aberto sem querer. */
export function comToken(fn: (req: Request) => Response | Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    const certo = process.env.BIGORNA_MCP_TOKEN?.trim();
    const veio = /^Bearer\s+(.+)$/i.exec(req.headers.get('authorization') ?? '')?.[1]?.trim();
    if (!certo || !veio || !timingSafeEqual(resumo(certo), resumo(veio))) {
      const erro = certo ? 'Token ausente ou errado. Mande Authorization: Bearer <token>.' : 'O servidor está sem a variável BIGORNA_MCP_TOKEN.';
      return Response.json({ erro }, { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } });
    }
    return fn(req);
  };
}
