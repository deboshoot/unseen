import { useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Locale } from '@/i18n';
import type { galleryDemoCopy } from '@/i18n/gallery-demo-copy';

type Work = { id: string; title: string; artist: string; image: string };

export default function GalleryPhotoHistory({ works, copy, locale, onOpen }: {
  works: readonly Work[];
  copy: (typeof galleryDemoCopy)['it'];
  locale: Locale;
  onOpen: (work: Work, button: HTMLButtonElement) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  if (works.length < 2) return null;
  // The private preview uses the same dated exhibits as the month timeline.
  const archive = works.map((work, index) => ({ work, date: new Date(Date.UTC(2026, 10 - index, 1)) }));
  const visible = expanded ? archive : archive.slice(1, 4);
  const formatMonth = (date: Date) => {
    const month = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
    return month.charAt(0).toUpperCase() + month.slice(1);
  };

  return <section className="gallery-demo-photo-history" aria-labelledby="photo-history-title">
    <header className="previous-winners-heading">
      <h2 id="photo-history-title">{expanded ? copy.photoHeading.join(' ') : copy.previousWinners}</h2>
      <button type="button" aria-expanded={expanded} aria-controls="photo-winners" onClick={() => setExpanded(value => !value)}>
        {expanded ? copy.collapse : copy.viewAll}<ArrowRight aria-hidden="true" />
      </button>
    </header>
    <ul id="photo-winners" className="previous-winners-cards previous-photo-cards" data-expanded={expanded}>
      {visible.map(({ work, date }) => <li key={work.id}>
        <button type="button" className="previous-photo" aria-label={`${copy.open} ${work.title} · ${work.artist}`}
          onClick={event => onOpen(work, event.currentTarget)}>
          <span className="previous-photo-artwork" aria-hidden="true">
            <span className="previous-photo-frame"><img src={work.image} alt="" draggable={false} loading="lazy" width={510} height={510} /></span>
          </span>
          <span className="previous-winner-caption">
            <time dateTime={date.toISOString().slice(0, 7)}>{formatMonth(date)}</time><strong>{work.title}</strong><small>{work.artist}</small>
            <span className="previous-winner-play" aria-hidden="true"><ArrowUpRight /></span>
          </span>
        </button>
      </li>)}
    </ul>
  </section>;
}
