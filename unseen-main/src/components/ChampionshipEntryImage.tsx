import { LockKeyhole } from 'lucide-react';
import { useI18n } from '@/i18n/I18nProvider';
import { championshipCopy } from '@/i18n/championship-copy';
import RecoveryImage from './RecoveryImage';

export default function ChampionshipEntryImage({ src, alt, locked, compact = false, recovery = false }: {
  src: string; alt: string; locked: boolean; compact?: boolean; recovery?: boolean;
}) {
  const { locale } = useI18n();
  const copy = championshipCopy[locale];
  // Keep the lock legible even when the recovery snapshot cannot load this photo.
  const missing = recovery && src.startsWith('https://mpqphroecgfwonclmkyb.supabase.co/storage/');
  return <>
    {!(locked && missing) && <RecoveryImage recovery={recovery} src={src} alt={locked ? '' : alt}
      aria-hidden={locked || undefined} loading="lazy" draggable={locked ? false : undefined}
      className={locked ? 'champ-image-locked' : undefined} />}
    {locked && <span className={`champ-image-lock${compact ? ' is-compact' : ''}`} role="img" aria-label={copy.hiddenPhoto} title={copy.revealPhoto}>
      {!compact && <span className="champ-image-wordmark" aria-hidden="true">UNSEEN</span>}
      <LockKeyhole size={compact ? 12 : 16} strokeWidth={1.3} aria-hidden="true" />
    </span>}
  </>;
}
