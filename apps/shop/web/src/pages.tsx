import {
  Badge, Button, CategoryNav, CategoryPage, EmptyState, OrderHistory, PageHeader, Panel, ProductDetail, ProductGrid,
  Skeleton, formatCents, type CategoryNode,
} from '@dc/ui';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ApiError, api, type Order } from './api';
import { useAuth } from './auth';

const goto = (hash: string) => { window.location.hash = hash; };
const errorText = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : String(e));
const field = 'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm';

function Notice({ tone, children }: { tone: 'error' | 'ok'; children: ReactNode }) {
  const cls = tone === 'error' ? 'border-rose-200 bg-rose-50 text-rose-900' : 'border-emerald-200 bg-emerald-50 text-emerald-900';
  return <div className={`rounded-xl border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

function RequireLogin({ children }: { children: ReactNode }) {
  const { customer, ready } = useAuth();
  if (!ready) return <Skeleton />;
  if (!customer) {
    return (
      <EmptyState text="Please log in to continue." />
    );
  }
  return <>{children}</>;
}

// ---------------------------------------------------------------------------------------------- Shop
type Category = { id: number; name: string; parentId: number | null };
type ProductSummary = { id: number; name: string; categoryId: number; minPriceCents: number; inStock: number };
type ProductPageData = { items: ProductSummary[]; nextCursor: number | null };

/** Depth-first order of the category tree, with an "All products" entry first. */
function toNodes(cats: Category[]): CategoryNode[] {
  const out: CategoryNode[] = [{ id: 0, name: 'All products', depth: 0 }];
  const walk = (parent: number | null, depth: number) => {
    for (const c of cats.filter((x) => x.parentId === parent)) {
      out.push({ id: c.id, name: c.name, depth });
      walk(c.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

export function ShopPage() {
  const [nodes, setNodes] = useState<CategoryNode[]>([]);
  const [categoryId, setCategoryId] = useState(0);
  const [qDraft, setQDraft] = useState('');
  const [q, setQ] = useState('');
  const [items, setItems] = useState<ProductSummary[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { api<Category[]>('GET', '/categories').then((c) => setNodes(toNodes(c))).catch(() => undefined); }, []);

  const load = useCallback(async (next: number | null, replace: boolean) => {
    setLoading(true);
    setError(null);
    const qs = new URLSearchParams({ limit: '12' });
    if (next !== null) qs.set('cursor', String(next));
    if (categoryId) qs.set('categoryId', String(categoryId));
    if (q) qs.set('q', q);
    try {
      const page = await api<ProductPageData>('GET', `/products?${qs}`);
      setItems((prev) => (replace ? page.items : [...prev, ...page.items]));
      setCursor(page.nextCursor);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [categoryId, q]);

  useEffect(() => { void load(null, true); }, [load]);

  const toolbar = (
    <form className="flex gap-3" onSubmit={(e: FormEvent) => { e.preventDefault(); setQ(qDraft.trim()); }}>
      <input className={field} placeholder="Search products…" value={qDraft} onChange={(e) => setQDraft(e.target.value)} />
      <Button type="submit">Search</Button>
    </form>
  );

  return (
    <CategoryPage
      title="Shop"
      blurb="Browse the catalog. Products load 12 at a time with keyset pagination."
      sidebarTitle="Categories"
      sidebar={<CategoryNav nodes={nodes} activeId={categoryId} onSelect={setCategoryId} />}
      toolbar={toolbar}
    >
      {error && <Notice tone="error">{error}</Notice>}
      {items.length === 0 && loading && <Skeleton />}
      {items.length === 0 && !loading && !error && <EmptyState text="No products match." />}
      <ProductGrid
        items={items.map((p) => ({
          key: p.id, name: p.name, subtitle: 'From', priceCents: p.minPriceCents, href: `#/product/${p.id}`,
          badge: p.inStock === 0 ? <Badge tone="red">Sold out</Badge> : undefined,
        }))}
      />
      <div className="mt-8 flex justify-center">
        {cursor !== null && (
          <Button variant="outline" disabled={loading} onClick={() => load(cursor, false)}>{loading ? 'Loading…' : 'Load more'}</Button>
        )}
      </div>
    </CategoryPage>
  );
}

// ---------------------------------------------------------------------------------------------- Product
type ProductData = {
  id: number; name: string; description: string | null;
  variants: { id: number; sku: string; name: string; priceCents: number; stock: number }[];
};

