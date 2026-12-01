import express, { type NextFunction, type Request, type Response } from 'express';
import { authenticate, login, logout, register, type PublicCustomer } from './services/auth';
import { addItem, getCart, removeItem, setQuantity } from './services/cart';
import { getProduct, listCategories, listProducts } from './services/catalog';
import { checkout, getOrder, listOrders } from './services/checkout';
import { HttpError } from './errors';

const intParam = (v: unknown, name = 'id'): number => {
  const n = Number(v);
  if (!Number.isInteger(n)) throw new HttpError(400, 'bad_param', `Invalid ${name}`);
  return n;
};
const optInt = (v: unknown) => (v === undefined || v === '' ? undefined : intParam(v, 'number'));
const bearer = (req: Request) => {
  const h = req.headers.authorization;
  return h?.startsWith('Bearer ') ? h.slice(7) : undefined;
};
const customerOf = (res: Response) => res.locals['customer'] as PublicCustomer;

async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const customer = await authenticate(bearer(req));
  if (!customer) return next(new HttpError(401, 'unauthorized', 'Please log in first'));
  res.locals['customer'] = customer;
  next();
}

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => void res.json({ ok: true }));

  // ---- auth ----
  app.post('/api/auth/register', async (req, res) => void res.status(201).json(await register(req.body ?? {})));
  app.post('/api/auth/login', async (req, res) => void res.json(await login(req.body ?? {})));
  app.post('/api/auth/logout', requireAuth, async (req, res) => {
    await logout(bearer(req)!);
    res.status(204).end();
  });
  app.get('/api/me', requireAuth, (_req, res) => void res.json(customerOf(res)));

  // ---- catalog (public) ----
  app.get('/api/categories', async (_req, res) => void res.json(await listCategories()));
  app.get('/api/products', async (req, res) => {
    res.json(
      await listProducts({
        limit: optInt(req.query['limit']),
        cursor: optInt(req.query['cursor']) ?? null,
        categoryId: optInt(req.query['categoryId']),
        q: typeof req.query['q'] === 'string' ? req.query['q'] : undefined,
      }),
    );
  });
  app.get('/api/products/:id', async (req, res) => void res.json(await getProduct(intParam(req.params.id))));

  // ---- cart ----
  app.get('/api/cart', requireAuth, async (_req, res) => void res.json(await getCart(customerOf(res).id)));
  app.post('/api/cart/items', requireAuth, async (req, res) => {
    res.json(await addItem(customerOf(res).id, intParam(req.body?.variantId, 'variantId'), req.body?.quantity ?? 1));
  });
  app.patch('/api/cart/items/:variantId', requireAuth, async (req, res) => {
    res.json(await setQuantity(customerOf(res).id, intParam(req.params.variantId, 'variantId'), Number(req.body?.quantity)));
  });
  app.delete('/api/cart/items/:variantId', requireAuth, async (req, res) => {
    res.json(await removeItem(customerOf(res).id, intParam(req.params.variantId, 'variantId')));
  });

  // ---- checkout & orders ----
  app.post('/api/checkout', requireAuth, async (req, res) => {
    const result = await checkout(customerOf(res).id, {
      idempotencyKey: req.header('idempotency-key') ?? undefined,
      cardNumber: typeof req.body?.cardNumber === 'string' ? req.body.cardNumber : undefined,
    });
    res.status(result.replayed ? 200 : 201).json(result);
  });
  app.get('/api/orders', requireAuth, async (_req, res) => void res.json(await listOrders(customerOf(res).id)));
  app.get('/api/orders/:id', requireAuth, async (req, res) => {
    res.json(await getOrder(customerOf(res).id, intParam(req.params.id)));
  });

  // ---- errors ----
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return void res.status(err.status).json({ error: err.code, message: err.message });
    if (err instanceof SyntaxError) return void res.status(400).json({ error: 'bad_json', message: 'Malformed JSON body' });
    console.error(err);
    res.status(500).json({ error: 'internal', message: 'Something went wrong' });
  });
  return app;
}
