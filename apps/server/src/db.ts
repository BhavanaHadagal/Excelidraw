import { Pool } from 'pg';
import { DrawingElement } from '@excelidraw/types';

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: process.env['DATABASE_URL'] });
    pool.on('error', (err) => {
      console.error('Unexpected PostgreSQL pool error', err);
    });
  }
  return pool;
}

export async function runMigrations(): Promise<void> {
  const db = getPool();
  await db.query(`
    CREATE TABLE IF NOT EXISTS rooms (
      id          VARCHAR(36)  PRIMARY KEY,
      name        VARCHAR(255) NOT NULL,
      canvas_data JSONB        NOT NULL DEFAULT '[]',
      created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    );
  `);
  console.info('[db] Migrations complete');
}

export async function getOrCreateRoom(
  id: string,
  name: string,
): Promise<{ id: string; name: string; canvasData: DrawingElement[] }> {
  const db = getPool();
  const existing = await db.query<{
    id: string;
    name: string;
    canvas_data: DrawingElement[];
  }>('SELECT id, name, canvas_data FROM rooms WHERE id = $1', [id]);

  if ((existing.rowCount ?? 0) > 0) {
    const row = existing.rows[0]!;
    return { id: row.id, name: row.name, canvasData: row.canvas_data ?? [] };
  }

  const created = await db.query<{
    id: string;
    name: string;
    canvas_data: DrawingElement[];
  }>(
    'INSERT INTO rooms (id, name) VALUES ($1, $2) RETURNING id, name, canvas_data',
    [id, name],
  );
  const row = created.rows[0]!;
  return { id: row.id, name: row.name, canvasData: [] };
}

export async function saveCanvasData(
  roomId: string,
  elements: DrawingElement[],
): Promise<void> {
  const db = getPool();
  await db.query(
    `UPDATE rooms SET canvas_data = $1, updated_at = NOW() WHERE id = $2`,
    [JSON.stringify(elements), roomId],
  );
}
