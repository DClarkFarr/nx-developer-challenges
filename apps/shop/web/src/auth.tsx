import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, tokenStore, type Cart, type Customer } from './api';

const EMPTY_CART: Cart = { items: [], totalCents: 0 };

type Ctx = {
  customer: Customer | null;
  ready: boolean;
  cart: Cart;
  cartCount: number;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, name: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  addToCart: (variantId: number, quantity?: number) => Promise<void>;
  setQuantity: (variantId: number, quantity: number) => Promise<void>;
  removeFromCart: (variantId: number) => Promise<void>;
  refreshCart: () => Promise<void>;
};

const AuthContext = createContext<Ctx | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [ready, setReady] = useState(false);

  const refreshCart = useCallback(async () => {
    setCart(await api<Cart>('GET', '/cart'));
  }, []);

  // Restore the session from the stored token on first load.
  useEffect(() => {
    (async () => {
      if (tokenStore.get()) {
        try {
          setCustomer(await api<Customer>('GET', '/me'));
          await refreshCart();
        } catch {
          tokenStore.set(null);
        }
      }
      setReady(true);
    })();
  }, [refreshCart]);

  const startSession = useCallback(async (p: Promise<{ token: string; customer: Customer }>) => {
    const { token, customer: c } = await p;
    tokenStore.set(token);
    setCustomer(c);
    await refreshCart();
  }, [refreshCart]);

  const value = useMemo<Ctx>(() => ({
    customer, ready, cart,
    cartCount: cart.items.reduce((n, i) => n + i.quantity, 0),
    login: (email, password) => startSession(api('POST', '/auth/login', { email, password })),
    register: (email, name, password) => startSession(api('POST', '/auth/register', { email, name, password })),
    logout: async () => {
      try { await api('POST', '/auth/logout'); } finally {
        tokenStore.set(null);
        setCustomer(null);
        setCart(EMPTY_CART);
      }
    },
    addToCart: async (variantId, quantity = 1) => setCart(await api<Cart>('POST', '/cart/items', { variantId, quantity })),
    setQuantity: async (variantId, quantity) => setCart(await api<Cart>('PATCH', `/cart/items/${variantId}`, { quantity })),
    removeFromCart: async (variantId) => setCart(await api<Cart>('DELETE', `/cart/items/${variantId}`)),
    refreshCart,
  }), [customer, ready, cart, startSession, refreshCart]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
