import { useLayoutEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { CONTENT_SCROLL_ID, scrollContentToTop } from '../lib/contentScroll';
import { Brand, TabBar } from './AppShell';

export function Layout({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { pathname, search } = useLocation();

  useLayoutEffect(() => {
    scrollContentToTop();
  }, [pathname, search]);

  const skipLink = <a className="skip-link" href={`#${CONTENT_SCROLL_ID}`}>Aller au contenu</a>;

  if (!session) {
    return (
      <div className="app-stage min-h-dvh pt-[env(safe-area-inset-top)]">
        {skipLink}
        <header className="app-gutter border-b border-line">
          <div className="wrap mx-auto flex min-h-16 max-w-[72rem] items-center">
            <Brand />
          </div>
        </header>
        <main id={CONTENT_SCROLL_ID} tabIndex={-1} className="app-gutter">{children}</main>
      </div>
    );
  }

  return (
    <div className="app-stage app-shell grid h-screen grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] pt-[env(safe-area-inset-top)] supports-[height:100dvh]:h-dvh md:grid-cols-[13rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)]">
      {skipLink}
      <header className="app-gutter col-start-1 row-start-1 flex min-h-14 items-center border-b border-line md:hidden">
        <Link to="/" className="inline-flex min-h-11 items-center" aria-label="Fin, accueil"><Brand /></Link>
      </header>
      <aside className="app-rail">
        <div className="hidden px-3 pb-6 pt-5 md:block">
          <Link to="/" className="inline-flex min-h-11 items-center" aria-label="Fin, accueil"><Brand /></Link>
        </div>
        <TabBar />
      </aside>
      <main
        id={CONTENT_SCROLL_ID}
        tabIndex={0}
        className="app-content relative col-start-1 row-span-2 row-start-2 min-w-0 overflow-y-auto overscroll-y-contain focus-visible:outline-offset-[-3px] md:col-start-2 md:row-span-1 md:row-start-1"
      >
        <div className="app-gutter mx-auto w-full max-w-[73rem]">
          <div className={`app-page${pathname === '/' ? ' app-page-wide' : ''}`}>{children}</div>
        </div>
      </main>
    </div>
  );
}
