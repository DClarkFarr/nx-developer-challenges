export { recentOrdersWithStatusRaw, recentOrdersWithStatusDrizzle } from './challenge';

// equality column first, then the range/sort column
export const indexes: string[] = ['CREATE INDEX idx_orders_status_created ON orders (status, created_at)'];
