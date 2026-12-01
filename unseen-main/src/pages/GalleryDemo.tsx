
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import * as Menu from '@radix-ui/react-dropdown-menu';
import useEmblaCarousel from 'embla-carousel-react';
import { motion, motionValue, useTransform, type MotionValue } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Instagram, Link2, Maximize, Menu as MenuIcon, Minimize, Share, X } from 'lucide-react';
import { toast } from 'sonner';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import GalleryExhibitionHeading from '@/components/GalleryExhibitionHeading';
import GalleryCollectionHeader from '@/components/GalleryCollectionHeader';
import GalleryMonthTimeline from '@/components/GalleryMonthTimeline';
import GallerySectionNav from '@/components/GallerySectionNav';
import GalleryInvitation from '@/components/GalleryInvitation';
import RecoveryImage from '@/components/RecoveryImage';
import RecoveryNotice from '@/components/RecoveryNotice';
import { useI18n } from '@/i18n/I18nProvider';
import { galleryDemoCopy } from '@/i18n/gallery-demo-copy';
import { galleryCopy } from '@/i18n/gallery-copy';
import { getInstagramProfile } from '@/lib/instagram';
import { musicCopy } from '@/i18n/music-copy';
import type { Locale } from '@/i18n';
import type { MusicSocials } from '@/lib/music-links';
import { neutralCoverColor } from '@/lib/cover-color';
import { adminGalleryDemoPath } from '@/lib/auth-redirect';
import { demoTracks } from '@/lib/music';
import afterhours from '@/assets/gallery-demo/afterhours.webp';
import winnerPortrait from '@/assets/gallery-demo/winner-nova.webp';
import bluePortrait from '@/assets/gallery-demo/winner-lyra.webp';
import redPortrait from '@/assets/gallery-demo/winner-kaze.webp';
import echoesPortrait from '@/assets/gallery-demo/winner-mira.webp';
import glass from '@/assets/gallery-demo/vetro-fume.webp';
import reflection from '@/assets/gallery-demo/riflessi.webp';
import stillWater from '@/assets/gallery-demo/acqua-ferma.webp';
import spiral from '@/assets/gallery-demo/spirale.webp';
import winterSea from '@/assets/gallery-demo/mare-inverno.webp';
import loneTree from '@/assets/gallery-demo/albero.webp';
import GalleryMusicRoom from '@/components/GalleryMusicRoom';
import GalleryMusicWaiting from '@/components/GalleryMusicWaiting';
import glassAudio from '@/assets/gallery-demo/vetro-fume-estratto.wav';
import reflectionAudio from '@/assets/gallery-demo/riflessi-estratto.wav';
import '@/gallery-demo.css';
import '@/gallery-winners.css';

const ease = [0.22, 1, 0.36, 1] as const;

type Room = 'music' | 'photo';
type Exhibit = MusicSocials & { id: string; title: string; artist: string; image: string; cover_url?: string; audio?: string; monthKey?: string; recovery?: boolean; championship?: { id: string; name: string } };
type Copy = (typeof galleryDemoCopy)['it'];
type PhotoId = keyof Copy['photoNotes'];
type PhotoExhibit = Exhibit & { id: PhotoId };
export type PublishedPhoto = Exhibit & { description: string; monthKey: string; socialLink?: string; recovery?: boolean; championship?: { id: string; name: string } };
export type PublishedMusic = Exhibit & { monthKey: string; championship: { id: string; name: string } };
type CollectionState = { loading: boolean; error?: string; recoveryAt?: string | null; onRetry: () => void; pagination?: { page: number; count: number; onChange: (page: number) => void } };
type PhotoCollection = CollectionState & { works: PublishedPhoto[] };
type MusicCollection = CollectionState & { works: PublishedMusic[] };
type SoundCopy = (typeof musicCopy)['it'];

