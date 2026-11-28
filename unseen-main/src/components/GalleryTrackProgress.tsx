import { memo, useEffect, useRef, useState, type RefObject } from 'react';
import type { MusicSignal } from '@/hooks/useMusicAnalyser';
import { formatAudioTime } from '@/lib/music';
import MusicWaveform from './MusicWaveform';

type Props = {
  audio: RefObject<HTMLAudioElement>;
  signal: MusicSignal | null;
  reduced: boolean;
  seekLabel: string;
};
const Waveform = memo(MusicWaveform);

export default function GalleryTrackProgress({ audio, signal, reduced, seekLabel }: Props) {
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const line = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const media = audio.current;
    const track = line.current;
    if (!media || !track) return;
    let frame = 0;
    const draw = () => {
      const fraction = media.duration > 0 ? Math.min(1, media.currentTime / media.duration) : 0;
      track.style.setProperty('--fraction', String(fraction));
    };
    const syncTime = () => {
      setPosition(media.currentTime);
      draw();
    };
    const syncDuration = () => {
      setDuration(Number.isFinite(media.duration) ? media.duration : 0);
      syncTime();
    };
    const tick = () => { draw(); frame = requestAnimationFrame(tick); };
    const start = () => {
      if (!frame && !reduced && !document.hidden && !media.paused && !media.ended && !media.seeking &&
          media.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) frame = requestAnimationFrame(tick);
    };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; syncTime(); };
    const visibility = () => { if (document.hidden) stop(); else start(); };
    const starts = ['playing', 'seeked'];
    const stops = ['pause', 'ended', 'waiting', 'seeking', 'emptied', 'error'];
    starts.forEach(event => media.addEventListener(event, start));
    stops.forEach(event => media.addEventListener(event, stop));
    media.addEventListener('timeupdate', syncTime);
    media.addEventListener('durationchange', syncDuration);
    document.addEventListener('visibilitychange', visibility);
    syncDuration();
    start();
    return () => {
      cancelAnimationFrame(frame);
      starts.forEach(event => media.removeEventListener(event, start));
      stops.forEach(event => media.removeEventListener(event, stop));
      media.removeEventListener('timeupdate', syncTime);
      media.removeEventListener('durationchange', syncDuration);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [audio, reduced]);

  return <div className="listening-seek">
    <span className="listening-elapsed">{formatAudioTime(position)}</span>
    <Waveform signal={signal} appearance="arena" />
    <span className="listening-duration">{duration ? formatAudioTime(duration) : '–:––'}</span>
    <div className="listening-scrubber">
      <span className="listening-progress-line" ref={line} aria-hidden="true">
        <span className="listening-progress-fill" /><span className="listening-progress-head" />
      </span>
      <input type="range" min={0} max={duration || 1} step={0.05} disabled={!duration} value={Math.min(position, duration)}
        aria-label={seekLabel} aria-valuetext={formatAudioTime(position)} onChange={e => {
          const value = e.currentTarget.valueAsNumber;
          if (!audio.current || !duration) return;
          audio.current.currentTime = value;
          setPosition(value);
          line.current?.style.setProperty('--fraction', String(value / duration));
        }} />
    </div>
  </div>;
}
