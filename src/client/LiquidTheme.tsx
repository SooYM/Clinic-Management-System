import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

type Appearance = 'system' | 'light' | 'dark';

declare global {
  interface Window {
    clinicTheme?: { setPreference: (value: Appearance) => void };
    __clinic2DragBound?: boolean;
  }
}

const THEME_STORAGE_KEY = 'clinic2.theme.preference';

let themeListenerBound = false;

function applyThemePreference(next: Appearance) {
  if (typeof document === 'undefined') return;
  const pref: Appearance = next === 'light' || next === 'dark' ? next : 'system';
  try {
    if (pref === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Ignore storage failures in restricted contexts.
  }
  document.documentElement.dataset.appearance = pref;
  const dark =
    pref === 'dark' ||
    (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  window.dispatchEvent(new Event('clinic-appearance-change'));
}

export function initThemePreference() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  let pref: Appearance = 'system';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') pref = saved;
  } catch {
    // Ignore storage failures.
  }
  document.documentElement.dataset.appearance = pref;
  const dark =
    pref === 'dark' ||
    (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  window.clinicTheme = { setPreference: applyThemePreference };
  if (!themeListenerBound) {
    themeListenerBound = true;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener?.('change', () => {
      if ((document.documentElement.dataset.appearance || 'system') === 'system') {
        applyThemePreference('system');
      }
    });
  }
}

export function setThemePreference(next: Appearance) {
  applyThemePreference(next);
}

function getAppearance(): Appearance {
  if (typeof document === 'undefined') return 'system';
  const value = document.documentElement.dataset.appearance;
  return value === 'light' || value === 'dark' ? value : 'system';
}

function isDarkResolved(mode: Appearance): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

/**
 * DELTA rubber-band drag physics on buttons + rAF-throttled per-card
 * cursor specular light reflection (--glint-x / --glint-y).
 */
export function ensureLiquidDragPhysics() {
  if (typeof window === 'undefined' || window.__clinic2DragBound) return;
  window.__clinic2DragBound = true;

  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let active: HTMLElement | null = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  const dragSelector =
    'button:not(.liquid-toggle):not(.text-button):not(.back-to-top):not(.drawer-backdrop):not(.field-action-btn):not([role="tab"]), .button';

  window.addEventListener(
    'pointerdown',
    (event) => {
      if (reduced() || event.button !== 0) return;
      const target = (event.target as HTMLElement | null)?.closest(
        dragSelector,
      ) as HTMLElement | null;
      if (
        !target ||
        target.closest('.section-navigation') ||
        target.closest('.mobile-bottom') ||
        (target as HTMLButtonElement).disabled
      ) {
        return;
      }
      active = target;
      startX = lastX = event.clientX;
      startY = lastY = event.clientY;
      target.dataset.dragging = 'true';
    },
    { passive: true },
  );

  window.addEventListener(
    'pointermove',
    (event) => {
      if (!active) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      const vx = event.clientX - lastX;
      const vy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;

      const maxDrag = 11;
      const tx = maxDrag * Math.tanh(dx / (maxDrag * 2.2));
      const ty = maxDrag * Math.tanh(dy / (maxDrag * 2.2));
      const deltaX = Math.min(1, Math.abs(vx) / 14);
      const deltaY = Math.min(1, Math.abs(vy) / 14);
      const sx = 1.04 + deltaX * 0.13 - deltaY * 0.06;
      const sy = 1.04 + deltaY * 0.13 - deltaX * 0.06;

      active.style.setProperty('--drag-x', `${tx.toFixed(2)}px`);
      active.style.setProperty('--drag-y', `${ty.toFixed(2)}px`);
      active.style.setProperty('--drag-sx', sx.toFixed(3));
      active.style.setProperty('--drag-sy', sy.toFixed(3));
    },
    { passive: true },
  );

  const release = () => {
    if (!active) return;
    const el = active;
    active = null;
    delete el.dataset.dragging;
    el.style.removeProperty('--drag-x');
    el.style.removeProperty('--drag-y');
    el.style.removeProperty('--drag-sx');
    el.style.removeProperty('--drag-sy');
  };

  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });

  const glintSelector =
    '.panel, .auth-card, .page-title, .queue-summary > div, .section-navigation, button:not(.secondary):not(.text-button):not(.liquid-toggle):not(.icon-button):not(.field-action-btn)';
  let lastGlint: HTMLElement | null = null;
  let glintRaf = 0;
  let gx = 0;
  let gy = 0;
  let gTarget: EventTarget | null = null;

  const clearGlint = () => {
    if (lastGlint) {
      delete lastGlint.dataset.glint;
      lastGlint = null;
    }
  };

  window.addEventListener(
    'pointermove',
    (event) => {
      if (reduced() || event.pointerType === 'touch') return;
      gx = event.clientX;
      gy = event.clientY;
      gTarget = event.target;
      if (glintRaf) return;
      glintRaf = requestAnimationFrame(() => {
        glintRaf = 0;
        const hit = (gTarget as HTMLElement | null)?.closest?.(
          glintSelector,
        ) as HTMLElement | null;
        if (lastGlint && lastGlint !== hit) delete lastGlint.dataset.glint;
        lastGlint = hit;
        if (hit) {
          const r = hit.getBoundingClientRect();
          hit.dataset.glint = 'true';
          hit.style.setProperty('--glint-x', `${(gx - r.left).toFixed(1)}px`);
          hit.style.setProperty('--glint-y', `${(gy - r.top).toFixed(1)}px`);
        }
      });
    },
    { passive: true },
  );

  document.addEventListener('pointerleave', clearGlint, { passive: true });
  window.addEventListener('blur', clearGlint, { passive: true });
}

