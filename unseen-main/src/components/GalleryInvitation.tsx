import { ArrowDownRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '@/i18n/I18nProvider';
import { galleryCopy } from '@/i18n/gallery-copy';
import type { ChampionshipKind } from '@/lib/championship';
import '@/gallery-invitation.css';

export default function GalleryInvitation({ kind }: { kind: ChampionshipKind }) {
  const { locale } = useI18n();
  const text = galleryCopy[locale];

  return <footer className="gallery-invitation">
    <div>
      <p className="gallery-invitation-label">{text.footerLabel}</p>
      <h2>{text.footerTitle}<br /><em>{text.footerEmphasis}</em></h2>
    </div>
    <div className="gallery-invitation-action">
      <p>{text.footerNote}</p>
      <Link to={kind === 'music' ? '/submit?tipo=musica' : '/submit'}>
        {kind === 'music' ? text.submitMusic : text.submitPhoto}
        <ArrowDownRight size={20} aria-hidden="true" />
      </Link>
    </div>
    <span className="gallery-invitation-signature" aria-hidden="true">UNSEEN</span>
  </footer>;
}
