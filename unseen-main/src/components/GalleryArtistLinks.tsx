import { useLayoutEffect, useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Link2, X } from 'lucide-react';
import { normalizeInstagram, normalizeMusicLink, type MusicSocials } from '@/lib/music-links';
import MusicSocialLinks from './MusicSocialLinks';

type Props = {
  track: MusicSocials & { artist: string };
  openLabel: string;
  groupLabel: string;
  closeLabel: string;
  emptyLabel: string;
  onOpenChange?: (open: boolean) => void;
};

export default function GalleryArtistLinks({ track, openLabel, groupLabel, closeLabel, emptyLabel, onOpenChange }: Props) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const hasLinks = Boolean(normalizeInstagram(track.instagram_username ?? '') ||
    normalizeMusicLink(track.instagram_reel_url ?? '', 'reel') ||
    normalizeMusicLink(track.youtube_url ?? '', 'youtube') ||
    normalizeMusicLink(track.spotify_url ?? '', 'spotify'));

  useLayoutEffect(() => {
    if (!open) return;
    const position = () => {
      const button = trigger.current?.getBoundingClientRect();
      const player = trigger.current?.closest('.listening-player')?.getBoundingClientRect();
      setOffset(button && player && window.innerWidth - player.right >= 56
        ? player.right + 8 - (button.right - 44) : 0);
    };
    position();
    window.addEventListener('resize', position);
    return () => window.removeEventListener('resize', position);
  }, [open]);

  return <Popover.Root open={open} onOpenChange={value => { setOpen(value); onOpenChange?.(value); }}>
    <Popover.Trigger asChild>
      <button ref={trigger} type="button" className="listening-share" disabled={!hasLinks}
        aria-label={hasLinks ? open ? closeLabel : openLabel : emptyLabel} title={hasLinks ? open ? closeLabel : openLabel : emptyLabel}>
        {open ? <X size={20} strokeWidth={1.65} /> : <Link2 size={20} strokeWidth={1.65} />}
      </button>
    </Popover.Trigger>
    <Popover.Portal container={trigger.current?.closest<HTMLElement>('.gallery-demo')}>
      <Popover.Content className="gallery-artist-links" align="end" sideOffset={10} collisionPadding={12} style={{ translate: `${offset}px 0` }}
        aria-label={`${groupLabel}: ${track.artist}`}>
        <MusicSocialLinks track={track} />
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}
