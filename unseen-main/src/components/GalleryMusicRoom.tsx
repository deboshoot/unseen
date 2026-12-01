import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Award, CalendarDays, ChevronLeft, ChevronRight, Instagram, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { musicDemoCopy } from '@/i18n/music-demo-copy';
import type { Locale } from '@/i18n';
import { normalizeInstagram, type MusicSocials } from '@/lib/music-links';
import { loadCoverColor, neutralCoverColor } from '@/lib/cover-color';
import type { galleryDemoCopy } from '@/i18n/gallery-demo-copy';
import type { musicCopy } from '@/i18n/music-copy';
import { galleryRecordChangeDuration, useGalleryTransport, type GalleryPhase } from '@/hooks/useGalleryTransport';
import GalleryTrackProgress from './GalleryTrackProgress';
import GalleryArtistLinks from './GalleryArtistLinks';
import GalleryMonthTimeline from './GalleryMonthTimeline';
import GalleryExhibitionHeading from './GalleryExhibitionHeading';
import RecoveryImage from './RecoveryImage';
import chassis from '@/assets/gallery-demo/turntable-chassis-clean.webp';
import tonearm from '@/assets/gallery-demo/turntable-tonearm-clean.webp';
import vinyl from '@/assets/gallery-demo/record-grooves.webp';

type Work = MusicSocials & { id: string; title: string; artist: string; image: string; cover_url?: string; audio?: string; monthKey?: string; recovery?: boolean; championship?: { id: string; name: string } };
const recordChangeStyle = Object.fromEntries(Object.entries(galleryRecordChangeDuration)
  .map(([phase, duration]) => ['--record-' + phase + '-duration', duration + 'ms'])) as CSSProperties;
type Props = {
  published?: boolean;
  works: Work[];
  copy: (typeof galleryDemoCopy)['it'];
  sound: (typeof musicCopy)['it'];
  startIndex: number;
  reduced: boolean;
  detailOpen: boolean;
  onEnableMotion: () => void;
  onArtworkColor: (color: string) => void;
  locale: Locale;
  onOpen: (work: Work, button: HTMLButtonElement) => void;
};

function CoverArt({ work, lazy = false }: { work: Work; lazy?: boolean }) {
  return <span className="record-art" data-work={work.id}>
    <RecoveryImage recovery={work.recovery} src={work.image} alt="" draggable={false} loading={lazy ? 'lazy' : 'eager'} />
  </span>;
}

