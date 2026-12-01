import { sql } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';
import type { CategoryNode } from './challenge';

const TREE_SQL = `
  WITH RECURSIVE tree AS (
    SELECT id, name, 0 AS depth FROM categories WHERE id = ?
    UNION ALL
    SELECT c.id, c.name, t.depth + 1 FROM categories c JOIN tree t ON c.parent_id = t.id
  )
  SELECT id, name, depth FROM tree ORDER BY depth, name`;

export async function categoryTreeRaw(rootId: number): Promise<CategoryNode[]> {
  const [rows] = await pool.query<RowDataPacket[]>(TREE_SQL, [rootId]);
  return rows.map((r) => ({ id: r['id'], name: r['name'], depth: Number(r['depth']) }));
}

export async function categoryTreeDrizzle(rootId: number): Promise<CategoryNode[]> {
  const [rows] = (await db.execute(sql`
    WITH RECURSIVE tree AS (
      SELECT id, name, 0 AS depth FROM categories WHERE id = ${rootId}
      UNION ALL
      SELECT c.id, c.name, t.depth + 1 FROM categories c JOIN tree t ON c.parent_id = t.id
    )
    SELECT id, name, depth FROM tree ORDER BY depth, name`)) as unknown as [Record<string, unknown>[], unknown];
  return rows.map((r) => ({ id: Number(r['id']), name: String(r['name']), depth: Number(r['depth']) }));
}
