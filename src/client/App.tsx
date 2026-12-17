import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  lazy,
  Suspense,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Activity,
  CalendarDays,
  Users,
  ClipboardList,
  Pill,
  CreditCard,
  LogOut,
  Menu,
  X,
  HeartPulse,
  Eye,
  EyeOff,
  LayoutDashboard,
  BookOpen,
} from 'lucide-react';
import { api, ApiError, isDemo } from './api';
import {
  ErrorNotice,
  Field,
  Loading,
  MutationForm,
  ResourceState,
  RoleContext,
  ModuleContext,
  Empty,
  formText,
  useResource,
} from './components';
import { type Reference, type User } from './types';
import { QueueDisplay, VerifyCertificate } from './pages/Public';
import { GuidedTour, startTour, tourNames } from './GuidedTour';
import { ConfirmationProvider, useConfirm } from './Confirmation';
import {
  LiquidThemeSwitch,
  ScrollBackToTop,
  ImageLightbox,
  ensureLiquidDragPhysics,
} from './LiquidTheme';
import { applyLogoBrandPalette } from './logo-palette';
const Account = lazy(() => import('./pages/Account'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Guide = lazy(() => import('./pages/Guide'));
const Admin = lazy(() => import('./pages/Admin'));
const Queue = lazy(() => import('./pages/Queue'));
const Patients = lazy(() => import('./pages/Patients'));
const Appointments = lazy(() => import('./pages/Appointments'));
const Clinical = lazy(() => import('./pages/Clinical'));
const Inventory = lazy(() => import('./pages/Inventory'));
const Billing = lazy(() => import('./pages/Billing'));
const PublicRegistration = lazy(() => import('./PublicRegistration'));
const navigation = [
  { id: 'queue', label: 'Clinic overview', icon: Activity },
  { id: 'patients', label: 'Patients', icon: Users },
  { id: 'appointments', label: 'Appointments', icon: CalendarDays },
  { id: 'clinical', label: 'Clinical workspace', icon: ClipboardList },
  { id: 'inventory', label: 'Dispensary', icon: Pill },
  { id: 'billing', label: 'Billing & payments', icon: CreditCard },
];
interface Bootstrap {
  user: User;
  branches: Reference[];
  rooms: Reference[];
  practitioners: Reference[];
  modules: string[];
  tenant: { id: number; tenantNumber?: number; name: string; logoDataUrl?: string | null };
}
interface ClinicBranding {
  name: string;
  logoDataUrl?: string | null;
}
function ClinicBrand({ name, logoDataUrl }: ClinicBranding) {
  return (
    <>
      {logoDataUrl ? (
        <img className="brand-logo" src={logoDataUrl} alt={`${name} logo`} />
      ) : (
        <HeartPulse size={27} aria-hidden="true" />
      )}
      <strong className="brand-name">{name}</strong>
    </>
  );
}
function Login({
  onLogin,
  sessionError,
}: {
  onLogin: (user: User) => void;
  sessionError?: string;
}) {
  const [branding, setBranding] = useState<ClinicBranding>({ name: 'Clinic' });
  const [showPassword, setShowPassword] = useState(false);
  useEffect(() => {
    if (!isDemo) return;
    const controller = new AbortController();
    api
      .get<ClinicBranding>('/public/branding', controller.signal)
      .then(setBranding)
      .catch(() => {});
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (branding.logoDataUrl) applyLogoBrandPalette(branding.logoDataUrl);
  }, [branding.logoDataUrl]);
  const marqueeText = `${branding.name} · CLINIC · `;
  return (
    <main className="auth-stage">
      <div className="auth-marquee" aria-hidden="true">
        <div className="auth-marquee-track">
          <span>{marqueeText.repeat(4)}</span>
          <span>{marqueeText.repeat(4)}</span>
        </div>
      </div>
      <section className="auth-card" aria-labelledby="login-heading">
        <header className="auth-card-head">
          <div className={`brand clinic-brand auth-brand ${branding.logoDataUrl ? 'logo-brand' : ''}`}>
            <ClinicBrand {...branding} />
          </div>
          <LiquidThemeSwitch />
        </header>
        <div className="auth-card-body">
          <h1 id="login-heading">Sign in</h1>
          {sessionError && <ErrorNotice>{sessionError}</ErrorNotice>}
          {isDemo && (
            <p className="demo-credentials">
              Demo accounts: admin@example.test, gp@example.test, reception@example.test,
              nurse@example.test, therapist@example.test or cashier@example.test. Password:{' '}
              <strong>demo</strong>. Use sample data only.
            </p>
          )}
          <MutationForm
            label="Sign in"
            busyLabel="Signing in…"
            submitClassName="btn-prominent"
            onSubmit={async (f) => {
              const result = await api.post<{ user: User }>('/auth/login', {
                email: formText(f, 'email'),
                password: formText(f, 'password'),
              });
              api.setBranch(result.user.branchId);
              onLogin(result.user);
            }}
          >
            <div className="floating-field">
              <input
                id="login-email"
                name="email"
                type="email"
                placeholder=" "
                autoComplete="username"
                required
                autoFocus
              />
              <label htmlFor="login-email">Email address</label>
            </div>
            <div className="floating-field has-action">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder=" "
                autoComplete="current-password"
                required
              />
              <label htmlFor="login-password">Password</label>
              <button
                type="button"
                className="field-action-btn"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                title={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? (
                  <EyeOff size={18} aria-hidden="true" />
                ) : (
                  <Eye size={18} aria-hidden="true" />
                )}
              </button>
            </div>
          </MutationForm>
          <p className="login-help">Need access? Contact your clinic administrator.</p>
        </div>
      </section>
    </main>
  );
}
function Workspace({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [page, setPage] = useState(
    location.hash.slice(1) || (user.role === 'ADMIN' ? 'dashboard' : 'queue'),
  );
  const [mobileNav, setMobileNav] = useState(false);
  const [error, setError] = useState('');
  const bootstrap = useResource<Bootstrap>('/bootstrap');
  const [activeBranch, setActiveBranch] = useState(user.branchId);
  const [branchRevision, setBranchRevision] = useState(0);
  const [tour, setTour] = useState<string>();
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const navDragRef = useRef<{
    pointerId: number;
    startY: number;
    lastY: number;
    pillStartTop: number;
    dragging: boolean;
    hoverHref: string;
  } | null>(null);
  const navJustDraggedRef = useRef(false);

  useEffect(() => {
    ensureLiquidDragPhysics();
  }, []);
  useEffect(() => {
    if (!bootstrap.data) return;
    applyLogoBrandPalette(bootstrap.data.tenant.logoDataUrl);
  }, [bootstrap.data?.tenant.logoDataUrl]);
  const homePage =
    user.role === 'ADMIN'
      ? 'dashboard'
      : navigation.find((entry) => bootstrap.data?.modules.includes(entry.id))?.id || 'account';
  useEffect(() => {
    const refreshAccess = () => {
      if (document.visibilityState === 'visible') bootstrap.refresh();
    };
    const timer = window.setInterval(refreshAccess, 15000);
    window.addEventListener('focus', refreshAccess);
    document.addEventListener('visibilitychange', refreshAccess);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshAccess);
      document.removeEventListener('visibilitychange', refreshAccess);
    };
  }, []);
  const closeTour = () => {
    setTour(undefined);
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>('[data-guide="start-current-tour"]')?.focus(),
    );
  };
  useEffect(() => {
    const launch = (event: Event) => {
      const next = (event as CustomEvent<string>).detail;
      if (
        !tourNames[next] ||
        !(
          next === 'workflow' ||
          bootstrap.data?.modules.includes(next) ||
          next === 'account' ||
          ((next === 'admin' || next === 'dashboard') && user.role === 'ADMIN')
        )
      )
        return;
      const targetPage = next === 'workflow' ? (bootstrap.data?.modules.includes('queue') ? 'queue' : homePage) : next;
      setTour(next);
      setPage(targetPage);
      setMobileNav(false);
      location.hash = targetPage;
    };
    window.addEventListener('clinic:start-tour', launch);
    return () => window.removeEventListener('clinic:start-tour', launch);
  }, [bootstrap.data, user.role, homePage]);
  useEffect(() => {
    if (
      tour &&
      tour !== 'workflow' &&
      (tour !== page ||
        !(
          bootstrap.data?.modules.includes(tour) ||
          tour === 'account' ||
          ((tour === 'admin' || tour === 'dashboard') && user.role === 'ADMIN')
        ))
    )
      setTour(undefined);
  }, [page, tour, bootstrap.data, user.role]);
  useEffect(() => {
    if (bootstrap.data && (!location.hash || location.hash === '#main')) setPage(homePage);
  }, [bootstrap.data, homePage]);
  useEffect(() => {
    function hash() {
      const next = location.hash.slice(1);
      if (next === 'main') return;
      setPage(next || homePage);
      setMobileNav(false);
    }
    window.addEventListener('hashchange', hash);
    return () => window.removeEventListener('hashchange', hash);
  }, [homePage]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        bootstrap.data?.modules.includes('patients') &&
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k'
      ) {
        e.preventDefault();
        location.hash = 'patients';
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [bootstrap.data]);
  const references = {
    rooms: bootstrap.data?.rooms || [],
    practitioners: bootstrap.data?.practitioners || [],
  };
  const branch = bootstrap.data?.branches.find((b) => b.id === activeBranch);
  const modules = bootstrap.data?.modules || [];
  const allowedNavigation = navigation.filter((n) => modules.includes(n.id));
  const mobilePinned = allowedNavigation.slice(0, 3);
  const activeMobIdx = mobileNav
    ? 3
    : (() => {
        const i = mobilePinned.findIndex((m) => m.id === page);
        return i >= 0 ? i : 3;
      })();

  const syncNavPill = useCallback(() => {
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!nav || !pill) return;
    const activeLink = nav.querySelector<HTMLAnchorElement>('a.active');
    if (!activeLink || activeLink.offsetHeight === 0) {
      pill.style.opacity = '0';
      return;
    }
    pill.style.setProperty('--pill-y', `${activeLink.offsetTop}px`);
    pill.style.setProperty('--pill-h', `${activeLink.offsetHeight}px`);
    pill.style.setProperty('--pill-sx', '1');
    pill.style.setProperty('--pill-sy', '1');
    pill.style.opacity = '1';
  }, []);

  useLayoutEffect(() => {
    syncNavPill();
  }, [syncNavPill, page, mobileNav, allowedNavigation.length]);

  useEffect(() => {
    window.addEventListener('resize', syncNavPill);
    return () => window.removeEventListener('resize', syncNavPill);
  }, [syncNavPill]);

  function onNavPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    const link = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a');
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!link || !nav || !pill) return;
    const activeLink = nav.querySelector<HTMLAnchorElement>('a.active') || link;
    navDragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      pillStartTop: activeLink.offsetHeight > 0 ? activeLink.offsetTop : link.offsetTop,
      dragging: false,
      hoverHref: link.getAttribute('href') || `#${page}`,
    };
  }

  function onNavPointerMove(event: ReactPointerEvent<HTMLElement>) {
    const state = navDragRef.current;
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!state || !nav || !pill || state.pointerId !== event.pointerId) return;
    const dy = event.clientY - state.startY;
    const vy = event.clientY - state.lastY;
    state.lastY = event.clientY;
    if (!state.dragging && Math.abs(dy) > 5) {
      state.dragging = true;
      nav.dataset.navDragging = 'true';
      pill.dataset.dragging = 'true';
      pill.style.opacity = '1';
      nav.setPointerCapture(event.pointerId);
    }
    if (!state.dragging) return;
    const links = [...nav.querySelectorAll<HTMLAnchorElement>('a')].filter(
      (a) => a.offsetHeight > 0,
    );
    if (!links.length) return;
    const minTop = links[0].offsetTop;
    const maxTop = links[links.length - 1].offsetTop;
    const y = Math.max(minTop, Math.min(maxTop, state.pillStartTop + dy));
    const vel = Math.min(1, Math.abs(vy) / 14);
    pill.style.setProperty('--pill-y', `${y.toFixed(1)}px`);
    pill.style.setProperty('--pill-sx', (1.02 - vel * 0.04).toFixed(3));
    pill.style.setProperty('--pill-sy', (1.06 + vel * 0.16).toFixed(3));
    const center = y + pill.offsetHeight / 2;
    let best = links[0];
    let bestDist = Infinity;
    for (const a of links) {
      const dist = Math.abs(a.offsetTop + a.offsetHeight / 2 - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = a;
      }
      delete a.dataset.dropTarget;
    }
    best.dataset.dropTarget = 'true';
    state.hoverHref = best.getAttribute('href') || `#${page}`;
  }

  function onNavPointerUp(event: ReactPointerEvent<HTMLElement>) {
    const state = navDragRef.current;
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!state || !nav || !pill || state.pointerId !== event.pointerId) return;
    navDragRef.current = null;
    if (nav.hasPointerCapture(event.pointerId)) nav.releasePointerCapture(event.pointerId);
    delete nav.dataset.navDragging;
    delete pill.dataset.dragging;
    nav.querySelectorAll<HTMLAnchorElement>('a').forEach((a) => delete a.dataset.dropTarget);
    if (state.dragging) {
      navJustDraggedRef.current = true;
      window.setTimeout(() => {
        navJustDraggedRef.current = false;
      }, 120);
      setMobileNav(false);
      if (state.hoverHref && state.hoverHref !== `#${page}`) {
        location.hash = state.hoverHref.replace(/^#/, '');
      } else {
        syncNavPill();
      }
    }
  }
  const permittedPage =
    page === 'account' ||
    page === 'guide' ||
    ((page === 'admin' || page === 'dashboard') && user.role === 'ADMIN') ||
    allowedNavigation.some((n) => n.id === page);
  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Skip to main content
      </a>
      <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
        <a
          href={`#${homePage}`}
          className={`brand clinic-brand ${bootstrap.data?.tenant.logoDataUrl ? 'logo-brand' : ''}`}
        >
          <ClinicBrand
            name={bootstrap.data?.tenant.name || 'Clinic'}
            logoDataUrl={bootstrap.data?.tenant.logoDataUrl}
          />
        </a>
        <button
          className="mobile-close icon-button secondary"
          aria-label="Close navigation"
          onClick={() => setMobileNav(false)}
        >
          <X size={20} />
        </button>
        {(bootstrap.data?.branches.length ?? 0) > 1 && (
          <div className="branch-label">
            <span>Workspace</span>
            <select
              aria-label="Active branch"
              value={activeBranch}
              onChange={(e) => {
                api.setBranch(Number(e.target.value));
                setTour(undefined);
                setActiveBranch(Number(e.target.value));
                setBranchRevision((v) => v + 1);
                bootstrap.refresh();
              }}
            >
              {bootstrap.data?.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <nav
          ref={navRef}
          aria-label="Main navigation"
          onDragStart={(e) => e.preventDefault()}
          onPointerDown={onNavPointerDown}
          onPointerMove={onNavPointerMove}
          onPointerUp={onNavPointerUp}
          onPointerCancel={onNavPointerUp}
          onClick={(e) => {
            if (navJustDraggedRef.current) e.preventDefault();
          }}
        >
          <div ref={pillRef} className="nav-liquid-pill" aria-hidden="true" />
          {user.role === 'ADMIN' && (
            <a
              href="#dashboard"
              draggable={false}
              className={page === 'dashboard' ? 'active' : ''}
              aria-current={page === 'dashboard' ? 'page' : undefined}
            >
              <LayoutDashboard size={19} />
              Dashboard
            </a>
          )}
          {allowedNavigation.map((n) => (
            <a
              href={`#${n.id}`}
              key={n.id}
              draggable={false}
              className={page === n.id ? 'active' : ''}
              aria-current={page === n.id ? 'page' : undefined}
            >
              <n.icon size={19} />
              {n.label}
            </a>
          ))}
          {user.role === 'ADMIN' && (
            <a href="#admin" draggable={false} className={page === 'admin' ? 'active' : ''}>
              <Users size={19} />
              Administration
            </a>
          )}
          <a
            href="#guide"
            draggable={false}
            className={page === 'guide' ? 'active' : ''}
            aria-current={page === 'guide' ? 'page' : undefined}
          >
            <BookOpen size={19} />
            User manual
          </a>
          <a href="#account" draggable={false} className={page === 'account' ? 'active' : ''}>
            <LogOut size={19} />
            Account security
          </a>
        </nav>
        <div className="sidebar-bottom">
          <div className="avatar">{(user.name || user.email || 'S').slice(0, 1).toUpperCase()}</div>
          <div>
            <strong>{user.name || user.email}</strong>
            <small>
              {user.role === 'DOCTOR' ? 'GP' : user.role?.toLowerCase().replaceAll('_', ' ')}
            </small>
          </div>
          <button
            className="icon-button"
            aria-label="Sign out"
            onClick={async () => {
              try {
                await api.post('/auth/logout');
                api.setBranch(undefined);
                history.replaceState(null, '', location.pathname + location.search);
                onLogout();
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button
            className="mobile-menu icon-button secondary"
            aria-label="Open navigation"
            aria-expanded={mobileNav}
            onClick={() => setMobileNav(true)}
          >
            <Menu size={22} />
          </button>
          <span>
            {navigation.find((n) => n.id === page)?.label ||
              (page === 'dashboard'
                ? 'Dashboard'
                : page === 'admin'
                  ? 'Administration'
                  : page === 'guide'
                    ? 'User manual'
                    : page === 'account'
                      ? 'Account security'
                      : 'Clinic workspace')}
          </span>
          <div>
            {page !== 'guide' && (
              <a className="button secondary guide-launch" href="#guide">
                User manual
              </a>
            )}
            {permittedPage && tourNames[page] && (
              <button
                data-guide="start-current-tour"
                className="secondary guide-launch"
                onClick={() => startTour(page)}
              >
                Page guide
              </button>
            )}
            <LiquidThemeSwitch />
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {error && <ErrorNotice>{error}</ErrorNotice>}
          <ResourceState {...bootstrap}>
            <ModuleContext.Provider value={modules}>
              <RoleContext.Provider value={user.role}>
                <Suspense key={branchRevision} fallback={<Loading />}>
                  {!permittedPage ? (
                    <Empty
                      title="Module access restricted"
                      description="Choose an available module in the sidebar, or ask your administrator to update role access."
                    />
                  ) : page === 'account' ? (
                    <Account />
                  ) : page === 'guide' ? (
                    <Guide />
                  ) : page === 'dashboard' && user.role === 'ADMIN' ? (
                    <Dashboard />
                  ) : page === 'admin' && user.role === 'ADMIN' ? (
                    <Admin
                      isSuperAdmin={bootstrap.data?.user.isSuperAdmin === true}
                      branches={bootstrap.data?.branches || []}
                      onBranchCreated={bootstrap.refresh}
                    />
                  ) : page === 'patients' ? (
                    <Patients />
                  ) : page === 'appointments' ? (
                    <Appointments {...references} />
                  ) : page === 'clinical' ? (
                    <Clinical practitionerId={user.id} />
                  ) : page === 'inventory' ? (
                    <Inventory />
                  ) : page === 'billing' ? (
                    <Billing practitioners={references.practitioners} />
                  ) : (
                    <Queue {...references} />
                  )}
                </Suspense>
              </RoleContext.Provider>
            </ModuleContext.Provider>
          </ResourceState>
        </main>
        <footer className="workspace-footer">
          Patient records are confidential. Access and changes are audited.
        </footer>
      </div>
      {tour && <GuidedTour key={tour} module={tour} role={user.role} onClose={closeTour} />}
      <nav className="mobile-bottom" aria-label="Mobile navigation">
        <div
          className="mobile-bottom-pill"
          aria-hidden="true"
          style={{
            width: 'calc((100% - 24px) / 4)',
            transform: `translate3d(calc(6px + ${activeMobIdx} * (100% + 4px)), 0, 0)`,
          }}
        />
        {mobilePinned.map((n) => (
          <a
            key={n.id}
            href={`#${n.id}`}
            className={!mobileNav && page === n.id ? 'active' : ''}
            onClick={() => setMobileNav(false)}
          >
            <n.icon size={18} />
            <span>{n.label.split(' ')[0]}</span>
          </a>
        ))}
        <button
          type="button"
          className={mobileNav ? 'active' : ''}
          onClick={() => setMobileNav((v) => !v)}
        >
          <Menu size={18} />
          <span>Menu</span>
        </button>
      </nav>
      <ScrollBackToTop page={page} />
      <ImageLightbox />
    </div>
  );
}
function ClinicApp() {
  const [user, setUser] = useState<User>();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    api
      .get<{ user: User }>('/auth/me')
      .then((r) => setUser(r.user))
      .catch((e) => {
        if (!(e instanceof ApiError && e.status === 401)) setError(e.message);
      })
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    const expired = () => {
      setUser(undefined);
      setError('Your session ended. Sign in again to continue.');
    };
    window.addEventListener('clinic:session-expired', expired);
    return () => window.removeEventListener('clinic:session-expired', expired);
  }, []);
  if (!ready)
    return (
      <main className="boot-loading">
        <Loading />
      </main>
    );
  return user ? (
    <Workspace user={user} onLogout={() => setUser(undefined)} />
  ) : (
    <Login onLogin={setUser} sessionError={error} />
  );
}
function Application() {
  const confirm = useConfirm();
  const content =
    location.pathname === '/display' ? (
      <QueueDisplay />
    ) : location.pathname === '/register' ? (
      <Suspense fallback={<Loading />}>
        <PublicRegistration />
      </Suspense>
    ) : location.pathname.startsWith('/verify') ? (
      <VerifyCertificate />
    ) : (
      <ClinicApp />
    );
  return isDemo ? (
    <div className="demo-app">
      <div className="demo-banner" role="note">
        <span>
          <strong>Browser demo</strong> — sample data only, resets when tab closes.
        </span>
        <button
          className="secondary"
          onClick={async () => {
            if (
              await confirm({
                title: 'Reset demo?',
                message: 'Discard changes in this demo session and reload the sample data.',
                confirmLabel: 'Reset demo',
              })
            )
              await api.resetDemo();
          }}
        >
          Reset demo
        </button>
      </div>
      {content}
    </div>
  ) : (
    content
  );
}
export default function App() {
  return (
    <ConfirmationProvider>
      <Application />
    </ConfirmationProvider>
  );
}
