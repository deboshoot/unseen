import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Award, CalendarDays, Camera, ChevronLeft, ChevronRight, Link2, Music2, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import type { galleryDemoCopy } from '@/i18n/gallery-demo-copy';
import type { musicCopy } from '@/i18n/music-copy';
import { useGalleryTransport, type GalleryPhase } from '@/hooks/useGalleryTransport';
import GalleryTrackProgress from './GalleryTrackProgress';
import chassis from '@/assets/gallery-demo/turntable-chassis.webp';
import tonearm from '@/assets/gallery-demo/turntable-tonearm.webp';
import vinyl from '@/assets/gallery-demo/record-grooves.webp';

type Work = { id: string; title: string; artist: string; image: string; audio?: string };
type Props = {
  works: Work[];
  copy: (typeof galleryDemoCopy)['it'];
  sound: (typeof musicCopy)['it'];
  startIndex: number;
  reduced: boolean;
  detailOpen: boolean;
  onEnableMotion: () => void;
  onShowPhoto: () => void;
  locale: string;
  onOpen: (work: Work, button: HTMLButtonElement) => void;
  onShare: (id: string) => void;
};

// The opening pair follows the red and blue portrait treatment of the reference.
const lighting: Record<string, string> = {
  'demo-1': '#ae3f31', 'demo-2': '#326bb0', 'smoked-glass': '#bf512a',
  reflections: '#df7438', 'night-crossing': '#ce6337', 'grey-tide': '#747e86',
  helix: '#93928e', quiet: '#948c80',
};

function CoverArt({ work, lazy = false }: { work: Work; lazy?: boolean }) {
  return <span className="record-art" data-work={work.id}
    style={{ '--art-color': lighting[work.id] } as CSSProperties}>
    <img src={work.image} alt="" draggable={false} loading={lazy ? 'lazy' : 'eager'} />
  </span>;
}

function FeaturedRecord({ work, phase, reduced, openLabel, winnerLabel, playLabel, wantsPlay, onOpen, onToggle, onCue, onMovementEnd }: {
  work: Work; phase: GalleryPhase; reduced: boolean; openLabel: string; winnerLabel: string; playLabel: string; wantsPlay: boolean;
  onOpen: Props['onOpen']; onToggle: () => void; onCue: (alreadySeated: boolean) => void; onMovementEnd: (phase: string) => void;
}) {
  const deck = useRef<HTMLDivElement>(null);
  const displayed = useRef(false);
  const [artReady, setArtReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    const images = Array.from(deck.current?.querySelectorAll('img') ?? []);
    void Promise.allSettled(images.map(image => image.decode?.())).then(() => {
      if (mounted) setArtReady(true);
    });
    return () => { mounted = false; };
  }, []);
  useLayoutEffect(() => {
    if (!artReady) return;
    if (!reduced) onCue(displayed.current);
    displayed.current = true;
  }, [artReady, reduced, onCue]);

  return <div className="record-deck" ref={deck} data-art-ready={artReady}>
    <button type="button" className="record-jacket" aria-label={openLabel + ' ' + work.title}
      onClick={e => onOpen(work, e.currentTarget)}>
      <AnimatePresence initial={false}>
        <motion.span key={work.id} className="record-jacket-face"
          initial={reduced ? false : { opacity: 0, y: '3%' }} animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .44, ease: [.25,.65,.3,1] }}>
          <CoverArt work={work} />
        </motion.span>
      </AnimatePresence>
      <span className="record-award" aria-hidden="true"><Award />{winnerLabel}</span>
    </button>
    <div className="record-hardware">
      <img className="record-chassis" src={chassis} alt="" draggable={false} width={1536} height={680} />
      <span className="record-contact-shadow" />
      <button type="button" className="record-play-surface" disabled={!work.audio} aria-label={playLabel + ' · ' + work.title}
        aria-pressed={wantsPlay} onClick={onToggle}>
        <span key={work.id} className="record-carriage" aria-hidden="true" onAnimationEnd={event => {
          if (event.target === event.currentTarget && event.animationName === 'gallery-record-' + phase) onMovementEnd(phase);
        }}>
          <span className="record-plane">
            <span className="record-inertia">
              <span className="gallery-demo-disc">
                <img src={vinyl} alt="" draggable={false} width={1254} height={1254} />
                <span className="record-label"><img src={work.image} alt="" draggable={false} /></span>
              </span>
            </span>
            <span className="record-reflection" />
          </span>
        </span>
      </button>
      <span className="record-arm-bearing">
        <img className="record-tonearm" src={tonearm} alt="" draggable={false} width={1054} height={323} />
      </span>
    </div>
  </div>;
}

