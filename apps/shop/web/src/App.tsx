import { AppShell, Button, type NavItem } from '@dc/ui';
import { useEffect, useState } from 'react';
import { useAuth } from './auth';
import { CartPage, LoginPage, OrdersPage, ProductPage, ShopPage } from './pages';

function useHash() {
  const read = () => window.location.hash.replace(/^#\/?/, '');
  const [hash, setHash] = useState(read);
  useEffect(() => {
    const on = () => setHash(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

export function App() {
  const route = useHash();
  const { customer, cartCount, logout } = useAuth();

  const nav: NavItem[] = [
    { href: '#/', label: 'Shop', active: route === '' || route.startsWith('product/') },
    ...(customer ? [{ href: '#/orders', label: 'Orders', active: route === 'orders' }] : []),
  ];

  const actions = (
    <div className="flex items-center gap-2">
      <a href="#/cart" className="rounded-lg px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100">
        Cart{cartCount > 0 && <span className="ml-1.5 rounded-full bg-stone-900 px-2 py-0.5 text-xs text-white">{cartCount}</span>}
      </a>
      {customer ? (
        <>
          <span className="hidden text-sm text-stone-500 sm:inline">{customer.name}</span>
          <Button variant="outline" onClick={() => logout().then(() => { window.location.hash = '#/'; })}>Log out</Button>
        </>
      ) : (
        <Button onClick={() => { window.location.hash = '#/login'; }}>Log in</Button>
      )}
    </div>
  );

  let page;
  if (route.startsWith('product/')) page = <ProductPage id={Number(route.split('/')[1])} />;
  else if (route === 'cart') page = <CartPage />;
  else if (route === 'orders') page = <OrdersPage />;
  else if (route === 'login') page = <LoginPage />;
  else page = <ShopPage />;

  return (
    <AppShell brand="Shop" nav={nav} actions={actions}>
      {page}
    </AppShell>
  );
}
