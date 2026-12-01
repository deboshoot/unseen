import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Gallery from './Gallery';
const champions = ['photo', 'music'].map(kind => ({ championship_id: `champ-${kind}`, entry_id: `entry-${kind}`, kind, month_key: '2026-04-01', published_at: '2026-05-01T22:00:00Z', entry: { id: `entry-${kind}`, artwork_id: kind === 'photo' ? 'submitted-photo' : null, title: `${kind} champion`, artist: 'Winner', image_url: '/winner-cover.webp', audio_url: kind === 'music' ? '/winner-clip.wav' : null, instagram_username: 'winner', youtube_url: 'https://www.youtube.com/watch?v=abcdefghijk' }, championship: { name: 'April championship', start_at: '2026-04-01T22:00:00Z', end_at: '2026-05-01T22:00:00Z' } }));
const state = vi.hoisted(() => ({ empty: false, archiveError: false, months: [] as Record<string, unknown>[], works: [] as Record<string, unknown>[], readIds: [] as string[] }));
vi.mock('@tanstack/react-query', () => ({ useQuery: ({ queryKey }: { queryKey: string[] }) => ({ data: { rows: state.empty ? [] : champions.filter(champion => champion.kind === queryKey[1]), count: state.empty ? 0 : 1 }, isLoading: false }) }));
vi.mock('@/supabaseClient', () => ({ supabase: { from: (table: string) => ({ select: () => table === 'gallery_months' ? { order: async () => ({ data: state.months, error: state.archiveError ? { message: 'Unavailable' } : null }) } : { in: async (_column: string, ids: string[]) => { state.readIds = ids; return { data: state.works, error: null }; } } }) } }));
vi.mock('@/i18n/I18nProvider', () => ({ useI18n: () => ({ locale: 'it', t: (key: string) => key }) }));
vi.mock('@/lib/cover-color', () => ({ neutralCoverColor: '#737373', loadCoverColor: async () => '#737373' }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
beforeEach(async () => {
  await import('./GalleryDemo');
  state.empty = false; state.archiveError = false; state.months = []; state.works = []; state.readIds = [];
  champions[0].entry.instagram_username = 'winner';
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
});
describe('monthly championship gallery', () => {
  it('loads the champion original story and Instagram alongside the archive, with the newest photo on the right', async () => {
    champions[0].entry.instagram_username = '';
    state.months = [{ id: 'legacy-month', month_key: '2026-03-01', winner_id: 'archive-photo' }];
    state.works = [
      { id: 'archive-photo', titolo: 'Previous winner', autore: 'Previous artist', immagine_url: '/old.jpg', storia: 'Previous story.', social_link: 'previous' },
      { id: 'submitted-photo', titolo: 'photo champion', autore: 'Winner', immagine_url: '/winner-cover.webp', storia: 'The original submitted story.', social_link: 'original_artist' },
    ];
    const { container } = render(<MemoryRouter><Gallery /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'photo champion' })).toBeInTheDocument();
    expect(state.readIds).toEqual(['archive-photo', 'submitted-photo']);
    expect(screen.getByText('The original submitted story.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '@original_artist' })).toHaveAttribute('href', 'https://www.instagram.com/original_artist/');
    expect([...container.querySelectorAll('.gallery-demo-slide button')].map(button => button.getAttribute('aria-label')))
      .toEqual(['Scegli un’opera Previous winner', 'Apri opera photo champion']);
    expect([...container.querySelectorAll('.winner-month-track button')].map(button => button.getAttribute('aria-label')))
      .toEqual(['Marzo 2026', 'Aprile 2026']);
    expect(screen.getByRole('button', { name: 'Aprile 2026' })).toHaveAttribute('aria-current', 'date');
    fireEvent.click(screen.getByRole('button', { name: /^Apri opera$/ }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('The original submitted story.');
  });

  it('shows champions under the starting month, with a tournament link and the music clip and social links', async () => {
    const { container } = render(<MemoryRouter><Gallery /></MemoryRouter>);
    const expectSharedHeader = (active: 'photo' | 'music') => {
      const header = container.querySelector('.gallery-collection-header') as HTMLElement;
      expect(header).not.toBeNull();
      expect(within(header).getAllByRole('button').map(button => button.textContent)).toEqual(['Fotografia', 'Musica']);
      expect(within(header).getByRole('button', { name: 'Fotografia' })).toHaveAttribute('aria-pressed', String(active === 'photo'));
      expect(within(header).getByRole('button', { name: 'Musica' })).toHaveAttribute('aria-pressed', String(active === 'music'));
      expect(within(header).getByRole('heading', { level: 1 })).toHaveTextContent(active === 'photo' ? 'Galleria Fotografica' : 'Galleria Musicale');
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(header.querySelector('.gallery-collection-toolbar')).not.toBeNull();
      expect(container.querySelector('.collection-navigation')).toBeNull();
      expect(container.querySelector('.collection-hero')).toBeNull();
    };
    expect(await screen.findByText('photo champion')).toBeInTheDocument();
    expectSharedHeader('photo');
    expect(screen.getByRole('button', { name: 'Aprile 2026' })).toHaveAttribute('aria-current', 'date');
    expect(screen.getByRole('link', { name: 'April championship' })).toHaveAttribute('href', '/campionato?tipo=foto&id=champ-photo');
    fireEvent.click(screen.getByRole('button', { name: 'Musica' }));
    expectSharedHeader('music');
    expect(screen.getByRole('heading', { name: 'music champion' })).toBeInTheDocument();
    expect(container.querySelector('audio')).toHaveAttribute('src', '/winner-clip.wav');
    expect(container.querySelector('.record-deck')).not.toBeNull();
    expect(container.querySelector('.record-carriage')).not.toBeNull();
    expect(container.querySelector('.listening-player')).not.toBeNull();
    expect(screen.queryByText(/NOVA|LYRA|Afterhours|Neon Bloom/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aprile 2026' })).toHaveAttribute('aria-current', 'date');
    expect(screen.queryByRole('button', { name: 'Novembre 2026' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'April championship' })).toHaveAttribute('href', '/campionato?tipo=musica&id=champ-music');
    fireEvent.click(screen.getByRole('button', { name: 'Apri i link del brano' }));
    expect(await within(screen.getByRole('dialog', { name: 'Link social: Winner' })).findByRole('link', { name: '@winner' })).toHaveAttribute('href', 'https://www.instagram.com/winner/');
    expect(screen.getByRole('link', { name: 'YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=abcdefghijk');
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Link social: Winner' }), { key: 'Escape' });
    expect(container.querySelectorAll('.gallery-invitation')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Fotografia' }));
    await screen.findByText('photo champion');
    expectSharedHeader('photo');
    expect(container.querySelector('audio')).toBeNull();
    expect(container.querySelectorAll('.gallery-invitation')).toHaveLength(1);
  });

  it('publishes only the archive winner, with the real edition, full story and public navigation', async () => {
    state.empty = true;
    state.months = [{ id: 'legacy-month', month_key: '2026-10-01', month_label: 'Ottobre', winner_id: 'winner', people_choice_id: 'second', jury_choice_id: 'third' }];
    state.works = ['winner', 'second', 'third'].map(id => ({ id, titolo: `Opera ${id}`, autore: 'Fotografo', immagine_url: `/${id}.jpg`, storia: 'La storia completa dell’opera.', social_link: 'artist' }));
    render(<MemoryRouter><Gallery /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Opera winner' })).toBeInTheDocument();
    expect(state.readIds).toEqual(['winner']);
    expect(screen.queryByText('Opera second')).not.toBeInTheDocument();
    expect(screen.queryByText('Opera third')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Scopri gli altri riconoscimenti/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ottobre 2026' })).toHaveAttribute('aria-current', 'date');
    expect(screen.queryByRole('button', { name: 'Novembre 2026' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Menu galleria' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /@artist/ })).toHaveAttribute('href', 'https://www.instagram.com/artist/');
    fireEvent.click(screen.getByRole('button', { name: /^Apri opera$/ }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Opera winner');
    expect(dialog).toHaveTextContent('La storia completa dell’opera.');
  });

  it('offers the correct championship and submission paths for an empty music collection', async () => {
    state.empty = true;
    render(<MemoryRouter><Gallery /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Musica' }));
    expect(await screen.findByRole('heading', { name: 'Il primo segno deve ancora arrivare.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Scopri il campionato' })).toHaveAttribute('href', '/campionato?tipo=musica');
    expect(screen.getByRole('link', { name: 'Invia il tuo brano' })).toHaveAttribute('href', '/submit?tipo=musica');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Galleria Musicale');
    fireEvent.click(screen.getByRole('button', { name: 'Fotografia' }));
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Galleria Fotografica');
    expect(screen.getAllByRole('button', { name: /^(Fotografia|Musica)$/ }).map(button => button.textContent)).toEqual(['Fotografia', 'Musica']);
  });

  it('reports an unavailable archive without pretending that the collection is empty', async () => {
    state.empty = true; state.archiveError = true;
    render(<MemoryRouter><Gallery /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent('L’archivio delle precedenti edizioni non è disponibile.');
    expect(screen.queryByRole('heading', { name: 'Il primo segno deve ancora arrivare.' })).not.toBeInTheDocument();
  });
});