export function LiquidThemeSwitch() {
  const [dark, setDark] = useState(() => isDarkResolved(getAppearance()));
  const [complete, setComplete] = useState<number>(() => (isDarkResolved(getAppearance()) ? 100 : 0));
  const [active, setActive] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [delta, setDelta] = useState(0);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    lastX: number;
    pressTime: number;
    dragging: boolean;
    dragBounds: number;
    startComplete: number;
    current: number;
  } | null>(null);

  useEffect(() => {
    ensureLiquidDragPhysics();
    const sync = () => {
      const resolved = isDarkResolved(getAppearance());
      setDark(resolved);
      setComplete(resolved ? 100 : 0);
    };
    window.addEventListener('clinic-appearance-change', sync);
    return () => window.removeEventListener('clinic-appearance-change', sync);
  }, []);

  function commit(nextDark: boolean) {
    setDark(nextDark);
    setComplete(nextDark ? 100 : 0);
    setDelta(0);
    setThemePreference(nextDark ? 'dark' : 'light');
    window.setTimeout(() => {
      setActive(false);
      setPressed(false);
    }, 140);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = event.currentTarget.getBoundingClientRect();
    const startComplete = dark ? 100 : 0;
    const dragBounds = dark
      ? rect.left - event.clientX
      : rect.left + rect.width - event.clientX;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      lastX: event.clientX,
      pressTime: Date.now(),
      dragging: false,
      dragBounds: dragBounds || rect.width,
      startComplete,
      current: startComplete,
    };
    setActive(true);
    setPressed(true);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const state = dragRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    const vx = event.clientX - state.lastX;
    state.lastX = event.clientX;
    if (Math.abs(dx) > 4) state.dragging = true;
    if (!state.dragging) return;
    const ratio = dark
      ? (dx - state.dragBounds) / (0 - state.dragBounds)
      : dx / state.dragBounds;
    const clamped = Math.max(0, Math.min(100, ratio * 100));
    state.current = clamped;
    setComplete(clamped);
    setDelta(Math.min(Math.abs(vx), 12));
  }

  function onPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const state = dragRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const quick = Date.now() - state.pressTime <= 160 || !state.dragging;
    commit(quick ? !dark : state.current >= 50);
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setActive(true);
      setPressed(true);
      commit(!dark);
    }
  }

  const toggleStyle = { '--complete': complete, '--delta': delta } as CSSProperties;

  return (
    <div className="theme-control-wrap">
      <button
        type="button"
        role="switch"
        className="liquid-toggle"
        aria-label={dark ? 'Dark mode (switch to light)' : 'Light mode (switch to dark)'}
        aria-checked={dark}
        data-active={active ? 'true' : 'false'}
        data-pressed={pressed ? 'true' : 'false'}
        title={dark ? 'Dark mode — tap or drag for Light' : 'Light mode — tap or drag for Dark'}
        style={toggleStyle}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <span className="liquid-track" aria-hidden="true">
          <svg
            className="liquid-icon liquid-icon-sun"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
          </svg>
          <svg
            className="liquid-icon liquid-icon-moon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        </span>
        <span className="liquid-thumb" aria-hidden="true">
          {dark ? (
            <svg
              className="liquid-thumb-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          ) : (
            <svg
              className="liquid-thumb-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
            </svg>
          )}
        </span>
      </button>
    </div>
  );
}

const scrollMemory = new Map<string, number>();

export function ScrollBackToTop({ page }: { page: string }) {
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const saved = scrollMemory.get(page) ?? 0;
    window.scrollTo({ top: saved, behavior: 'auto' });
  }, [page]);

  useEffect(() => {
    const update = () => {
      const y = window.scrollY;
      scrollMemory.set(page, y);
      setShowTop(y > 240);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [page]);

  return (
    <button
      type="button"
      className={'back-to-top' + (showTop ? ' visible' : '')}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={showTop ? 0 : -1}
      onClick={() => {
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      }}
    >
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 19V5M5 12l7-7 7 7" />
      </svg>
    </button>
  );
}

export function ImageLightbox() {
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const img = (event.target as HTMLElement | null)?.closest(
        '.evidence-frame img, .photo-preview img, img[data-lightbox="true"]',
      ) as HTMLImageElement | null;
      if (!img || !img.src || img.hidden) return;
      event.preventDefault();
      event.stopPropagation();
      setZoom({ src: img.currentSrc || img.src, alt: img.alt || 'Enlarged preview' });
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setZoom(null);
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!zoom) return null;
  return (
    <div
      className="image-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Enlarged image"
      onClick={() => setZoom(null)}
    >
      <button
        type="button"
        className="image-lightbox-close"
        aria-label="Close image"
        onClick={() => setZoom(null)}
      >
        ✕
      </button>
      <img src={zoom.src} alt={zoom.alt} onClick={(e) => e.stopPropagation()} />
    </div>
  );
}
