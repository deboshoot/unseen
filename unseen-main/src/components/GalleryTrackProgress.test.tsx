import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import GalleryTrackProgress from './GalleryTrackProgress';

afterEach(cleanup);

it('shows preloaded media time before play and lets the listener seek while paused', () => {
  const media = document.createElement('audio');
  Object.defineProperty(media, 'duration', { value: 83 });
  media.currentTime = 13;
  render(<GalleryTrackProgress audio={{ current: media }} signal={null} reduced seekLabel="Posizione" />);
  const slider = screen.getByRole('slider', { name: 'Posizione' });
  expect(slider).toBeEnabled();
  expect(slider).toHaveValue('13');
  expect(screen.getByText('1:23')).toBeVisible();
  fireEvent.change(slider, { target: { value: '42' } });
  expect(media.currentTime).toBe(42);
  expect(slider).toHaveAttribute('aria-valuetext', '0:42');
});

it('enables seeking when metadata arrives and follows the media clock', () => {
  const media = document.createElement('audio');
  render(<GalleryTrackProgress audio={{ current: media }} signal={null} reduced seekLabel="Posizione" />);
  const slider = screen.getByRole('slider');
  expect(slider).toBeDisabled();
  Object.defineProperty(media, 'duration', { value: 20 });
  fireEvent.durationChange(media);
  expect(slider).toBeEnabled();
  expect(slider).toHaveAttribute('max', '20');
  media.currentTime = 3.5;
  fireEvent.timeUpdate(media);
  expect(slider).toHaveValue('3.5');
  expect(slider).toHaveAttribute('aria-valuetext', '0:03');
});