export function ProductPage({ id }: { id: number }) {
  const { customer, addToCart } = useAuth();
  const [product, setProduct] = useState<ProductData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setProduct(null);
    api<ProductData>('GET', `/products/${id}`).then(setProduct).catch((e) => setError(errorText(e)));
  }, [id]);

  const onAdd = async (variantId: number) => {
    if (!customer) return goto('#/login');
    setError(null);
    try { await addToCart(variantId); setAdded(true); } catch (e) { setError(errorText(e)); }
  };

  if (error && !product) return <Notice tone="error">{error}</Notice>;
  if (!product) return <Skeleton className="h-96" />;
  return (
    <div className="space-y-6">
      <a href="#/" className="text-sm text-stone-500 hover:text-stone-900">← Back to shop</a>
      <ProductDetail name={product.name} description={product.description ?? undefined} variants={product.variants} onAdd={onAdd} />
      {error && <Notice tone="error">{error}</Notice>}
      {added && <Notice tone="ok">Added to your cart. <a className="underline" href="#/cart">View cart</a></Notice>}
      {!customer && <p className="text-sm text-stone-500">You'll be asked to log in when you add something to your cart.</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- Cart + checkout
export function CartPage() {
  const { cart, setQuantity, removeFromCart, refreshCart } = useAuth();
  const [card, setCard] = useState('4242 4242 4242 4242');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One idempotency key per checkout attempt: a retry after a network failure can't create a second order.
  const idemKey = useRef(crypto.randomUUID());

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try { await fn(); } catch (e) { setError(errorText(e)); }
  };

  const placeOrder = async () => {
    setBusy(true);
    setError(null);
    try {
      await api('POST', '/checkout', { cardNumber: card }, { 'idempotency-key': idemKey.current });
      idemKey.current = crypto.randomUUID();
      await refreshCart();
      goto('#/orders');
    } catch (e) {
      setError(errorText(e));
      await refreshCart().catch(() => undefined); // show current stock after a failed attempt
    } finally {
      setBusy(false);
    }
  };

  return (
    <RequireLogin>
      <PageHeader title="Your cart" />
      {cart.items.length === 0 ? (
        <EmptyState text="Your cart is empty." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <Panel>
            <ul className="divide-y divide-stone-100">
              {cart.items.map((i) => (
                <li key={i.variantId} className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <a href={`#/product/${i.productId}`} className="font-medium hover:underline">{i.productName}</a>
                    <p className="text-xs text-stone-500">{i.variantName} · {i.sku} · {formatCents(i.priceCents)}</p>
                    {i.quantity > i.stock && <p className="text-xs text-rose-600">Only {i.stock} in stock</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" className="px-2.5" disabled={i.quantity <= 1} onClick={() => run(() => setQuantity(i.variantId, i.quantity - 1))}>−</Button>
                    <span className="w-6 text-center tabular-nums">{i.quantity}</span>
                    <Button variant="outline" className="px-2.5" disabled={i.quantity >= 99} onClick={() => run(() => setQuantity(i.variantId, i.quantity + 1))}>+</Button>
                    <Button variant="ghost" onClick={() => run(() => removeFromCart(i.variantId))}>Remove</Button>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Checkout">
            <div className="flex items-center justify-between text-lg font-semibold">
              <span>Total</span><span>{formatCents(cart.totalCents)}</span>
            </div>
            <label className="mt-4 block text-xs font-medium text-stone-500">Card number</label>
            <input className={`${field} mt-1`} value={card} onChange={(e) => setCard(e.target.value)} />
            <p className="mt-1 text-xs text-stone-400">Demo gateway: 4242… succeeds, 4000 0000 0000 0002 is declined.</p>
            <Button className="mt-4 w-full" disabled={busy} onClick={placeOrder}>{busy ? 'Placing order…' : 'Place order'}</Button>
            {error && <div className="mt-4"><Notice tone="error">{error}</Notice></div>}
          </Panel>
        </div>
      )}
    </RequireLogin>
  );
}

// ---------------------------------------------------------------------------------------------- Orders
export function OrdersPage() {
  const { customer } = useAuth();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!customer) return;
    api<Order[]>('GET', '/orders').then(setOrders).catch((e) => setError(errorText(e)));
  }, [customer]);

  return (
    <RequireLogin>
      <PageHeader title="Your orders" />
      {error && <Notice tone="error">{error}</Notice>}
      {!orders && !error && <Skeleton />}
      {orders && orders.length === 0 && <EmptyState text="No orders yet. Add something to your cart and check out." />}
      {orders && orders.length > 0 && (
        <OrderHistory
          orders={orders.map((o) => ({
            id: o.id, status: `${o.status} · ${formatCents(o.totalCents)}`,
            lines: o.items.map((i) => ({ sku: `${i.productName} (${i.sku})`, quantity: i.quantity, priceCents: i.unitPriceCents })),
          }))}
        />
      )}
    </RequireLogin>
  );
}

// ---------------------------------------------------------------------------------------------- Login / register
export function LoginPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await (mode === 'login' ? login(email, password) : register(email, name, password));
      goto('#/');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm">
      <PageHeader title={mode === 'login' ? 'Log in' : 'Create account'} />
      <form onSubmit={submit} className="space-y-3">
        {mode === 'register' && <input className={field} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />}
        <input className={field} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={field} type="password" placeholder="Password (8+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" className="w-full" disabled={busy}>{mode === 'login' ? 'Log in' : 'Create account'}</Button>
        {error && <Notice tone="error">{error}</Notice>}
      </form>
      <div className="mt-4 flex items-center justify-between text-sm text-stone-500">
        <button className="underline" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
        </button>
        {mode === 'login' && (
          <button className="underline" onClick={() => { setEmail('ada@example.com'); setPassword('password123'); }}>Use demo account</button>
        )}
      </div>
    </div>
  );
}
