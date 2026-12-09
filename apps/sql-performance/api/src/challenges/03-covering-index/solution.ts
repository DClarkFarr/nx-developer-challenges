export { topSpendersSinceRaw, topSpendersSinceDrizzle } from './challenge';

export const indexes: string[] = ['CREATE INDEX idx_orders_covering ON orders (created_at, customer_id, total_cents)'];