const exhibits: { music: Exhibit[]; photo: PhotoExhibit[] } = {
  music: [
    { ...demoTracks[0], audio: demoTracks[0].audio_url, image: winnerPortrait },
    { ...demoTracks[1], audio: demoTracks[1].audio_url, image: bluePortrait },
    { id: 'smoked-glass', title: 'Redline', artist: 'KAZE', image: redPortrait, audio: glassAudio },
    { id: 'reflections', title: 'Echoes', artist: 'MIRA', image: echoesPortrait, audio: reflectionAudio },
    { id: 'night-crossing', title: 'Passaggio notturno', artist: 'NOVA', image: afterhours },
    { id: 'grey-tide', title: 'Marea grigia', artist: 'Milo Riva', image: winterSea },
    { id: 'helix', title: 'Elica', artist: 'Ada Ferri', image: spiral },
    { id: 'quiet', title: 'Silenzio', artist: 'Luce Studio', image: loneTree },
  ],
  photo: [
    { id: 'still-water', title: 'Quota zero', artist: 'Luce Studio', image: stillWater },
    { id: 'spiral', title: 'Linee di fuga', artist: 'Ada Ferri', image: spiral },
    { id: 'winter-sea', title: 'Mare d’inverno', artist: 'Milo Riva', image: winterSea },
    { id: 'lone-tree', title: 'L’ultimo albero', artist: 'Luce Studio', image: loneTree },
  ],
};

const exhibitLinkKeys = { photo: 'foto', music: 'vinile' };
const motionPreference = '(prefers-reduced-motion: reduce)';
const lightweightPhotosQuery = '(max-width: 940px), (pointer: coarse)';
const lightweightPhotos = () => window.matchMedia(lightweightPhotosQuery).matches;
function watchPhotoRendering(change: () => void) {
  const preference = window.matchMedia(lightweightPhotosQuery);
  preference.addEventListener('change', change);
  return () => preference.removeEventListener('change', change);
}
const recordMotionKey = 'unseen-gallery-record-motion';
function readRecordMotion(): 'full' | 'reduced' | null {
  try {
    const value = localStorage.getItem(recordMotionKey);
    return value === 'full' || value === 'reduced' ? value : null;
  } catch { return null; }
}
const prefersReducedMotion = () => window.matchMedia(motionPreference).matches;
function watchMotionPreference(change: () => void) {
  const preference = window.matchMedia(motionPreference);
  preference.addEventListener('change', change);
  return () => preference.removeEventListener('change', change);
}

