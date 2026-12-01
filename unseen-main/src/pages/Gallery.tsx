import { lazy, Suspense, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/supabaseClient';
import { useI18n } from '@/i18n/I18nProvider';
import { galleryCopy } from '@/i18n/gallery-copy';
import type { ChampionshipKind } from '@/lib/championship';
import { galleryChampionSelect, type GalleryChampion } from '@/lib/championship-gallery';
import { isServiceRestricted, ServiceRequestError } from '@/lib/service-availability';
import { loadPublicRecovery } from '@/lib/public-recovery';
import type { PublishedMusic, PublishedPhoto } from './GalleryDemo';
import '@/gallery-champions.css';

const GalleryExhibition = lazy(() => import('./GalleryDemo'));

type GalleryWork = { id: string; titolo: string; autore: string; immagine_url: string; storia: string; social_link: string };
type GalleryMonth = { id: string; month_key: string; month_label: string; winner_id: string; people_choice_id: string; jury_choice_id: string };
export default function Gallery() {
  const { locale } = useI18n();
  const text = galleryCopy[locale];
  const [params, setParams] = useSearchParams();
  const kind: ChampionshipKind = params.get('tipo') === 'musica' || params.has('vinile') ? 'music' : 'photo';
  const [page, setPage] = useState(0);
  const [months, setMonths] = useState<GalleryMonth[]>([]);
  const [artworks, setArtworks] = useState<Record<string, GalleryWork>>({});
  const [archiveLoading, setArchiveLoading] = useState(true);
  const [archiveError, setArchiveError] = useState(false);
  const [archiveRecoveryAt, setArchiveRecoveryAt] = useState<string | null>(null);
  const [archiveRevision, setArchiveRevision] = useState(0);
  const champions = useQuery({
    queryKey: ['gallery-champions', kind, page],
    queryFn: async ({ signal }) => {
      const { data, error, count, status } = await supabase.from('championship_gallery').select(galleryChampionSelect, { count: 'exact' }).eq('kind', kind).order('month_key', { ascending: false }).order('published_at', { ascending: false }).range(page * 24, page * 24 + 23).abortSignal(signal);
      if (error) {
        const failure = new ServiceRequestError(error.message, status);
        if (isServiceRestricted(failure)) {
          try {
            const snapshot = await loadPublicRecovery(signal);
            const all = snapshot.gallery.filter(row => row.kind === kind);
            return { rows: all.slice(page * 24, page * 24 + 24), count: all.length, recoveryAt: snapshot.captured_at };
          } catch { throw failure; }
        }
        throw failure;
      }
      return { rows: (data ?? []) as unknown as GalleryChampion[], count: count ?? 0 };
    },
    staleTime: 300000,
    retry: (failureCount, error) => !isServiceRestricted(error) && failureCount < 2,
    refetchInterval: query => !query.state.data?.recoveryAt && !isServiceRestricted(query.state.error) ? 60000 : false,
    refetchOnWindowFocus: query => !query.state.data?.recoveryAt && !isServiceRestricted(query.state.error),
    refetchOnReconnect: query => !query.state.data?.recoveryAt && !isServiceRestricted(query.state.error),
  });

  const championArtworkIds = (champions.data?.rows ?? []).filter(row => row.kind === 'photo')
    .map(row => row.entry.artwork_id ?? row.entry_id).sort().join(',');
  useEffect(() => {
    let alive = true;
    setArchiveLoading(true); setArchiveError(false);
    void (async () => {
      const { data, error, status } = await supabase.from('gallery_months').select('id, month_key, month_label, winner_id, people_choice_id, jury_choice_id').order('month_key', { ascending: false });
      if (error) throw new ServiceRequestError(error.message, status);
      const galleryMonths = (data ?? []) as GalleryMonth[];
      const ids = [...new Set([...galleryMonths.map(month => month.winner_id), ...championArtworkIds.split(',')].filter(Boolean))];
      const works = ids.length ? await supabase.from('opere').select('id, titolo, immagine_url, autore, storia, social_link').in('id', ids) : { data: [], error: null, status: 200 };
      if (works.error) throw new ServiceRequestError(works.error.message, works.status);
      if (alive) {
        setMonths(galleryMonths);
        setArtworks(Object.fromEntries(((works.data ?? []) as GalleryWork[]).map(work => [work.id, work])));
        setArchiveRecoveryAt(null);
      }
    })().catch(async error => {
      if (isServiceRestricted(error)) {
        try {
          const snapshot = await loadPublicRecovery();
          if (alive) { setMonths(snapshot.months); setArtworks(Object.fromEntries(snapshot.artworks.map(work => [work.id, work]))); setArchiveRecoveryAt(snapshot.captured_at); }
          return;
        } catch { /* Preserve the visible error if the recovery copy is unavailable. */ }
      }
      if (alive) setArchiveError(true);
    }).finally(() => { if (alive) setArchiveLoading(false); });
    return () => { alive = false; };
  }, [archiveRevision, championArtworkIds]);

  const rows = champions.data?.rows ?? [];
  const recoveryAt = champions.data?.recoveryAt ?? (kind === 'photo' ? archiveRecoveryAt : null);
  const legacy = kind === 'photo' ? months.filter(month => artworks[month.winner_id]) : [];
  const loading = champions.isLoading || (kind === 'photo' && archiveLoading);
  const changeKind = (value: ChampionshipKind) => {
    if (value === kind) return;
    setPage(0);
    setParams({ tipo: value === 'music' ? 'musica' : 'foto' });
  };
  const state = {
    loading, recoveryAt,
    error: champions.error ? text.loadError : kind === 'photo' && archiveError ? text.archiveError : undefined,
    onRetry: () => { void champions.refetch(); if (kind === 'photo') setArchiveRevision(value => value + 1); },
    pagination: { page, count: champions.data?.count ?? 0, onChange: setPage },
  };
  const publishedPhotos: PublishedPhoto[] = [
    ...rows.filter(row => row.kind === 'photo').map(row => ({ id: row.entry_id, title: row.entry.title.trim(), artist: row.entry.artist.trim(), image: row.entry.image_url,
      description: artworks[row.entry.artwork_id ?? row.entry_id]?.storia || text.photoNote, monthKey: row.month_key,
      socialLink: row.entry.instagram_username?.trim() || artworks[row.entry.artwork_id ?? row.entry_id]?.social_link, recovery: Boolean(recoveryAt), championship: { id: row.championship_id, name: row.championship.name } })),
    ...legacy.map(month => { const work = artworks[month.winner_id]; return { id: work.id, title: work.titolo.trim(), artist: work.autore.trim(), image: work.immagine_url,
      description: work.storia || text.noDescription, monthKey: month.month_key, socialLink: work.social_link, recovery: Boolean(recoveryAt) }; }),
  ].filter((work, index, all) => all.findIndex(other => other.monthKey.slice(0, 7) === work.monthKey.slice(0, 7)) === index)
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey));
  const publishedMusic: PublishedMusic[] = rows.filter(row => row.kind === 'music').map(row => ({
    ...row.entry, id: row.entry_id, title: row.entry.title.trim(), artist: row.entry.artist.trim(),
    image: row.entry.image_url, cover_url: row.entry.image_url, audio: row.entry.audio_url || undefined,
    monthKey: row.month_key, recovery: Boolean(recoveryAt), championship: { id: row.championship_id, name: row.championship.name },
  }));
  return <Suspense fallback={<div className="collection-loading" role="status">{text.loading}</div>}>
    <GalleryExhibition key={kind}
      photoCollection={kind === 'photo' ? { ...state, works: publishedPhotos } : undefined}
      musicCollection={kind === 'music' ? { ...state, works: publishedMusic } : undefined}
      onSectionChange={changeKind} />
  </Suspense>;
}
