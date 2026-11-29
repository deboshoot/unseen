import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useGalleryTransport } from './useGalleryTransport';

const works = [{ audio: '/one.wav' }, { audio: '/two.wav' }, { audio: '/three.wav' }, {}];

function Player() {
  const player = useGalleryTransport(works, 0, false, 'Audio unavailable');
  return <>
    <audio ref={player.audio} src={works[player.index].audio} {...player.mediaEvents} />
    <button onClick={() => player.finishMovement(player.phase)}>Finish movement</button>
    <output>{player.index} {player.phase}</output>
    <span data-testid="selection">{player.selectedIndex}</span>
    <button onClick={player.toggle}>{player.wantsPlay ? 'Pause' : 'Play'}</button>
    <button onClick={() => player.cue()}>Place record</button>
    <button onClick={() => player.skip(1)}>Next</button>
    <button onClick={() => player.skip(-1, true)}>Previous track</button>
    <button onClick={() => player.finishMovement('ejecting')}>Late ejection</button>
  </>;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

const click = (name: string) => act(() => screen.getByRole('button', { name }).click());
const nextPhase = () => click('Finish movement');

it('finishes a month change even when offscreen CSS animation events never arrive', () => {
  render(<Player />);
  click('Next');
  act(() => vi.advanceTimersByTime(120));
  click('Next');
  act(() => vi.advanceTimersByTime(160));
  expect(screen.getByRole('status')).toHaveTextContent('2 inserting');
  act(() => vi.advanceTimersByTime(230));
  act(() => vi.advanceTimersByTime(130));
  expect(screen.getByRole('status')).toHaveTextContent('2 paused');
  expect(screen.getByTestId('selection')).toHaveTextContent('2');
});

it('updates the selected month immediately while the outgoing record is still lifting', () => {
  render(<Player />);
  click('Next');
  expect(screen.getByTestId('selection')).toHaveTextContent('1');
  expect(screen.getByRole('status')).toHaveTextContent('0 lifting');
  click('Next');
  expect(screen.getByTestId('selection')).toHaveTextContent('2');
  expect(screen.getByRole('status')).toHaveTextContent('0 lifting');
  for (let i = 0; i < 4; i++) nextPhase();
  expect(screen.getByRole('status')).toHaveTextContent('2 paused');
});

it('places the opening record silently and returns to idle with the same selection', () => {
  render(<Player />);
  click('Place record');
  expect(screen.getByRole('status')).toHaveTextContent('0 inserting');
  nextPhase();
  expect(screen.getByRole('status')).toHaveTextContent('0 lowering');
  nextPhase();
  expect(screen.getByRole('status')).toHaveTextContent('0 idle');
  expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
});

it('honors Play and a new selection during arrival, starting only the requested record', () => {
  render(<Player />);
  click('Place record');
  click('Play');
  click('Next');
  nextPhase();
  nextPhase();
  expect(screen.getByRole('status')).toHaveTextContent('0 lifting');
  for (let i = 0; i < 4; i++) nextPhase();
  expect(document.querySelector('audio')).toHaveAttribute('src', '/two.wav');
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
});

it('commits the latest selection at insertion and resumes only the final record', () => {
  render(<Player />);
  click('Play');
  click('Next');
  click('Next');
  expect(screen.getByRole('status')).toHaveTextContent('0 lifting');
  nextPhase();
  expect(screen.getByRole('status')).toHaveTextContent('0 ejecting');
  nextPhase();
  expect(screen.getByRole('status')).toHaveTextContent('2 inserting');
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
  nextPhase();
  nextPhase();
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
  expect(document.querySelectorAll('audio')).toHaveLength(1);
  expect(document.querySelector('audio')).toHaveAttribute('src', '/three.wav');
});

it('honors a pause during insertion even when another selection is queued', () => {
  render(<Player />);
  click('Play');
  click('Next');
  nextPhase();
  nextPhase();
  click('Next');
  click('Pause');
  nextPhase();
  nextPhase();
  expect(screen.getByRole('status')).toHaveTextContent('1 lifting');
  for (let i = 0; i < 4; i++) nextPhase();
  expect(screen.getByRole('status')).toHaveTextContent('2 paused');
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
});

it('keeps playback intent when the outgoing excerpt ends during the lift', () => {
  const { container } = render(<Player />);
  click('Play');
  click('Next');
  const media = container.querySelector('audio')!;
  Object.defineProperty(media, 'ended', { value: true });
  act(() => { media.dispatchEvent(new Event('ended')); });
  for (let i = 0; i < 4; i++) nextPhase();
  expect(media).toHaveAttribute('src', '/two.wav');
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
});

it('skips silent sleeves on the transport and ignores an out-of-order animation completion', () => {
  render(<Player />);
  click('Previous track');
  click('Late ejection');
  expect(screen.getByRole('status')).toHaveTextContent('0 lifting');
  for (let i = 0; i < 4; i++) nextPhase();
  expect(screen.getByRole('status')).toHaveTextContent('2 paused');
  click('Next');
  for (let i = 0; i < 4; i++) nextPhase();
  expect(screen.getByRole('status')).toHaveTextContent('3 paused');
  expect(document.querySelector('audio')).not.toHaveAttribute('src');
});