export default function GalleryDemo({ photoCollection, musicCollection, onSectionChange }: { photoCollection?: PhotoCollection; musicCollection?: MusicCollection; onSectionChange?: (room: Room) => void } = {}) {
  const { locale, t } = useI18n();
  const { search } = useLocation();
  const copy = galleryDemoCopy[locale];
  const collectionCopy = galleryCopy[locale];
  const photoWorks = photoCollection?.works ?? exhibits.photo.map(work => ({ ...work, description: copy.photoNotes[work.id] }));
  const musicWorks = musicCollection?.works ?? exhibits.music;
  const collection = photoCollection ?? musicCollection;
  const published = Boolean(collection);
  const systemReduced = useSyncExternalStore(watchMotionPreference, prefersReducedMotion);
  const [recordMotion, setRecordMotion] = useState(readRecordMotion);
  const [artworkColor, setArtworkColor] = useState(neutralCoverColor);
  const params = new URLSearchParams(search);
  const linkedPhotoIndex = photoWorks.findIndex(work => work.id === params.get(exhibitLinkKeys.photo));
  const linkedMusicIndex = musicWorks.findIndex(work => work.id === params.get(exhibitLinkKeys.music));
  const [privateRoom, setRoom] = useState<Room>(linkedPhotoIndex !== -1 ? 'photo' : 'music');
  const room: Room = photoCollection ? 'photo' : musicCollection ? 'music' : privateRoom;
  const initialPhotoIndex = linkedPhotoIndex >= 0 ? linkedPhotoIndex : photoCollection ? photoWorks.length - 1 : 0;
  const chooseRoom = (value: Room) => {
    if (published) { onSectionChange?.(value); return; }
    setRoom(value);
  };
  // Record movement is part of the listening experience on desktop and mobile.
  // Keep the gallery's explicit choice independent from the OS animation setting.
  const reduced = room === 'music' ? recordMotion === 'reduced' : systemReduced;
  const [detail, setDetail] = useState<Exhibit | null>(null);
  const detailProfile = getInstagramProfile((detail as PublishedPhoto | null)?.socialLink);
  const [fullscreen, setFullscreen] = useState(false);
  const screen = useRef<HTMLElement | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const nativeFullscreen = document.fullscreenEnabled === true;

  function setAnimations(enabled: boolean) {
    const choice = enabled ? 'full' : 'reduced';
    setRecordMotion(choice);
    try {
      localStorage.setItem(recordMotionKey, choice);
    } catch { /* The choice still applies to the current visit. */ }
  }

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === screen.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === screen.current) await document.exitFullscreen();
      else await screen.current?.requestFullscreen();
    } catch { toast.error(copy.fullscreenError); }
  };

  const copyLink = async (workId?: string) => {
    const feedback = workId ? { position: 'top-center' as const } : undefined;
    try {
      const url = new URL(published ? '/gallery' : adminGalleryDemoPath, window.location.origin);
      if (published) url.searchParams.set('tipo', room === 'music' ? 'musica' : 'foto');
      if (workId) url.searchParams.set(exhibitLinkKeys[room], workId);
      await navigator.clipboard.writeText(url.href);
      toast.success(copy.copied, feedback);
    } catch {
      toast.error(copy.copyError, feedback);
    }
  };

  const navigation = [
    { to: '/', label: t('nav.home') }, { to: '/arena', label: t('nav.arena') },
    { to: '/campionato', label: copy.tournaments }, { to: '/gallery', label: t('nav.gallery') },
  ];

  const workCount = room === 'photo' ? photoWorks.length : musicWorks.length;
  const waitingForMusic = room === 'music' && collection && !collection.loading && !collection.error && !workCount;
  return <main className="gallery-demo" data-room={room} data-published={published ? 'true' : undefined} data-empty={published && !workCount ? 'true' : undefined} data-motion={reduced ? 'reduced' : 'full'} ref={screen}
    style={{ '--gallery-cover-color': artworkColor } as CSSProperties}>
    <div className="gallery-demo-shell">
      {published ? <GalleryCollectionHeader active={room} onChange={chooseRoom} /> : <header className="gallery-demo-header">
        <Link to="/admin" className="gallery-demo-logo" aria-label={copy.back} title={copy.back}>
          <img src="/unseen-logo-transparent.png" alt="" width={29} height={29} />
          <span aria-hidden="true">UNSEEN</span>
        </Link>
        <GallerySectionNav active={room} copy={copy} onChange={chooseRoom} />
        <div className="gallery-demo-header-actions">
          <LanguageSwitcher />
          <Menu.Root modal={false}>
            <Menu.Trigger className="gallery-demo-menu-trigger" aria-label={copy.menu}><MenuIcon size={24} strokeWidth={1.45} aria-hidden="true" /></Menu.Trigger>
            <Menu.Portal container={screen.current}>
              <Menu.Content className="gallery-demo-menu" align="end" sideOffset={7} collisionPadding={12}>
                {room === 'music' && <div className="record-menu-links">
                  {navigation.map(link => <Menu.Item key={link.to} asChild><Link to={link.to}>{link.label}</Link></Menu.Item>)}
                </div>}
                {room === 'music' && <Menu.Item onSelect={() => setRoom('photo')}>{copy.photo}</Menu.Item>}
                {room === 'music' && <Menu.CheckboxItem checked={!reduced} onCheckedChange={setAnimations}>
                  {copy.recordMotion}<Menu.ItemIndicator><Check size={16} aria-hidden="true" /></Menu.ItemIndicator>
                </Menu.CheckboxItem>}
                <Menu.Item onSelect={() => void copyLink()}>{copy.copy}<Link2 size={15} aria-hidden="true" /></Menu.Item>
                {nativeFullscreen && <Menu.Item onSelect={() => void toggleFullscreen()}>{fullscreen ? copy.exitFullscreen : copy.fullscreen}
                  {fullscreen ? <Minimize size={15} aria-hidden="true" /> : <Maximize size={15} aria-hidden="true" />}
                </Menu.Item>}
              </Menu.Content>
            </Menu.Portal>
          </Menu.Root>
        </div>
      </header>}

      {collection?.recoveryAt && <RecoveryNotice at={collection.recoveryAt} onRetry={collection.onRetry} />}
      {waitingForMusic ? <GalleryMusicWaiting /> : collection && (collection.loading || !workCount) ? <section className="gallery-public-state">
        {collection.loading ? <p role="status">{collectionCopy.loading}</p> : collection.error ? <div role="alert"><p>{collection.error}</p><button onClick={collection.onRetry}>{collectionCopy.retry}</button></div> : <div><h2>{collectionCopy.emptyTitle}</h2><p>{room === 'photo' ? collectionCopy.emptyPhoto : collectionCopy.emptyMusic}</p><Link to={`/campionato?tipo=${room === 'music' ? 'musica' : 'foto'}`}>{collectionCopy.discover}</Link></div>}
      </section> : <GalleryRoom key={`${room}-${(room === 'photo' ? photoWorks : musicWorks).map(work => work.id).join(',')}`} room={room} copy={copy} sound={musicCopy[locale]} reduced={reduced} detailOpen={detail !== null}
        photoWorks={photoWorks} musicWorks={musicWorks} published={published}
        locale={locale}
        onArtworkColor={setArtworkColor}
        onEnableMotion={() => setAnimations(true)}
        startIndex={Math.max(0, room === 'photo' ? initialPhotoIndex : linkedMusicIndex)}
        onShare={id => void copyLink(id)} onOpen={(work, button) => {
          opener.current = button;
          setDetail(work);
        }} />}
      {collection?.error && workCount > 0 && <div className="gallery-public-notice" role="alert"><p>{collection.error}</p><button onClick={collection.onRetry}>{collectionCopy.retry}</button></div>}
      {collection?.pagination && collection.pagination.count > 24 && <nav className="gallery-public-pagination" aria-label={collectionCopy.previous}>
        <button disabled={!collection.pagination.page} onClick={() => collection.pagination!.onChange(collection.pagination!.page - 1)}>{collectionCopy.previousPage}</button>
        <span>{collectionCopy.page} {collection.pagination.page + 1}</span>
        <button disabled={(collection.pagination.page + 1) * 24 >= collection.pagination.count} onClick={() => collection.pagination!.onChange(collection.pagination!.page + 1)}>{collectionCopy.nextPage}</button>
      </nav>}
    </div>

    <GalleryInvitation kind={room} />

    <Dialog.Root open={detail !== null} onOpenChange={open => { if (!open) setDetail(null); }}>
      <Dialog.Portal container={screen.current}>
        <Dialog.Overlay className="gallery-demo-overlay" />
        <Dialog.Content className={`gallery-demo-detail${room === 'photo' ? ' gallery-photo-viewer' : ''}`} onKeyDown={event => {
          if (event.key !== 'Escape' || event.defaultPrevented) return;
          event.preventDefault();
          setDetail(null);
        }} onCloseAutoFocus={event => {
          event.preventDefault();
          opener.current?.focus({ preventScroll: true });
        }}>
          {detail && (room === 'photo' ? <>
            <div className="gallery-photo-viewer-toolbar">
              <span>UNSEEN <span aria-hidden="true">/</span> {copy.photography}</span>
              <Dialog.Close className="gallery-photo-viewer-close" aria-label={copy.close}><span>{copy.close}</span><X size={20} strokeWidth={1.4} aria-hidden="true" /></Dialog.Close>
            </div>
            <div className="gallery-photo-viewer-media">
              <RecoveryImage recovery={Boolean((detail as PublishedPhoto).recovery)} src={detail.image} alt={detail.title} decoding="async" />
            </div>
            <div className="gallery-photo-viewer-caption">
              <div className="gallery-photo-viewer-identity">
                <Dialog.Title>{detail.title}</Dialog.Title>
                <Dialog.Description>{detail.artist}{!published && <> · {copy.sample}</>}</Dialog.Description>
                {detailProfile && <a className="gallery-photo-profile" href={detailProfile.href} target="_blank" rel="noopener noreferrer"><Instagram size={12} aria-hidden="true" />@{detailProfile.username}<ArrowUpRight size={12} aria-hidden="true" /></a>}
              </div>
              {(detail as PublishedPhoto).description && <p className="gallery-photo-detail-story">{(detail as PublishedPhoto).description}</p>}
            </div>
          </> : <>
            <RecoveryImage recovery={Boolean((detail as PublishedPhoto).recovery)} src={detail.image} alt={detail.title} width={600} height={600} />
            <div>
              <Dialog.Title>{detail.title}</Dialog.Title>
              <Dialog.Description>{detail.artist}{!published && <> · {copy.sample}</>}</Dialog.Description>
              {photoCollection && <p className="gallery-photo-detail-story">{(detail as PublishedPhoto).description}</p>}
              {musicCollection && detail.championship && <Link className="gallery-photo-profile" to={`/campionato?tipo=musica&id=${detail.championship.id}`}>{detail.championship.name}<ArrowUpRight size={12} /></Link>}
            </div>
          </>)}
          {room !== 'photo' && <Dialog.Close className="gallery-demo-round gallery-demo-close" aria-label={copy.close}><X size={18} aria-hidden="true" /></Dialog.Close>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </main>;
}

