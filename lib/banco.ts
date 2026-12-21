import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';

type Consulta = <T = any>(sql: string, valores?: unknown[]) => Promise<T[]>;
export type Modelo = { id: string; titulo: string; categoria: string; triangulos: number; animado: boolean; versao: string };

export class SemBanco extends Error {
  constructor() { super('O servidor está sem banco. Crie a variável DATABASE_URL com o endereço de um Postgres.'); }
}
export const temBanco = () => !!process.env.DATABASE_URL || !process.env.VERCEL;

/* spec em json, e não jsonb: o jsonb reordena as chaves */
const TABELA = `create table if not exists modelos (
  id text primary key,
  titulo text not null,
  categoria text not null,
  spec json not null,
  capa bytea not null,
  triangulos integer not null,
  animado boolean not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
)`;

async function abrir(): Promise<Consulta> {
  let consulta: Consulta;
  if (process.env.DATABASE_URL) {
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL.replace('sslmode=require', 'sslmode=verify-full'), // é o que o pg já faz com "require"; escrito assim ele não avisa a cada partida
      max: 3 });
    pool.on('error', (e) => console.error('banco:', e.message)); // conexão parada que caiu; sem isto derruba o processo
    consulta = async (sql, v) => (await pool.query(sql, v)).rows;
  } else if (process.env.VERCEL) {
    throw new SemBanco(); // o disco da Vercel não persiste: melhor avisar do que perder modelo
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const pasta = process.env.BIGORNA_DADOS || join(/* turbopackIgnore: true */ process.cwd(), '.dados');
    mkdirSync(pasta, { recursive: true });
    const lite = await PGlite.create(pasta);
    consulta = async (sql, v) => (await lite.query(sql, v)).rows as any[];
  }
  // Dois servidores subindo juntos podem criar a tabela ao mesmo tempo, e um deles leva erro de duplicada
  await consulta(TABELA).catch(() => consulta(TABELA));
  return consulta;
}

/* Fica no globalThis porque o next dev recarrega o módulo, e o PGlite só aceita um dono por pasta */
const g = globalThis as { bigornaBanco?: Promise<Consulta> };
async function banco() {
  g.bigornaBanco ??= abrir();
  try {
    return await g.bigornaBanco;
  } catch (e) {
    g.bigornaBanco = undefined;
    throw e;
  }
}

const RESUMO = `id, titulo, categoria, triangulos, animado, floor(extract(epoch from atualizado_em) * 1000)::text as versao`;

export async function listar(): Promise<Modelo[]> {
  return (await banco())<Modelo>(`select ${RESUMO} from modelos order by criado_em desc, id`);
}

export async function pegar(id: string) {
  const [m] = await (await banco())<Modelo & { spec: string }>(`select ${RESUMO}, spec::text as spec from modelos where id = $1`, [id]);
  return m;
}

export async function pegarCapa(id: string): Promise<Uint8Array | undefined> {
  const [m] = await (await banco())<{ capa: Uint8Array }>('select capa from modelos where id = $1', [id]);
  return m?.capa;
}

/** Devolve undefined quando o id já existe e não era pra substituir. */
export async function guardar(m: Omit<Modelo, 'versao'> & { spec: string; capa: Uint8Array }, substituir: boolean) {
  const conflito = substituir
    ? `do update set titulo = excluded.titulo, categoria = excluded.categoria, spec = excluded.spec, capa = excluded.capa,
       triangulos = excluded.triangulos, animado = excluded.animado, atualizado_em = now()`
    : 'do nothing';
  const [r] = await (await banco())<Modelo>(
    `insert into modelos (id, titulo, categoria, spec, capa, triangulos, animado) values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (id) ${conflito} returning ${RESUMO}`,
    [m.id, m.titulo, m.categoria, m.spec, Buffer.from(m.capa), m.triangulos, m.animado],
  );
  return r;
}

export async function apagar(id: string) {
  return (await (await banco())('delete from modelos where id = $1 returning id', [id])).length > 0;
}
