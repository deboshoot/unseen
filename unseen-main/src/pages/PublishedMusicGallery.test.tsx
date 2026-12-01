import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GalleryDemo, { type PublishedMusic } from './GalleryDemo';

vi.mock('@/i18n/I18nProvider', () => ({ useI18n: () => ({ locale: 'it', t: (key: string) => key }) }));
vi.mock('@/lib/cover-color', () => ({ neutralCoverColor: '#737373', loadCoverColor: async () => '#737373' }));
const winners: PublishedMusic[] = [
  { id: 'real-july', title: 'Luce di luglio', artist: 'Artista vero', image: '/real-july.webp', audio: '/real-july.wav', monthKey: '2040-07-01', championship: { id: 'champ-july', name: 'Campionato luglio 2040' }, instagram_username: 'real_artist' },
  { id: 'real-march', title: 'Tracce di marzo', artist: 'Secondo artista', image: '/real-march.webp', audio: '/real-march.wav', monthKey: '2040-03-01', championship: { id: 'champ-march', name: 'Campionato marzo 2040' } },
];
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
});
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const view = (works: PublishedMusic[], url = '/gallery?tipo=musica') => <MemoryRouter initialEntries={[url]}><GalleryDemo musicCollection={{ works, loading: false, onRetry: vi.fn() }} /></MemoryRouter>;
function finishRecordMovement(container: HTMLElement) {
  for (let step = 0; step < 8; step++) {
    const room = container.querySelector('.listening-room')!;
    const phase = room.getAttribute('data-phase')!;
    if (['idle', 'paused', 'playing'].includes(phase)) return;
    const event = new Event('animationend', { bubbles: true });
    Object.defineProperty(event, 'animationName', { value: `gallery-record-${phase}` });
    fireEvent(container.querySelector('.record-carriage')!, event);
  }
}

describe('published winners in the demo turntable', () => {
  it('replaces the waiting state with the real winner, without ever showing sample tracks', async () => {
    const mounted = render(view([]));
    expect(screen.getByRole('heading', { name: 'Il primo segno deve ancora arrivare.' })).toBeInTheDocument();
    expect(mounted.container.querySelector('.gallery-music-waiting-vinyl')).not.toBeNull();
    expect(mounted.container.querySelector('main')).toHaveAttribute('data-empty', 'true');
    expect(mounted.container.querySelector('.record-deck')).toBeNull();
    expect(mounted.container.querySelector('audio')).toBeNull();
    mounted.rerender(view(winners.slice(0, 1)));
    await waitFor(() => expect(mounted.container.querySelector('.record-deck')).not.toBeNull());
    expect(mounted.container.querySelector('.gallery-music-waiting')).toBeNull();
    expect(mounted.container.querySelector('main')).not.toHaveAttribute('data-empty');
    expect(mounted.container.querySelector('audio')).toHaveAttribute('src', '/real-july.wav');
    expect(mounted.container.querySelector('audio')).toHaveAttribute('crossorigin', 'anonymous');
    expect(mounted.container.querySelector('audio')).toHaveAttribute('preload', 'metadata');
    expect(screen.getByRole('heading', { name: 'Luce di luglio' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Vincitori precedenti' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '@real_artist' })).not.toBeInTheDocument();
    expect(screen.queryByText(/NOVA|LYRA|Afterhours|Neon Bloom/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Luglio 2040' })).toHaveAttribute('aria-current', 'date');
    expect(screen.queryByRole('button', { name: 'Novembre 2026' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
  });
  it('changes real editions on the same animated deck and stops playback when opening the artwork', async () => {
    const { container } = render(view(winners));
    await waitFor(() => expect(container.querySelector('.record-deck')).toHaveAttribute('data-art-ready', 'true'));
    finishRecordMovement(container);
    const player = within(container.querySelector('.listening-player') as HTMLElement);
    const previous = screen.getByRole('list', { name: 'Vincitori precedenti' });
    expect(within(previous).getAllByRole('listitem')).toHaveLength(1);
    expect(previous.querySelector('.previous-album-front img')).toHaveAttribute('src', '/real-march.webp');
    fireEvent.click(player.getByRole('button', { name: 'Ascolta' }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Marzo 2040' }));
    expect(screen.getByRole('heading', { name: 'Tracce di marzo' })).toBeInTheDocument();
    // Record changes finish on the transport's timer even while the deck is offscreen.
    await waitFor(() => expect(container.querySelector('audio')).toHaveAttribute('src', '/real-march.wav'), { timeout: 4000 });
    expect(screen.getByRole('link', { name: 'Campionato marzo 2040' })).toHaveAttribute('href', '/campionato?tipo=musica&id=champ-march');
    expect(screen.getByRole('button', { name: 'Marzo 2040' })).toHaveAttribute('aria-current', 'date');
    expect(screen.queryByRole('list', { name: 'Vincitori precedenti' })).not.toBeInTheDocument();
    fireEvent.click(player.getByRole('button', { name: 'Apri opera Tracce di marzo' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Tracce di marzo');
    expect(within(dialog).getByRole('img', { name: 'Tracce di marzo' })).toHaveAttribute('src', '/real-march.webp');
    expect(dialog.querySelector('time')).toHaveAttribute('datetime', '2040-03');
    expect(dialog).not.toHaveTextContent('Opera dimostrativa');
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
  });
  it('opens the linked public record and uses only its real edition date', async () => {
    const { container } = render(view(winners, '/gallery?tipo=musica&vinile=real-march'));
    expect(container.querySelector('audio')).toHaveAttribute('src', '/real-march.wav');
    expect(screen.getByRole('button', { name: 'Marzo 2040' })).toHaveAttribute('aria-current', 'date');
    expect(screen.getByRole('link', { name: 'Campionato marzo 2040' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aprile 2040' })).not.toBeInTheDocument();
    await waitFor(() => expect(container.querySelector('.record-deck')).toHaveAttribute('data-art-ready', 'true'));
  });
});