type RoomProps = {
  musicWorks: Exhibit[];
  photoWorks: (Exhibit & { description: string; monthKey?: string; socialLink?: string; recovery?: boolean; championship?: { id: string; name: string } })[];
  published: boolean;
  room: Room;
  copy: Copy;
  sound: SoundCopy;
  reduced: boolean;
  detailOpen: boolean;
  onEnableMotion: () => void;
  onArtworkColor: (color: string) => void;
  locale: Locale;
  startIndex: number;
  onShare: (id: string) => void;
  onOpen: (work: Exhibit, button: HTMLButtonElement) => void;
};

function GalleryRoom(props: RoomProps) {
  return props.room === 'music'
    ? <GalleryMusicRoom {...props} works={props.musicWorks} />
    : <PhotoRoom {...props} />;
}

function PhotoRoom({ copy, reduced, startIndex, onShare, onOpen, locale, photoWorks: works, published }: RoomProps) {
  const lightweight = useSyncExternalStore(watchPhotoRendering, lightweightPhotos);
  const canBrowse = works.length > 1;
  const loop = canBrowse && !published;
  const months = useMemo(() => published ? works.map(work => work.monthKey!) : undefined, [published, works]);
  const controlsTimer = useRef<number>();
  const [controlsActive, setControlsActive] = useState(false);
  const showControls = useCallback(() => {
    setControlsActive(true);
    window.clearTimeout(controlsTimer.current);
    controlsTimer.current = window.setTimeout(() => setControlsActive(false), 1600);
  }, []);
  useEffect(() => () => window.clearTimeout(controlsTimer.current), []);
  const [viewport, carousel] = useEmblaCarousel({
    active: true, align: 'center', loop, containScroll: false, startIndex, watchFocus: false, duration: reduced ? 0 : 24,
  });
  const [index, setIndex] = useState(startIndex);
  const [distances] = useState(() => works.map((_, i) => {
    const gap = i - startIndex;
    return motionValue(loop ? gap - Math.round(gap / works.length) * works.length : gap);
  }));
  const selected = works[index];
  const profile = getInstagramProfile(selected.socialLink);

  useEffect(() => {
    if (!carousel) return;
    const sync = () => setIndex(carousel.selectedScrollSnap());
    sync();
    carousel.on('select', sync).on('reInit', sync);
    return () => { carousel.off('select', sync).off('reInit', sync); };
  }, [carousel]);

  useEffect(() => {
    if (!carousel || !canBrowse) return;
    carousel.on('select', showControls);
    return () => { carousel.off('select', showControls); };
  }, [carousel, canBrowse, showControls]);

  useEffect(() => {
    if (!carousel || !canBrowse || reduced) return;
    let snaps = carousel.scrollSnapList();
    const follow = () => {
      const position = carousel.scrollProgress();
      const step = snaps[1] - snaps[0];
      if (!step) return;
      snaps.forEach((snap, i) => {
        // Embla normalizes a full lap to 1. Keep the nearest image of each slide at the wrap.
        const gap = snap - position;
        distances[i]?.set((loop ? gap - Math.round(gap) : gap) / step);
      });
    };
    const resize = () => { snaps = carousel.scrollSnapList(); follow(); };
    follow();
    carousel.on('scroll', follow).on('select', follow).on('settle', follow).on('reInit', resize);
    return () => { carousel.off('scroll', follow).off('select', follow).off('settle', follow).off('reInit', resize); };
  }, [carousel, distances, canBrowse, loop, reduced]);

  const navigate = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); carousel?.scrollPrev(reduced); }
    if (event.key === 'ArrowRight') { event.preventDefault(); carousel?.scrollNext(reduced); }
  };

  const galleryCarousel = <>
      <div className="gallery-demo-viewport" ref={viewport} tabIndex={0} role="region" aria-label={copy.wall} onKeyDown={navigate}>
        <ul className="gallery-demo-track" id="gallery-demo-works">
          {works.map((work, i) => <li className="gallery-demo-slide" key={work.id}>
            <PhotoPrint work={work} distance={distances[i]} active={i === index} reduced={reduced} lightweight={lightweight}
              label={i === index ? copy.open : copy.select} onClick={event => {
                if (i === index) onOpen(work, event.currentTarget);
                else carousel?.scrollTo(i, reduced);
              }} />
          </li>)}
        </ul>
      </div>
      {works.length > 1 && <><button type="button" className="gallery-demo-round gallery-demo-prev" aria-label={copy.previous} aria-controls="gallery-demo-works" disabled={published && index === 0} onClick={() => carousel?.scrollPrev(reduced)}>
        <ArrowLeft size={17} aria-hidden="true" />
      </button>
      <button type="button" className="gallery-demo-round gallery-demo-next" aria-label={copy.next} aria-controls="gallery-demo-works" disabled={published && index === works.length - 1} onClick={() => carousel?.scrollNext(reduced)}>
        <ArrowRight size={17} aria-hidden="true" />
      </button></>}
  </>;

  return <section className="gallery-demo-exhibition gallery-demo-photo" data-single={works.length === 1} aria-label={copy.photo}>
    {!published && <GalleryExhibitionHeading title={copy.photoHeading} collection={copy.collection} intro={copy.photoIntro} />}
    <div className="gallery-demo-photo-wall" data-controls-active={controlsActive}
      onWheelCapture={event => { if (canBrowse && Math.abs(event.deltaX) > Math.abs(event.deltaY)) showControls(); }}
      onPointerDownCapture={event => { if (canBrowse && event.pointerType === 'mouse' && event.button === 0) showControls(); }}
      onKeyDownCapture={event => { if (canBrowse && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) showControls(); }}>
      {galleryCarousel}
    </div>
    <div className="gallery-photo-caption">
      <div className="gallery-demo-selection" aria-live="polite" aria-atomic="true">
        <h2>{selected.title}</h2>
        <p className="gallery-photo-artist">{selected.artist}</p>
        {profile && <a className="gallery-photo-profile" href={profile.href} target="_blank" rel="noopener noreferrer"><Instagram size={12} aria-hidden="true" />@{profile.username}<ArrowUpRight size={12} aria-hidden="true" /></a>}
        {selected.championship && <Link className="gallery-photo-profile" to={`/campionato?tipo=foto&id=${selected.championship.id}`}>{selected.championship.name}<ArrowUpRight size={12} aria-hidden="true" /></Link>}
      </div>
      <p className="gallery-demo-photo-note">{selected.description}</p>
      <div className="gallery-photo-caption-actions">
        <button type="button" className="gallery-photo-share" aria-label={copy.sharePhoto}
          title={copy.sharePhoto} onClick={() => onShare(selected.id)}><Share size={18} strokeWidth={1.4} aria-hidden="true" /></button>
        <button type="button" className="gallery-photo-explore" onClick={event => onOpen(selected, event.currentTarget)}>
          {copy.open}<ArrowUpRight size={18} strokeWidth={1.4} aria-hidden="true" />
        </button>
      </div>
    </div>
    <div className="gallery-demo-photo-timeline">
      <GalleryMonthTimeline count={works.length} selectedIndex={index} locale={locale} reduced={reduced} copy={copy}
        months={months} oldestFirst={published}
        onSelect={next => carousel?.scrollTo(next, reduced)} />
    </div>
  </section>;
}