function ArtistProfile({ work, className }: { work: Work; className: string }) {
  const username = normalizeInstagram(work.instagram_username ?? '');
  if (!username) return null;
  return <a className={className} href={`https://www.instagram.com/${username}/`} target="_blank" rel="noopener noreferrer">
    <Instagram size={13} aria-hidden="true" /><span>@{username}</span><ArrowUpRight size={12} aria-hidden="true" />
  </a>;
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
    <svg className="record-cutout-definitions" width="0" height="0" aria-hidden="true" focusable="false">
      <defs><filter id="gallery-cutout-edge" x="-2%" y="-2%" width="104%" height="104%" colorInterpolationFilters="sRGB">
        <feMorphology in="SourceAlpha" operator="erode" radius=".3" result="clean-edge" />
        <feComposite in="SourceGraphic" in2="clean-edge" operator="in" />
      </filter></defs>
    </svg>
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
                <span className="record-label"><RecoveryImage recovery={work.recovery} src={work.image} alt="" draggable={false} /></span>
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

export default function GalleryMusicRoom({ works, copy, sound, reduced, startIndex, detailOpen, onOpen, onEnableMotion, onArtworkColor, locale, published = false }: Props) {
  const transport = useGalleryTransport(works, startIndex, reduced, sound.audioError);
  const { index, selectedIndex, isChangingRecord, phase, audio, stop, wantsPlay } = transport;
  const work = works[index];
  const selectedWork = works[selectedIndex];
  const months = useMemo(() => published ? works.map(item => item.monthKey!) : undefined, [published, works]);
  const [expanded, setExpanded] = useState(false);
  const [artistLinksOpen, setArtistLinksOpen] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  useEffect(() => { if (detailOpen) stop(); }, [detailOpen, stop]);
  useEffect(() => {
    if (selectedWork.recovery) { onArtworkColor(neutralCoverColor); return; }
    let current = true;
    void loadCoverColor(selectedWork.image).then(color => { if (current) onArtworkColor(color); });
    return () => { current = false; };
  }, [selectedWork.image, selectedWork.recovery, onArtworkColor]);
  useEffect(() => {
    // Warm the small collection's artwork and palette before users jump between months.
    for (const item of works.slice(0, 4)) if (!item.recovery) void loadCoverColor(item.image);
  }, [works]);
  useEffect(() => { setArtistLinksOpen(false); }, [work.id]);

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
  // Published winners use the championship's real edition; example dates stay private.
  const workMonth = (i: number) => published ? new Date(`${works[i].monthKey!.slice(0, 7)}-01T12:00:00Z`) : new Date(Date.UTC(2026, 10 - i, 1));
  const formatMonth = (date: Date, short = false) => {
    const value = new Intl.DateTimeFormat(locale, { month: short ? 'short' : 'long', year: 'numeric', timeZone: 'UTC' }).format(date).replace('.', '');
    return value.charAt(0).toUpperCase() + value.slice(1);
  };
  const previous = works.map((item, i) => ({ item, i })).filter(({ i }) => i > selectedIndex);
  const canSkipAudio = works.filter(item => item.audio).length > 1;
  const playWork = (next: number) => {
    if (next === selectedIndex) transport.toggle();
    else { transport.select(next); if (!wantsPlay && works[next].audio) transport.toggle(); }
  };
  return <section className="gallery-demo-music listening-room" data-phase={phase} data-changing-record={isChangingRecord} data-wants-play={wantsPlay}
    style={isChangingRecord ? recordChangeStyle : undefined} aria-label={copy.musicLabel}>
    {!published && <GalleryExhibitionHeading title={copy.musicHeading} collection={copy.collection} intro={copy.musicIntro}>
      {reduced && <button type="button" className="record-enable-motion" onClick={onEnableMotion}>{copy.enableMotion}</button>}
    </GalleryExhibitionHeading>}
    {published && reduced && <button type="button" className="record-enable-motion" onClick={onEnableMotion}>{copy.enableMotion}</button>}
    <div className="listening-hero">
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
        <FeaturedRecord work={work} phase={phase} onMovementEnd={completed => { if (!isChangingRecord) transport.finishMovement(completed); }} reduced={reduced}
          openLabel={copy.open} winnerLabel={copy.winner} playLabel={wantsPlay ? sound.pause : sound.play} wantsPlay={wantsPlay}
          onOpen={open} onToggle={transport.toggle} onCue={transport.cue} />
      </div>
      <button type="button" className="deck-step deck-back" aria-label={copy.previous} disabled={works.length < 2} onClick={() => transport.skip(-1)}><ChevronLeft /></button>
      <button type="button" className="deck-step deck-next" aria-label={copy.next} disabled={works.length < 2} onClick={() => transport.skip(1)}><ChevronRight /></button>
    </div>
    <div className="listening-player" data-links-open={artistLinksOpen}>
      <audio ref={audio} crossOrigin="anonymous" src={work.audio || undefined} preload={published ? 'metadata' : 'auto'} {...transport.mediaEvents} />
      <div className="listening-track">
        <button type="button" className="listening-track-info" onClick={e => open(work, e.currentTarget)} aria-label={copy.open + ' ' + work.title}>
          <span aria-live="polite" aria-atomic="true"><span key={work.id}><strong>{work.title}</strong><small>{work.artist}</small></span></span>
        </button>
        <ArtistProfile work={work} className="gallery-music-profile" />
      </div>
      <GalleryArtistLinks key={work.id} track={work} openLabel={musicDemoCopy[locale].openTrackLinks}
        groupLabel={musicDemoCopy[locale].socialLinks} closeLabel={copy.close} emptyLabel={copy.noArtistLinks}
        onOpenChange={setArtistLinksOpen} />
      {work.audio
        ? <GalleryTrackProgress key={work.audio} audio={audio} reduced={reduced} signal={reduced ? null : transport.signal} seekLabel={sound.seek} />
        : <p className="listening-unavailable">{copy.noExcerpt}</p>}
      <div className="listening-controls">
        <button type="button" aria-label={copy.previous} disabled={!canSkipAudio} onClick={() => skip(-1, true)}><SkipBack /></button>
        <button type="button" className="listening-play" aria-label={wantsPlay ? sound.pause : sound.play} disabled={!work.audio}
          aria-pressed={wantsPlay} onClick={transport.toggle}>{wantsPlay ? <Pause /> : <Play />}</button>
        <button type="button" aria-label={copy.next} disabled={!canSkipAudio} onClick={() => skip(1, true)}><SkipForward /></button>
      </div>
    </div>
    <section className="listening-collection" aria-labelledby="gallery-winners">
      <header className="winner-section-header">
        <div className="winner-section-title"><h2 id="gallery-winners">{copy.winners}</h2><p>{copy.winnersIntro}</p></div>
      </header>
      <article className="monthly-winner" aria-label={copy.monthlyWinner}>
        <AnimatePresence initial={false}>
          <motion.div key={selectedWork.id} className="monthly-winner-image"
            initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : .18, ease: 'easeOut' }}><RecoveryImage recovery={selectedWork.recovery} src={selectedWork.image} alt="" draggable={false} /></motion.div>
        </AnimatePresence>
        <div className="monthly-winner-shade" />
        <motion.div key={selectedWork.id} className="monthly-winner-copy" aria-live="polite"
          initial={reduced ? false : { opacity: .35 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : .16 }}>
          <Laurel />
          <div><p>{copy.monthlyWinner}</p><h3>{selectedWork.title}</h3><span>{selectedWork.artist}</span>
            <span className="winner-month"><CalendarDays />{formatMonth(workMonth(selectedIndex))}</span>
          </div>
          <Laurel mirror />
        </motion.div>
      </article>
      {published && selectedWork.championship && <Link className="gallery-music-championship" to={`/campionato?tipo=musica&id=${selectedWork.championship.id}`}>{selectedWork.championship.name}<ArrowUpRight size={14} /></Link>}
      <GalleryMonthTimeline count={works.length} months={months} selectedIndex={selectedIndex} locale={locale} reduced={reduced} copy={copy} onSelect={transport.select} />
      {previous.length > 0 && <><div className="previous-winners-heading"><h3>{copy.previousWinners}</h3>
        <button type="button" aria-expanded={expanded} aria-controls="music-winners" onClick={() => setExpanded(!expanded)}>{expanded ? copy.collapse : copy.viewAll}<ArrowRight /></button>
      </div>
      <ul id="music-winners" className="previous-winners-cards" aria-label={copy.previousWinners} data-expanded={expanded}>
        {(expanded ? previous : previous.slice(0, 3)).map(({ item, i }) => <li key={item.id}>
          <button type="button" className="previous-album" aria-label={(item.audio ? sound.play : copy.select) + ' · ' + item.title + ' · ' + item.artist} onClick={() => playWork(i)}>
            <span className="previous-album-artwork" aria-hidden="true">
              <span className="previous-album-shadow" />
              <span className="previous-album-object">
                <span className="previous-album-disc"><img src={vinyl} alt="" draggable={false} loading="lazy" /></span>
                <span className="previous-album-spine" />
                <span className="previous-album-front"><RecoveryImage recovery={item.recovery} src={item.cover_url || item.image} alt="" draggable={false} loading="lazy" /></span>
              </span>
            </span>
            <span className="previous-winner-caption">
              <time dateTime={workMonth(i).toISOString().slice(0, 7)}>{formatMonth(workMonth(i))}</time><strong>{item.title}</strong><small>{item.artist}</small>
              <span className="previous-winner-play" aria-hidden="true">{item.audio ? <Play /> : <ArrowUpRight />}</span>
            </span>
          </button>
          <ArtistProfile work={item} className="gallery-music-profile previous-winner-profile" />
        </li>)}
      </ul></>}
    </section>
  </section>;
}
