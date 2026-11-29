import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { animate, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Locale } from '@/i18n';
import type { galleryDemoCopy } from '@/i18n/gallery-demo-copy';

type Props = {
  count: number;
  months?: readonly string[];
  selectedIndex: number;
  locale: Locale;
  reduced: boolean;
  copy: (typeof galleryDemoCopy)['it'];
  onSelect: (index: number) => void;
};

export default function GalleryMonthTimeline({ count, months, selectedIndex, locale, reduced, copy, onSelect }: Props) {
  const rail = useRef<HTMLDivElement>(null);
  const positioned = useRef(false);
  const scrolling = useRef<ReturnType<typeof animate> | null>(null);
  const scrollGoal = useRef(0);
  const controlsTimer = useRef<number>();
  const touchInput = useRef(false);
  const suppressClick = useRef(false);
  const drag = useRef<{ id: number; x: number; scroll: number; lastX: number; time: number; velocity: number; moved: boolean } | null>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  const [controlsActive, setControlsActive] = useState(false);
  const [pill, setPill] = useState({ x: 0, width: 0, animate: false });
  const scrollTo = useCallback((left: number, smooth = true) => {
    const viewport = rail.current;
    if (!viewport) return;
    scrolling.current?.stop();
    const target = Math.max(0, Math.min(left, viewport.scrollWidth - viewport.clientWidth));
    scrollGoal.current = target;
    if (reduced || !smooth) { scrolling.current = null; viewport.scrollLeft = target; return; }
    scrolling.current = animate(viewport.scrollLeft, target, {
      duration: .26, ease: [.22, 1, .36, 1],
      onUpdate: value => { viewport.scrollLeft = value; },
      onComplete: () => { scrolling.current = null; },
    });
  }, [reduced]);
  useEffect(() => () => {
    scrolling.current?.stop();
    window.clearTimeout(controlsTimer.current);
  }, []);

  const showTouchControls = () => {
    setControlsActive(true);
    window.clearTimeout(controlsTimer.current);
    controlsTimer.current = window.setTimeout(() => setControlsActive(false), 1600);
  };

  useLayoutEffect(() => {
    const viewport = rail.current;
    if (!viewport) return;
    const updateEdges = () => {
      const start = viewport.scrollLeft <= 1;
      const end = viewport.scrollLeft >= viewport.scrollWidth - viewport.clientWidth - 1;
      setEdges(previous => previous.start === start && previous.end === end ? previous : { start, end });
    };
    const position = (smooth: boolean) => {
      const active = viewport.querySelector<HTMLButtonElement>('[aria-current="date"]');
      if (!active) return;
      const width = Math.min(132, active.offsetWidth - 8);
      setPill({ x: active.offsetLeft + (active.offsetWidth - width) / 2, width, animate: smooth });
      const centered = active.offsetLeft - (viewport.clientWidth - active.offsetWidth) / 2;
      scrollTo(Math.round(centered / active.offsetWidth) * active.offsetWidth, smooth);
      updateEdges();
    };
    position(positioned.current);
    positioned.current = true;
    let observedWidth = viewport.clientWidth;
    const resize = new ResizeObserver(() => {
      if (observedWidth === viewport.clientWidth) return;
      observedWidth = viewport.clientWidth;
      position(false);
    });
    resize.observe(viewport);
    viewport.addEventListener('scroll', updateEdges, { passive: true });
    // Keep ordinary page scrolling available once the month rail reaches either end.
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) { scrolling.current?.stop(); scrolling.current = null; return; }
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1);
      if (!delta || (delta < 0 && viewport.scrollLeft <= 1) ||
        (delta > 0 && viewport.scrollLeft >= viewport.scrollWidth - viewport.clientWidth - 1)) return;
      event.preventDefault();
      scrollTo((scrolling.current ? scrollGoal.current : viewport.scrollLeft) + delta, Math.abs(delta) >= 50);
    };
    viewport.addEventListener('wheel', wheel, { passive: false });
    return () => {
      resize.disconnect();
      viewport.removeEventListener('scroll', updateEdges);
      viewport.removeEventListener('wheel', wheel);
    };
  }, [selectedIndex, count, months, locale, scrollTo]);

  const step = (direction: number) => {
    const viewport = rail.current;
    const month = viewport?.querySelector('button');
    if (viewport && month) scrollTo((scrolling.current ? scrollGoal.current : viewport.scrollLeft) + direction * month.clientWidth);
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = drag.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    drag.current = null;
    delete event.currentTarget.dataset.dragging;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (gesture.moved && !reduced && event.type === 'pointerup' && performance.now() - gesture.time < 80) {
      scrollTo(event.currentTarget.scrollLeft - gesture.velocity * 140);
    }
  };

  return <nav className="winner-timeline" aria-label={copy.winnerMonths} data-controls-active={controlsActive}
    onPointerDownCapture={event => {
      touchInput.current = event.pointerType !== 'mouse';
      if (touchInput.current) showTouchControls();
    }} onPointerMoveCapture={event => {
      if (touchInput.current && event.buttons) showTouchControls();
    }} onPointerUpCapture={() => {
      if (touchInput.current) showTouchControls();
    }} onScrollCapture={() => {
      if (touchInput.current) showTouchControls();
    }}
    style={{ '--timeline-visible-months': Math.min(6, months ? count : count + 1) } as CSSProperties}>
    <button type="button" className="timeline-step" aria-label={copy.earlierMonths} disabled={edges.start} onClick={() => step(-1)}><ArrowLeft /></button>
    <div className="winner-months" ref={rail} onDragStart={event => event.preventDefault()} onPointerDown={event => {
      suppressClick.current = false;
      scrolling.current?.stop();
      scrolling.current = null;
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      drag.current = { id: event.pointerId, x: event.clientX, scroll: event.currentTarget.scrollLeft,
        lastX: event.clientX, time: performance.now(), velocity: 0, moved: false };
    }} onPointerMove={event => {
      const gesture = drag.current;
      if (!gesture || gesture.id !== event.pointerId) return;
      if (!event.buttons) { endDrag(event); return; }
      const dx = event.clientX - gesture.x;
      if (!gesture.moved && Math.abs(dx) < 5) return;
      if (!gesture.moved) {
        gesture.moved = true;
        suppressClick.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.dataset.dragging = 'true';
      }
      event.preventDefault();
      const now = performance.now();
      gesture.velocity = Math.max(-2, Math.min(2, (event.clientX - gesture.lastX) / Math.max(1, now - gesture.time)));
      gesture.lastX = event.clientX;
      gesture.time = now;
      event.currentTarget.scrollLeft = gesture.scroll - dx;
    }} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag} onClickCapture={event => {
      if (suppressClick.current && event.detail !== 0) { event.preventDefault(); event.stopPropagation(); }
    }}>
      <div className="winner-month-track">
        <motion.span className="winner-month-highlight" aria-hidden="true" initial={false} animate={{ x: pill.x, width: pill.width }}
          transition={{ duration: reduced || !pill.animate ? 0 : .22, ease: [.22, 1, .36, 1] }} />
        {Array.from({ length: months ? count : count + 2 }, (_, position) => {
          const index = count - 1 - position;
          // Published editions supply their real dates; only the private preview uses example months.
          const date = months ? new Date(`${months[index].slice(0, 7)}-01T12:00:00Z`) : new Date(Date.UTC(2026, 10 - index, 1));
          const format = (month: 'short' | 'long') => {
            const value = new Intl.DateTimeFormat(locale, { month, year: 'numeric', timeZone: 'UTC' }).format(date).replace('.', '');
            return value.charAt(0).toUpperCase() + value.slice(1);
          };
          return <button type="button" key={date.toISOString()} aria-current={index === selectedIndex ? 'date' : undefined}
            disabled={index < 0} aria-label={format('long')} onClick={() => onSelect(index)} onKeyDown={event => {
              const next = event.key === 'ArrowLeft' ? index + 1 : event.key === 'ArrowRight' ? index - 1 :
                event.key === 'Home' ? count - 1 : event.key === 'End' ? 0 : null;
              if (next === null) return;
              event.preventDefault();
              if (next < 0 || next >= count) return;
              const buttons = rail.current?.querySelectorAll('button');
              buttons?.[count - 1 - next]?.focus({ preventScroll: true });
              onSelect(next);
            }}><span className="winner-month-label">{format(months && count === 1 ? 'long' : 'short')}</span></button>;
        })}
      </div>
    </div>
    <button type="button" className="timeline-step" aria-label={copy.laterMonths} disabled={edges.end} onClick={() => step(1)}><ArrowRight /></button>
  </nav>;
}