function PhotoPrint({ work, distance, active, reduced, lightweight, label, onClick }: {
  work: Exhibit & { recovery?: boolean }; distance: MotionValue<number>; active: boolean; reduced: boolean; lightweight: boolean;
  label: string; onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const scale = useTransform(distance, [-1.5, -1, 0, 1, 1.5], [0.56, 0.67, 1, 0.67, 0.56]);
  const opacity = useTransform(distance, [-1.5, -1, 0, 1, 1.5], [0.18, 0.55, 1, 0.55, 0.18]);
  const y = useTransform(distance, [-1, 0, 1], [-15, 0, -15]);
  const filter = useTransform(distance, [-1, 0, 1], ['blur(2.5px)', 'blur(0px)', 'blur(2.5px)']);

  return <motion.div className="gallery-demo-print" data-active={active}
    style={reduced ? { opacity: active ? 1 : 0.55, scale: active ? 1 : 0.67, y: active ? 0 : -15 } : { scale, opacity, y, filter: lightweight ? 'none' : filter }}>
    <span className="gallery-demo-print-hook" aria-hidden="true" />
    <span className="gallery-demo-print-wire" aria-hidden="true" />
    <button type="button" className="gallery-demo-work" tabIndex={active ? 0 : -1}
      aria-label={`${label} ${work.title}`} onClick={onClick}>
      <span className="gallery-demo-object">
        <span className="gallery-demo-frame">
          <RecoveryImage recovery={work.recovery} src={work.image} alt="" width={510} height={510} loading={active ? 'eager' : 'lazy'} decoding="async" draggable={false} />
        </span>
      </span>
    </button>
  </motion.div>;
}
