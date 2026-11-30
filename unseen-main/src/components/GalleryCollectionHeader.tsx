import { useI18n } from '@/i18n/I18nProvider';
import { galleryDemoCopy } from '@/i18n/gallery-demo-copy';
import type { ChampionshipKind } from '@/lib/championship';
import GalleryExhibitionHeading from './GalleryExhibitionHeading';
import GallerySectionNav from './GallerySectionNav';
import '@/gallery-collection-header.css';

export default function GalleryCollectionHeader({ active, onChange }: {
  active: ChampionshipKind;
  onChange: (kind: ChampionshipKind) => void;
}) {
  const { locale } = useI18n();
  const copy = galleryDemoCopy[locale];
  return <div className="gallery-collection-header">
    <div className="gallery-collection-toolbar"><GallerySectionNav active={active} copy={copy} onChange={onChange} /></div>
    <GalleryExhibitionHeading title={active === 'photo' ? copy.photoHeading : copy.musicHeading}
      collection={copy.collection} intro={active === 'photo' ? copy.photoIntro : copy.musicIntro} />
  </div>;
}
