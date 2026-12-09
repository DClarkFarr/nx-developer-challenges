import { logs } from '@dc/db-core';
import { and, desc, eq, gte, lt, sql } from 'drizzle-orm';
import { nextDay, type Ctx } from '../../perf';

/** TODO: at most TWO indexes, names starting `idx_`, that make BOTH queries below fast. */
export const indexes: string[] = [
  // 'CREATE INDEX idx_… ON logs (…)',
];

export type TimelineEntry = { id: number; action: string; createdAt: string };
export type ActionCount = { action: string; total: number };

/** A. The `limit` newest log entries for one entity. */
export async function entityTimelineRaw(ctx: Ctx, entityType: string, entityId: number, limit: number): Promise<TimelineEntry[]> {
  return ctx.query<TimelineEntry>(
    `SELECT id, action, created_at AS createdAt FROM logs
      WHERE entity_type = ? AND entity_id = ? ORDER BY created_at DESC LIMIT ?`,
    [entityType, entityId, limit],
  );
}

export async function entityTimelineDrizzle(ctx: Ctx, entityType: string, entityId: number, limit: number): Promise<TimelineEntry[]> {
  return ctx.db
    .select({ id: logs.id, action: logs.action, createdAt: logs.createdAt })
    .from(logs)
    .where(and(eq(logs.entityType, entityType), eq(logs.entityId, entityId)))
    .orderBy(desc(logs.createdAt))
    .limit(limit);
}

/** B. How many logs of each action did this entity type produce on `day` (YYYY-MM-DD)? */
export async function activityOnDayRaw(ctx: Ctx, entityType: string, day: string): Promise<ActionCount[]> {
  return ctx.query<ActionCount>(
    `SELECT action, COUNT(*) AS total FROM logs
      WHERE entity_type = ? AND created_at >= ? AND created_at < ?
      GROUP BY action ORDER BY action`,
    [entityType, `${day} 00:00:00`, `${nextDay(day)} 00:00:00`],
  );
}

export async function activityOnDayDrizzle(ctx: Ctx, entityType: string, day: string): Promise<ActionCount[]> {
  return ctx.db
    .select({ action: logs.action, total: sql<number>`COUNT(*)`.mapWith(Number) })
    .from(logs)
    .where(and(eq(logs.entityType, entityType), gte(logs.createdAt, `${day} 00:00:00`), lt(logs.createdAt, `${nextDay(day)} 00:00:00`)))
    .groupBy(logs.action)
    .orderBy(logs.action);
}
