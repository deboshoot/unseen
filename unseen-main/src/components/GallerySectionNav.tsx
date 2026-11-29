import type { galleryDemoCopy } from '@/i18n/gallery-demo-copy';

export default function GallerySectionNav({ active, copy, onChange }: {
  active: 'music' | 'photo';
  copy: (typeof galleryDemoCopy)['it'];
  onChange: (section: 'music' | 'photo') => void;
}) {
  return <nav className="gallery-section-nav" aria-label={copy.categories}>
    <button type="button" aria-pressed={active === 'music'} onClick={() => onChange('music')}>{copy.musicLabel}</button>
    <button type="button" aria-pressed={active === 'photo'} onClick={() => onChange('photo')}>{copy.photography}</button>
  </nav>;
}
