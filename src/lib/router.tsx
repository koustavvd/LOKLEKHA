import {
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

interface RouterContextValue {
  pathname: string;
  navigate: (to: string, options?: {replace?: boolean}) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function normalizePath(path: string): string {
  const clean = path.split('#')[0].split('?')[0] || '/';
  if (clean.length > 1 && clean.endsWith('/')) return clean.slice(0, -1);
  return clean;
}

export function RouterProvider({children}: {children: ReactNode}) {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/',
  );

  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, options?: {replace?: boolean}) => {
    const nextPath = normalizePath(to);
    const queryIdx = to.indexOf('?');
    const search = queryIdx !== -1 ? to.slice(queryIdx).split('#')[0] : '';
    const fullUrl = `${nextPath}${search}`;
    const currentFull = `${normalizePath(window.location.pathname)}${window.location.search}`;
    if (fullUrl === currentFull) {
      window.scrollTo({top: 0, behavior: 'smooth'});
      return;
    }
    if (options?.replace) {
      window.history.replaceState(null, '', fullUrl);
    } else {
      window.history.pushState(null, '', fullUrl);
    }
    setPathname(nextPath);
    window.scrollTo({top: 0, behavior: 'instant' as ScrollBehavior});
  }, []);

  const value = useMemo(() => ({pathname, navigate}), [pathname, navigate]);

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider');
  return ctx;
}

export function isRouteActive(current: string, target: string, exact = false): boolean {
  const c = normalizePath(current);
  const t = normalizePath(target);
  if (exact || t === '/') return c === t;
  return c === t || c.startsWith(`${t}/`);
}

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  replace?: boolean;
}

export function Link({to, replace, onClick, children, ...rest}: LinkProps) {
  const {navigate} = useRouter();

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.altKey ||
      e.ctrlKey ||
      e.shiftKey ||
      rest.target === '_blank'
    ) {
      return;
    }
    e.preventDefault();
    navigate(to, {replace});
  };

  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
