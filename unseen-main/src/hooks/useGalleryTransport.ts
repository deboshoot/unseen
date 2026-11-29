import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useMusicAnalyser } from './useMusicAnalyser';

type Movement = 'lifting' | 'ejecting' | 'inserting' | 'lowering';
export type GalleryPhase = Movement | 'idle' | 'playing' | 'paused';
const moving = (phase: GalleryPhase): phase is Movement => phase !== 'idle' && phase !== 'playing' && phase !== 'paused';
export const galleryRecordChangeDuration = { lifting: 90, ejecting: 130, inserting: 200, lowering: 100 };

export function useGalleryTransport(works: readonly { audio?: string }[], start: number, reduced: boolean, errorMessage: string) {
  const audio = useRef<HTMLAudioElement>(null);
  const target = useRef(start);
  const current = useRef(start);
  const phaseRef = useRef<GalleryPhase>('idle');
  const afterPlacement = useRef<'idle' | 'paused'>('paused');
  const intent = useRef(false);
  const request = useRef(0);
  const [index, setIndex] = useState(start);
  const [selectedIndex, setSelectedIndex] = useState(start);
  const [isChangingRecord, setIsChangingRecord] = useState(false);
  const [phase, setPhase] = useState<GalleryPhase>('idle');
  const [wantsPlay, setWantsPlay] = useState(false);
  const { signal, prepareAudio, fade } = useMusicAnalyser(true);

  const move = useCallback((next: GalleryPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);
  const want = useCallback((next: boolean) => {
    intent.current = next;
    setWantsPlay(next);
  }, []);
  const stop = useCallback(() => {
    request.current++;
    want(false);
    audio.current?.pause();
    if (!moving(phaseRef.current)) move('paused');
  }, [move, want]);
  const play = useCallback(() => {
    const media = audio.current;
    if (!media || !works[current.current].audio) return;
    const token = ++request.current;
    want(true);
    fade(media, 0, 0);
    void media.play().catch(error => {
      if (token !== request.current || audio.current !== media) return;
      stop();
      if (error.name !== 'AbortError') toast.error(errorMessage);
    });
  }, [works, errorMessage, stop, want, fade]);

  function toggle() {
    if (intent.current) { stop(); return; }
    if (!audio.current || !works[target.current].audio) return;
    prepareAudio(audio.current);
    want(true);
    if (!moving(phaseRef.current)) play();
  }

  function select(next: number) {
    if (target.current === next) return;
    setSelectedIndex(next);
    setIsChangingRecord(true);
    afterPlacement.current = 'paused';
    target.current = next;
    if (moving(phaseRef.current)) return;
    request.current++;
    move('lifting');
    if (audio.current) fade(audio.current, 0, reduced ? 0 : .06);
  }

  const cue = useCallback((alreadySeated = false) => {
    const stage = phaseRef.current;
    if (intent.current || (stage !== 'idle' && stage !== 'paused')) return;
    afterPlacement.current = stage;
    move(alreadySeated ? 'lifting' : 'inserting');
  }, [move]);
  function skip(direction: number, audioOnly = false) {
    for (let step = 1; step <= works.length; step++) {
      const next = (target.current + direction * step + works.length) % works.length;
      if (!audioOnly || works[next].audio) { select(next); return; }
    }
  }

  const finishMovement = useCallback((completed: string) => {
    const stage = phaseRef.current;
    if (completed !== stage || !moving(stage)) return;
    if (stage === 'lifting') {
      audio.current?.pause();
      move('ejecting');
    } else if (stage === 'ejecting') {
      current.current = target.current;
      setIndex(current.current);
      move('inserting');
    } else if (stage === 'inserting') move('lowering');
    else if (target.current !== current.current) move('lifting');
    else {
      setIsChangingRecord(false);
      move(afterPlacement.current);
      if (intent.current && works[current.current].audio) play();
      else want(false);
    }
  }, [works, move, want, play]);

  useEffect(() => {
    if (reduced && moving(phase)) finishMovement(phase);
  }, [phase, reduced, finishMovement]);

  useEffect(() => {
    if (!isChangingRecord || reduced || !moving(phase)) return;
    // Browsers throttle offscreen CSS animation events when users are browsing the months below the deck.
    // Drive selection timing independently so an unseen animation cannot delay navigation or playback.
    const timer = window.setTimeout(() => finishMovement(phase), galleryRecordChangeDuration[phase] + 16);
    return () => window.clearTimeout(timer);
  }, [isChangingRecord, phase, reduced, finishMovement]);

  useEffect(() => {
    const media = audio.current;
    return () => media?.pause();
  }, []);

  const mediaEvents = {
    onPlaying() {
      const media = audio.current;
      if (intent.current && media && !media.paused && !moving(phaseRef.current)) {
        fade(media, 1, .16);
        move('playing');
      }
    },
    onWaiting() {
      if (phaseRef.current === 'playing') move('paused');
    },
    onPause() {
      if (audio.current?.paused && !moving(phaseRef.current)) { want(false); move('paused'); }
    },
    onEnded() { if (audio.current?.ended && !moving(phaseRef.current)) stop(); },
    onError() {
      if (!audio.current?.error || !works[current.current].audio) return;
      stop();
      toast.error(errorMessage);
    },
  };
  return { audio, index, selectedIndex, isChangingRecord, phase, wantsPlay, signal, cue, select, skip, stop, toggle, mediaEvents, finishMovement };
}
