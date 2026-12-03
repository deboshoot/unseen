import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import GalleryArtistLinks from './GalleryArtistLinks';

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const labels = { openLabel: 'Open artist links', groupLabel: 'Artist links', closeLabel: 'Close', emptyLabel: 'No artist links' };

it('shows the submitted links using the same normalized destinations as the arena', () => {
  render(<GalleryArtistLinks {...labels} track={{ artist: 'NOVA', instagram_username: '@nova.music',
    instagram_reel_url: 'https://instagram.com/reel/Example/', youtube_url: 'https://youtu.be/dQw4w9WgXcQ',
    spotify_url: 'https://open.spotify.com/intl-it/track/4uLU6hMCjMI75M1A2tKUQC' }} />);
  fireEvent.click(screen.getByRole('button', { name: labels.openLabel }));
  expect(screen.getByRole('dialog', { name: 'Artist links: NOVA' })).toBeInTheDocument();
  for (const [name, href] of [
    ['@nova.music', 'https://www.instagram.com/nova.music/'],
    ['Reel Instagram', 'https://www.instagram.com/reel/Example/'],
    ['YouTube', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['Spotify', 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC'],
  ]) {
    const link = screen.getByRole('link', { name });
    expect(link).toHaveAttribute('href', href);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  }
  fireEvent.click(screen.getByRole('button', { name: labels.closeLabel }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('shows only links actually provided by this artist', () => {
  render(<GalleryArtistLinks {...labels} track={{ artist: 'LYRA', instagram_username: 'lyra.wav' }} />);
  fireEvent.click(screen.getByRole('button', { name: labels.openLabel }));
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(screen.getByRole('link', { name: '@lyra.wav' })).toBeInTheDocument();
});

it('keeps the control unavailable when there are no valid submitted links', () => {
  render(<GalleryArtistLinks {...labels} track={{ artist: 'KAZE', youtube_url: 'javascript:alert(1)',
    spotify_url: 'https://example.com/track/4uLU6hMCjMI75M1A2tKUQC' }} />);
  expect(screen.getByRole('button', { name: labels.emptyLabel })).toBeDisabled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
