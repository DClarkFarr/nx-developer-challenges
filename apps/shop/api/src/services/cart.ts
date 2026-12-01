import { cartItems, carts, products, variants } from '@dc/db-core';
import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { HttpError } from '../errors';

export type CartItem = {
  variantId: number; sku: string; variantName: string; productId: number; productName: string;
  priceCents: number; stock: number; quantity: number;
};
export type CartView = { items: CartItem[]; totalCents: number };

async function cartIdFor(customerId: number): Promise<number> {
  // one cart per customer (unique customer_id); safe under concurrent first requests
  await db.insert(carts).values({ customerId }).onDuplicateKeyUpdate({ set: { customerId: sql`customer_id` } });
  const [row] = await db.select({ id: carts.id }).from(carts).where(eq(carts.customerId, customerId));
  return row.id;
}

export async function getCart(customerId: number): Promise<CartView> {
  const cartId = await cartIdFor(customerId);
  const items = await db
    .select({
      variantId: variants.id, sku: variants.sku, variantName: variants.name, productId: products.id,
      productName: products.name, priceCents: variants.priceCents, stock: variants.stock, quantity: cartItems.quantity,
    })
    .from(cartItems)
    .innerJoin(variants, eq(variants.id, cartItems.variantId))
    .innerJoin(products, eq(products.id, variants.productId))
    .where(eq(cartItems.cartId, cartId))
    .orderBy(asc(cartItems.id));
  return { items, totalCents: items.reduce((s, i) => s + i.priceCents * i.quantity, 0) };
}

const checkQuantity = (q: number) => {
  if (!Number.isInteger(q) || q < 1 || q > 99) throw new HttpError(400, 'invalid_quantity', 'Quantity must be a whole number from 1 to 99');
};

/** Adds `quantity` of a variant (incrementing if already in the cart) with an atomic upsert. */
export async function addItem(customerId: number, variantId: number, quantity = 1): Promise<CartView> {
  checkQuantity(quantity);
  const [v] = await db.select({ id: variants.id }).from(variants).where(eq(variants.id, variantId));
  if (!v) throw new HttpError(404, 'variant_not_found', 'Variant not found');
  const cartId = await cartIdFor(customerId);
  await db
    .insert(cartItems)
    .values({ cartId, variantId, quantity })
    .onDuplicateKeyUpdate({ set: { quantity: sql`LEAST(${cartItems.quantity} + ${quantity}, 99)` } });
  return getCart(customerId);
}

export async function setQuantity(customerId: number, variantId: number, quantity: number): Promise<CartView> {
  if (quantity === 0) return removeItem(customerId, variantId);
  checkQuantity(quantity);
  const cartId = await cartIdFor(customerId);
  const [res] = await db.update(cartItems).set({ quantity }).where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)));
  if (res.affectedRows === 0) throw new HttpError(404, 'not_in_cart', 'That item is not in your cart');
  return getCart(customerId);
}

export async function removeItem(customerId: number, variantId: number): Promise<CartView> {
  const cartId = await cartIdFor(customerId);
  await db.delete(cartItems).where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)));
  return getCart(customerId);
}
