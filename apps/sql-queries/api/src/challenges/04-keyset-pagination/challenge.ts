import { todo } from '@dc/challenge-kit';
// import { db, pool } from '../../db';
// import { variants } from '@dc/db-core';
// import { asc, gt } from 'drizzle-orm';

export type VariantItem = { id: number; sku: string; priceCents: number };
export type PageArgs = { limit: number; cursor: number | null };
export type Page = { items: VariantItem[]; nextCursor: number | null };

export async function listVariantsPageRaw(_args: PageArgs): Promise<Page> {
  return todo('04 listVariantsPageRaw');
}

export async function listVariantsPageDrizzle(_args: PageArgs): Promise<Page> {
  return todo('04 listVariantsPageDrizzle');
}
