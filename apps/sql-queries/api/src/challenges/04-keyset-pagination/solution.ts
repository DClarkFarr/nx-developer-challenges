import { variants } from '@dc/db-core';
import { asc, gt } from 'drizzle-orm';
import type { RowDataPacket } from 'mysql2/promise';
import { db, pool } from '../../db';
import type { Page, PageArgs, VariantItem } from './challenge';

const toPage = (rows: VariantItem[], limit: number): Page => {
  const items = rows.slice(0, limit);
  return { items, nextCursor: rows.length > limit ? items[items.length - 1].id : null };
};

export async function listVariantsPageRaw({ limit, cursor }: PageArgs): Promise<Page> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT id, sku, price_cents AS priceCents FROM variants WHERE id > ? ORDER BY id ASC LIMIT ?',
    [cursor ?? 0, limit + 1],
  );
  return toPage(rows as VariantItem[], limit);
}

export async function listVariantsPageDrizzle({ limit, cursor }: PageArgs): Promise<Page> {
  const rows = await db
    .select({ id: variants.id, sku: variants.sku, priceCents: variants.priceCents })
    .from(variants)
    .where(gt(variants.id, cursor ?? 0))
    .orderBy(asc(variants.id))
    .limit(limit + 1);
  return toPage(rows, limit);
}
