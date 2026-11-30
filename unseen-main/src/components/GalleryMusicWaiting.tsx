import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '@/i18n/I18nProvider';
import { galleryCopy } from '@/i18n/gallery-copy';
import '@/gallery-music-waiting.css';

export default function GalleryMusicWaiting() {
  const { locale } = useI18n();
  const copy = galleryCopy[locale];
  return <section className="gallery-music-waiting" aria-label={copy.emptyLabel}>
    <div className="gallery-music-waiting-art" aria-hidden="true"><div className="gallery-music-waiting-vinyl"><span>UNSEEN</span><small>SOUND COLLECTION</small></div></div>
    <div className="gallery-music-waiting-copy">
      <p className="gallery-music-waiting-label">{copy.emptyLabel}</p>
      <h2>{copy.emptyTitle}</h2>
      <p>{copy.emptyMusic}</p>
      <Link to="/campionato?tipo=musica">{copy.discover}<ArrowUpRight size={17} aria-hidden="true" /></Link>
    </div>
  </section>;
}
