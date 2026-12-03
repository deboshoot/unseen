import { useRef, type CSSProperties, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { LockKeyhole, Plus, Trophy, X } from 'lucide-react';
import { arenaPath, feederNumbers, isMatchOpen, matchCenter, revealedChampionshipEntries, type ChampionshipData, type ChampionshipKind, type ChampionshipMatch } from '@/lib/championship';
import { useI18n } from '@/i18n/I18nProvider';
import { championshipCopy } from '@/i18n/championship-copy';
import { formatVotePercentage } from '@/lib/vote-percentage';
import ChampionshipEntryImage from './ChampionshipEntryImage';

export default function ChampionshipBracket({ data, kind, now, admin = false, editorial = false, onSeedClick, activeSeed }: { data?: ChampionshipData; kind: ChampionshipKind; now: number; admin?: boolean; editorial?: boolean; onSeedClick?: (seed: number) => void; activeSeed?: number | null }) {
  const { locale } = useI18n();
  const copy = championshipCopy[locale];
  const entries = new Map(data?.entries.map(entry => [entry.id, entry]));
  const revealed = revealedChampionshipEntries(data, now);
  const columnStep = editorial ? 316 : 270;
  const matchWidth = editorial ? 244 : 218;
  const matchHeight = editorial ? 104 : 88;
  const boardWidth = editorial ? columnStep * 3 + matchWidth : 1044;
  const boardHeight = editorial ? 1104 : 942;
  const center = (round: number, position: number) => editorial ? 108 + (matchCenter(round, position) - 96) * 132 / 112 : matchCenter(round, position);
  const matches: ChampionshipMatch[] = data?.matches?.length ? data.matches : Array.from({ length: 15 }, (_, i) => {
    const number = i + 1;
    const round = number <= 8 ? 1 : number <= 12 ? 2 : number <= 14 ? 3 : 4;
    return { id: `placeholder-${number}`, number, round, position: number - [0, 0, 8, 12, 14][round], championship_id: '', entry_1_id: null, entry_2_id: null, winner_id: null, votes_1: 0, votes_2: 0, start_at: '', end_at: '', resolved_at: null, tie_break: null };
  });
  const drag = useRef<{ id: number; x: number; left: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    suppressClick.current = false;
    const viewport = event.currentTarget;
    if (event.pointerType !== 'mouse' || event.button !== 0 || viewport.scrollWidth <= viewport.clientWidth) return;
    // Let the horizontal scrollbar retain its native mouse behavior.
    if (event.clientY >= viewport.getBoundingClientRect().top + viewport.clientHeight) return;
    drag.current = { id: event.pointerId, x: event.clientX, left: viewport.scrollLeft, moved: false };
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    delete event.currentTarget.dataset.dragging;
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = drag.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    if (!(event.buttons & 1)) { endDrag(event); return; }
    const distance = event.clientX - gesture.x;
    if (!gesture.moved && Math.abs(distance) < 6) return;
    const viewport = event.currentTarget;
    if (!gesture.moved) {
      gesture.moved = true;
      suppressClick.current = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.dataset.dragging = 'true';
    }
    event.preventDefault();
    viewport.scrollLeft = gesture.left - distance;
  };

  return <div className="champ-bracket-scroll" tabIndex={0} role="region" aria-label={copy.bracket}
    onPointerDown={editorial ? startDrag : undefined} onPointerMove={editorial ? moveDrag : undefined}
    onPointerUp={editorial ? endDrag : undefined} onPointerCancel={editorial ? endDrag : undefined}
    onLostPointerCapture={editorial ? endDrag : undefined}
    onPointerLeave={editorial ? event => { if (!drag.current?.moved) endDrag(event); } : undefined}
    onDragStart={editorial ? event => event.preventDefault() : undefined}
    onClickCapture={editorial ? event => {
      if (suppressClick.current && event.detail !== 0) {
        event.preventDefault();
        event.stopPropagation();
      }
    } : undefined}>
    <div className="champ-bracket" style={{ width: boardWidth, height: boardHeight }}>
      {copy.rounds.map((label, i) => <h3 key={label} className="champ-round-label" style={{ left: i * columnStep }}>{label}<span>{[8, 4, 2, 1][i]} {[8, 4, 2, 1][i] === 1 ? copy.match : copy.matches}</span></h3>)}
      <svg className="champ-connectors" viewBox={`0 0 ${boardWidth} ${boardHeight}`} preserveAspectRatio="none" aria-hidden="true">
        {matches.filter(match => match.round < 4).map(match => {
          const parentPosition = Math.ceil(match.position / 2);
          const gap = editorial ? 8 : 0;
          const fromX = (match.round - 1) * columnStep + matchWidth + gap;
          const toX = match.round * columnStep - gap;
          const junction = (fromX + toX) / 2;
          const fromY = center(match.round, match.position);
          const toY = center(match.round + 1, parentPosition);
          return <path key={match.id} className={match.winner_id ? 'is-filled' : ''} d={`M ${fromX} ${fromY} H ${junction} V ${toY} H ${toX}`} />;
        })}
      </svg>
      {matches.map(match => {
        const live = data?.championship && isMatchOpen(match, data.championship, now);
        const showPercentages = Boolean(match.resolved_at || data?.my_votes.some(vote => vote.match_id === match.id));
        const feeders = feederNumbers(match);
        const url = live && data?.championship && !onSeedClick ? `${arenaPath(kind)}?campionato=${data.championship.id}&match=${match.id}` : null;
        const content = <>
          <div className="champ-match-label"><span>#{String(match.number).padStart(2, '0')}</span><span>{live ? copy.live : match.winner_id ? '✓' : match.start_at ? new Date(match.start_at).toLocaleDateString(locale, { day: '2-digit', month: 'short' }) : '48h'}</span></div>
          {[match.entry_1_id, match.entry_2_id].map((id, slot) => {
            const entry = id ? entries.get(id) : null;
            const lost = Boolean(entry && match.winner_id && match.winner_id !== id);
            const won = entry && match.winner_id === id;
            const seed = (match.position - 1) * 2 + slot + 1;
            const percentage = showPercentages ? (slot === 0 ? match.vote_percentages?.slot_1 : match.vote_percentages?.slot_2) : undefined;
            const body = <>
              <div className="champ-entry-image">{entry && !(data?.recoveryAt && entry.image_url.startsWith('https://mpqphroecgfwonclmkyb.supabase.co/storage/')) ? <ChampionshipEntryImage src={entry.image_url} alt="" locked={!admin && !onSeedClick && !revealed.has(entry.id)} compact /> : <span>{entry ? String(entry.seed).padStart(2, '0') : match.round === 1 ? String((match.position - 1) * 2 + slot + 1).padStart(2, '0') : '·'}</span>}{lost && <X size={22} aria-label={copy.lost} />}</div>
              <div className="champ-entry-text">
                <strong title={entry?.title}>{entry?.title || (match.round === 1 ? `${copy.slot} ${seed}` : `${copy.waiting} #${editorial ? String(feeders[slot]).padStart(2, '0') : feeders[slot]}`)}</strong>
                {(!editorial || entry) && <span>{entry ? `#${entry.seed} · ${entry.artist}` : '—'}</span>}
              </div>
              {onSeedClick && match.round === 1 ? <Plus size={13} /> : entry && <span className="champ-entry-votes">{admin ? (slot === 0 ? match.votes_1 : match.votes_2) ?? '—' : percentage != null ? `${formatVotePercentage(percentage, locale)}%` : live && !showPercentages ? <LockKeyhole size={12} aria-label={copy.secretVotes} /> : <span className="text-muted-foreground/60">—</span>}{won && <Trophy size={10} />}</span>}
            </>;
            const className = `champ-entry ${!entry ? 'is-awaiting' : ''} ${lost ? 'is-lost' : ''} ${won ? 'is-winner' : ''} ${activeSeed === seed && match.round === 1 ? 'is-editing' : ''}`;
            return onSeedClick && match.round === 1 ? <button key={slot} type="button" className={`${className} champ-seed-button`} onClick={() => onSeedClick(seed)} aria-label={`Scegli partecipante posizione ${seed}${entry ? `: ${entry.title}` : ''}`}>{body}</button> : <div key={slot} className={className}>{body}</div>;
          })}
          {match.tie_break && <span className="champ-tie" title={copy.tie}>{copy.tie}</span>}
        </>;
        const matchY = center(match.round, match.position);
        const style = {
          left: (match.round - 1) * columnStep,
          top: matchY - matchHeight / 2,
          width: matchWidth,
          height: matchHeight,
          '--champ-node-top': `${matchY / boardHeight * 100}%`,
        } as CSSProperties;
        return url ? <Link key={match.id} to={url} style={style} className="champ-match is-live" aria-label={`${copy.view} ${match.number}`}>{content}</Link> : <div key={match.id} style={style} className={`champ-match${data?.championship ? '' : ' is-placeholder'}`}>{content}</div>;
      })}
    </div>
  </div>;
}