function Laurel({ mirror = false }: { mirror?: boolean }) {
  return <svg className={`winner-laurel${mirror ? ' is-mirrored' : ''}`} viewBox="0 0 60 120" aria-hidden="true">
    <path d="M49 111C14 94 8 53 30 12" fill="none" stroke="currentColor" strokeWidth="1.8" />
    {[0, 1, 2, 3, 4, 5, 6].map(i => <g key={i} transform={`translate(${24 - Math.sin(i / 6 * Math.PI) * 12 + i * 2.3},${19 + i * 12}) rotate(${-20 - i * 8})`}>
      <path d="M0 3C-12 0-15-10-12-15C-3-12 0-6 0 3ZM1 5C1-7 8-13 14-13C15-4 9 3 1 5Z" fill="currentColor" />
    </g>)}
  </svg>;
}

export default function GalleryMusicRoom({ works, copy, sound, reduced, startIndex, detailOpen, onOpen, onShare, onEnableMotion, onShowPhoto, locale }: Props) {
  const transport = useGalleryTransport(works, startIndex, reduced, sound.audioError);
  const { index, phase, audio, stop, wantsPlay } = transport;
  const work = works[index];
  const [expanded, setExpanded] = useState(false);
  const [monthShift, setMonthShift] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  useEffect(() => { if (detailOpen) stop(); }, [detailOpen, stop]);
  useEffect(() => {
    for (const offset of [-1, 1]) {
      const img = new Image();
      img.src = works[(index + offset + works.length) % works.length].image;
      void img.decode?.().catch(() => {});
    }
  }, [index, works]);
  useEffect(() => { setMonthShift(0); }, [index]);
  const tint = lighting[work.id] ?? '#a77763';
  const open = (item: Work, button: HTMLButtonElement) => { stop(); onOpen(item, button); };
  const showTurntable = () => {
    if (reduced || !stage.current) return;
    const bounds = stage.current.getBoundingClientRect();
    const viewport = document.documentElement.clientHeight;
    const visible = Math.min(bounds.bottom, viewport) - Math.max(bounds.top, 0);
    if (visible < Math.min(bounds.height, viewport) * .7) {
      stage.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };
  const skip = (direction: number, audioOnly = false) => { showTurntable(); transport.skip(direction, audioOnly); };
  // These are dated example exhibits in the private gallery preview.
  const workMonth = (i: number) => new Date(Date.UTC(2026, 10 - i, 1));
  const formatMonth = (date: Date, short = false) => {
    const value = new Intl.DateTimeFormat(locale, { month: short ? 'short' : 'long', year: 'numeric', timeZone: 'UTC' }).format(date).replace('.', '');
    return value.charAt(0).toUpperCase() + value.slice(1);
  };
  const months = Array.from({ length: 8 }, (_, i) => new Date(Date.UTC(2026, 10 - index - 3 + monthShift + i, 1)));
  const previous = works.map((item, i) => ({ item, i })).filter(({ i }) => i > index);
  const playWork = (next: number) => {
    if (next === index) transport.toggle();
    else { transport.select(next); if (!wantsPlay && works[next].audio) transport.toggle(); }
  };
  return <section className="gallery-demo-music listening-room" data-phase={phase} data-wants-play={wantsPlay} aria-label={copy.musicLabel}
    style={{ '--sleeve-tint': tint } as CSSProperties}>
    <div className="listening-atmosphere" aria-hidden="true">
      <AnimatePresence initial={false}>
        <motion.span key={tint} style={{ backgroundColor: tint }} initial={{ opacity: 0 }}
          animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .8, ease: 'easeInOut' }} />
      </AnimatePresence>
    </div>
    <div className="listening-hero">
      <div className="listening-heading">
        <h1>{copy.title}<b aria-hidden="true">.</b><small>{copy.qualifier}</small></h1>
        {reduced && <button type="button" className="record-enable-motion" onClick={onEnableMotion}>{copy.enableMotion}</button>}
      </div>
      <div className="listening-stage" ref={stage} onTouchStart={e => {
        swiped.current = false;
        touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
      }} onTouchCancel={() => { touch.current = null; }} onTouchEnd={e => {
        const start = touch.current;
        touch.current = null;
        if (!start || e.touches.length) return;
        const dx = e.changedTouches[0].clientX - start.x, dy = e.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          swiped.current = true;
          transport.skip(dx < 0 ? 1 : -1);
        }
      }} onClickCapture={e => {
        if (swiped.current) { e.stopPropagation(); swiped.current = false; }
      }}>
        <FeaturedRecord work={work} phase={phase} onMovementEnd={transport.finishMovement} reduced={reduced}
          openLabel={copy.open} winnerLabel={copy.winner} playLabel={wantsPlay ? sound.pause : sound.play} wantsPlay={wantsPlay}
          onOpen={open} onToggle={transport.toggle} onCue={transport.cue} />
      </div>
      <button type="button" className="deck-step deck-back" aria-label={copy.previous} onClick={() => transport.skip(-1)}><ChevronLeft /></button>
      <button type="button" className="deck-step deck-next" aria-label={copy.next} onClick={() => transport.skip(1)}><ChevronRight /></button>
    </div>
    <div className="listening-player">
      <audio ref={audio} src={work.audio || undefined} preload="auto" {...transport.mediaEvents} />
      <button type="button" className="listening-track-info" onClick={e => open(work, e.currentTarget)} aria-label={copy.open + ' ' + work.title}>
        <CoverArt work={work} /><span aria-live="polite" aria-atomic="true"><span key={work.id}><strong>{work.title}</strong><small>{work.artist}</small></span></span>
      </button>
      <button type="button" className="listening-share" aria-label={copy.shareTrack} title={copy.shareTrack}
        onClick={() => onShare(work.id)}><Link2 size={20} strokeWidth={1.65} /></button>
      {work.audio
        ? <GalleryTrackProgress key={work.audio} audio={audio} reduced={reduced} signal={reduced ? null : transport.signal} seekLabel={sound.seek} />
        : <p className="listening-unavailable">{copy.noExcerpt}</p>}
      <div className="listening-controls">
        <button type="button" aria-label={copy.previous} onClick={() => skip(-1, true)}><SkipBack /></button>
        <button type="button" className="listening-play" aria-label={wantsPlay ? sound.pause : sound.play} disabled={!work.audio}
          aria-pressed={wantsPlay} onClick={transport.toggle}>{wantsPlay ? <Pause /> : <Play />}</button>
        <button type="button" aria-label={copy.next} onClick={() => skip(1, true)}><SkipForward /></button>
      </div>
    </div>
    <section className="listening-collection" aria-labelledby="gallery-winners">
      <header className="winner-section-header">
        <div className="winner-section-title"><h2 id="gallery-winners">{copy.winners}</h2><p>{copy.winnersIntro}</p></div>
        <div className="winner-categories" role="group" aria-label={copy.categories}>
          <button type="button" aria-pressed="true"><Music2 />{copy.musicLabel}</button>
          <button type="button" aria-pressed="false" onClick={onShowPhoto}><Camera />{copy.photography}</button>
        </div>
        <div className="listening-browse"><span>{String(index + 1).padStart(2, '0')} <i>/</i> {String(works.length).padStart(2, '0')}</span>
          <button aria-label={copy.previous} onClick={() => skip(-1)}><ChevronLeft size={17} /></button>
          <button aria-label={copy.next} onClick={() => skip(1)}><ChevronRight size={17} /></button>
        </div>
      </header>
      <article className="monthly-winner" aria-label={copy.monthlyWinner}>
        <img className="monthly-winner-image" src={work.image} alt="" draggable={false} />
        <div className="monthly-winner-shade" />
        <div className="monthly-winner-copy" aria-live="polite">
          <Laurel />
          <div><p>{copy.monthlyWinner}</p><h3>{work.title}</h3><span>{work.artist}</span>
            <span className="winner-month"><CalendarDays />{formatMonth(workMonth(index))}</span>
          </div>
          <Laurel mirror />
        </div>
        <button type="button" className="winner-play" disabled={!work.audio} aria-label={(wantsPlay ? sound.pause : sound.play) + ' · ' + work.title} aria-pressed={wantsPlay} onClick={transport.toggle}>
          {wantsPlay ? <Pause /> : <Play />}
        </button>
      </article>
      <nav className="winner-timeline" aria-label={copy.winnerMonths}>
        <button type="button" className="timeline-step" aria-label={copy.earlierMonths} onClick={() => setMonthShift(value => value - 1)}><ChevronLeft /></button>
        <div className="winner-months">
          {months.map(date => {
            const next = 10 - ((date.getUTCFullYear() - 2026) * 12 + date.getUTCMonth());
            const active = next === index;
            return <button type="button" key={date.toISOString()} aria-current={active ? 'date' : undefined}
              disabled={next < 0 || next >= works.length} aria-label={formatMonth(date)} onClick={() => transport.select(next)}>
              <span>{formatMonth(date, true)}</span><i />
            </button>;
          })}
        </div>
        <button type="button" className="timeline-step" aria-label={copy.laterMonths} onClick={() => setMonthShift(value => value + 1)}><ChevronRight /></button>
      </nav>
      <div className="previous-winners-heading"><h3>{copy.previousWinners}</h3>
        <button type="button" aria-expanded={expanded} aria-controls="music-winners" onClick={() => setExpanded(!expanded)}>{expanded ? copy.collapse : copy.viewAll}<ArrowRight /></button>
      </div>
      <ul id="music-winners" className="previous-winners-cards" data-expanded={expanded}>
        {(expanded ? previous : previous.slice(0, 3)).map(({ item, i }) => <li key={item.id}>
          <button type="button" aria-label={(item.audio ? sound.play : copy.select) + ' · ' + item.title + ' · ' + item.artist} onClick={() => playWork(i)}>
            <CoverArt work={item} lazy={i >= 4} />
            <span className="previous-winner-caption"><time dateTime={workMonth(i).toISOString().slice(0, 7)}>{formatMonth(workMonth(i))}</time><strong>{item.title}</strong><small>{item.artist}</small></span>
            <span className="previous-winner-play" aria-hidden="true"><Play /></span>
          </button>
        </li>)}
      </ul>
    </section>
  </section>;
}
