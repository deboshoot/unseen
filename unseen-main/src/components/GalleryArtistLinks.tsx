import { useRef } from 'react';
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
};

export default function GalleryArtistLinks({ track, openLabel, groupLabel, closeLabel, emptyLabel }: Props) {
  const trigger = useRef<HTMLButtonElement>(null);
  const hasLinks = Boolean(normalizeInstagram(track.instagram_username ?? '') ||
    normalizeMusicLink(track.instagram_reel_url ?? '', 'reel') ||
    normalizeMusicLink(track.youtube_url ?? '', 'youtube') ||
    normalizeMusicLink(track.spotify_url ?? '', 'spotify'));

  return <Popover.Root>
    <Popover.Trigger asChild>
      <button ref={trigger} type="button" className="listening-share" disabled={!hasLinks}
        aria-label={hasLinks ? openLabel : emptyLabel} title={hasLinks ? openLabel : emptyLabel}>
        <Link2 size={20} strokeWidth={1.65} />
      </button>
    </Popover.Trigger>
    <Popover.Portal container={trigger.current?.closest<HTMLElement>('.gallery-demo')}>
      <Popover.Content className="gallery-artist-links" align="end" sideOffset={10} collisionPadding={12}
        aria-label={`${groupLabel}: ${track.artist}`}>
        <header><p>{track.artist}</p><Popover.Close aria-label={closeLabel}><X size={17} /></Popover.Close></header>
        <MusicSocialLinks track={track} />
        <Popover.Arrow className="gallery-artist-links-arrow" />
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}
