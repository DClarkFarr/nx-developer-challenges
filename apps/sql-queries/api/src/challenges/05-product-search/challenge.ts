import { todo } from '@dc/challenge-kit';
// import { db, pool } from '../../db';
// import { products, variants } from '@dc/db-core';
// import { and, eq, exists, gte, like, lte, type SQL } from 'drizzle-orm';

export type ProductFilters = {
  q?: string;
  categoryId?: number;
  status?: 'active' | 'draft' | 'archived';
  minPriceCents?: number;
  maxPriceCents?: number;
};
export type ProductHit = { id: number; name: string; status: string };

export async function searchProductsRaw(_f: ProductFilters): Promise<ProductHit[]> {
  return todo('05 searchProductsRaw');
}

export async function searchProductsDrizzle(_f: ProductFilters): Promise<ProductHit[]> {
  return todo('05 searchProductsDrizzle');
}
