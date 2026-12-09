export { ordersPlacedBetweenRaw, ordersPlacedBetweenDrizzle } from './challenge';

export const indexes: string[] = ['CREATE INDEX idx_orders_created_at ON orders (created_at)'];
