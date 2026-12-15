import {
  Children,
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
  type ReactNode,
} from 'react';

interface SectionProps {
  id: string;
  label: string;
  description?: string;
  disabled?: boolean;
  children: ReactNode;
  active?: boolean;
  controlId?: string;
  panelId?: string;
}

export function WorkspaceSection({
  id,
  children,
  active = true,
  controlId,
  panelId,
}: SectionProps) {
  return (
    <section id={panelId} aria-labelledby={controlId} data-workspace-section={id} hidden={!active}>
      {children}
    </section>
  );
}

export function WorkspaceSections({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value?: string;
  onChange?: (id: string) => void;
  children: ReactNode;
}) {
  const sections = Children.toArray(children) as ReactElement<SectionProps>[];
  const [selected, setSelected] = useState(sections[0]?.props.id);
  const prefix = useId();
  const current = value ?? selected;
  const active =
    sections.find((section) => section.props.id === current && !section.props.disabled) ??
    sections.find((section) => !section.props.disabled);

  const railRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    pillStartX: number;
    pillStartY: number;
    dragging: boolean;
    hoverId: string;
  } | null>(null);
  const justDraggedRef = useRef(false);

  const select = useCallback(
    (id: string) => {
      if (sections.find((section) => section.props.id === id)?.props.disabled) return;
      setSelected(id);
      onChange?.(id);
    },
    [onChange, sections],
  );

  const syncPill = useCallback(() => {
    const rail = railRef.current;
    const pill = pillRef.current;
    if (!rail || !pill || !active?.props.id) return;
    const btn = rail.querySelector<HTMLButtonElement>(`button[data-section-id="${active.props.id}"]`);
    if (!btn) return;
    pill.style.setProperty('--tab-x', `${btn.offsetLeft}px`);
    pill.style.setProperty('--tab-y', `${btn.offsetTop}px`);
    pill.style.setProperty('--tab-w', `${btn.offsetWidth}px`);
    pill.style.setProperty('--tab-h', `${btn.offsetHeight}px`);
    pill.style.setProperty('--tab-sx', '1');
    pill.style.setProperty('--tab-sy', '1');
    pill.style.opacity = '1';
  }, [active?.props.id]);

  useLayoutEffect(() => {
    syncPill();
  }, [syncPill, sections.length]);

  useEffect(() => {
    window.addEventListener('resize', syncPill);
    return () => window.removeEventListener('resize', syncPill);
  }, [syncPill]);

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0 || !active?.props.id) return;
    const rail = railRef.current;
    const pill = pillRef.current;
    if (!rail || !pill) return;
    const btn = rail.querySelector<HTMLButtonElement>(`button[data-section-id="${active.props.id}"]`);
    if (!btn) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      pillStartX: btn.offsetLeft,
      pillStartY: btn.offsetTop,
      dragging: false,
      hoverId: active.props.id,
    };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLElement>) {
    const state = dragRef.current;
    const rail = railRef.current;
    const pill = pillRef.current;
    if (!state || !rail || !pill || state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    const vx = event.clientX - state.lastX;
    const vy = event.clientY - state.lastY;
    state.lastX = event.clientX;
    state.lastY = event.clientY;
    if (!state.dragging && Math.hypot(dx, dy) > 5) {
      state.dragging = true;
      pill.dataset.dragging = 'true';
      rail.setPointerCapture(event.pointerId);
    }
    if (!state.dragging) return;
    const buttons = [...rail.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    if (!buttons.length) return;
    const minX = Math.min(...buttons.map((b) => b.offsetLeft));
    const maxX = Math.max(...buttons.map((b) => b.offsetLeft + b.offsetWidth)) - pill.offsetWidth;
    const minY = Math.min(...buttons.map((b) => b.offsetTop));
    const maxY = Math.max(...buttons.map((b) => b.offsetTop));
    const x = Math.max(minX, Math.min(Math.max(minX, maxX), state.pillStartX + dx));
    const y = Math.max(minY, Math.min(maxY, state.pillStartY + dy));
    const velX = Math.min(1, Math.abs(vx) / 14);
    const velY = Math.min(1, Math.abs(vy) / 14);
    pill.style.setProperty('--tab-x', `${x.toFixed(1)}px`);
    pill.style.setProperty('--tab-y', `${y.toFixed(1)}px`);
    pill.style.setProperty('--tab-sx', (1.04 + velX * 0.14 - velY * 0.05).toFixed(3));
    pill.style.setProperty('--tab-sy', (1.04 + velY * 0.14 - velX * 0.05).toFixed(3));
    const cx = x + pill.offsetWidth / 2;
    const cy = y + pill.offsetHeight / 2;
    let best = buttons[0];
    let bestDist = Infinity;
    for (const b of buttons) {
      const dist = Math.hypot(
        b.offsetLeft + b.offsetWidth / 2 - cx,
        b.offsetTop + b.offsetHeight / 2 - cy,
      );
      if (dist < bestDist) {
        bestDist = dist;
        best = b;
      }
      delete b.dataset.dropTarget;
    }
    best.dataset.dropTarget = 'true';
    state.hoverId = best.dataset.sectionId || active?.props.id || '';
  }

  function onPointerUp(event: ReactPointerEvent<HTMLElement>) {
    const state = dragRef.current;
    const rail = railRef.current;
    const pill = pillRef.current;
    if (!state || !rail || !pill || state.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (rail.hasPointerCapture(event.pointerId)) rail.releasePointerCapture(event.pointerId);
    delete pill.dataset.dragging;
    rail.querySelectorAll<HTMLButtonElement>('button').forEach((b) => delete b.dataset.dropTarget);
    if (state.dragging) {
      justDraggedRef.current = true;
      window.setTimeout(() => {
        justDraggedRef.current = false;
      }, 120);
      if (state.hoverId && state.hoverId !== active?.props.id) select(state.hoverId);
      else syncPill();
    }
  }

  return (
    <div className="workspace-sections">
      <nav
        ref={railRef}
        className="section-navigation"
        aria-label={label}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div ref={pillRef} className="tabs-liquid-pill" aria-hidden="true" />
        {sections.map(({ props }) => (
          <button
            key={props.id}
            type="button"
            data-section-id={props.id}
            data-guide={`section-${props.id}`}
            disabled={props.disabled}
            aria-disabled={props.disabled || undefined}
            id={`${prefix}-${props.id}-control`}
            aria-controls={`${prefix}-${props.id}-panel`}
            aria-current={active?.props.id === props.id ? 'page' : undefined}
            onClick={() => {
              if (justDraggedRef.current) return;
              select(props.id);
            }}
          >
            {props.label}
          </button>
        ))}
      </nav>
      {active?.props.description && (
        <p className="section-description">{active.props.description}</p>
      )}
      {sections.map((section) =>
        cloneElement(section, {
          key: section.props.id,
          active: active?.props.id === section.props.id,
          controlId: `${prefix}-${section.props.id}-control`,
          panelId: `${prefix}-${section.props.id}-panel`,
        }),
      )}
    </div>
  );
}
