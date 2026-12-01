import { todo } from '@dc/challenge-kit';
// import { db, pool } from '../../db';
// import { sql } from 'drizzle-orm';

export type CategoryNode = { id: number; name: string; depth: number };

export async function categoryTreeRaw(_rootId: number): Promise<CategoryNode[]> {
  return todo('07 categoryTreeRaw');
}

export async function categoryTreeDrizzle(_rootId: number): Promise<CategoryNode[]> {
  return todo('07 categoryTreeDrizzle');
}
