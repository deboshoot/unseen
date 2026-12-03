import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { championshipFixture, fixtureNow } from '@/test/championship-fixture';
import ChampionshipBracket from './ChampionshipBracket';
vi.mock('@/i18n/I18nProvider', () => ({ useI18n: () => ({ locale: 'it' }) }));
afterEach(cleanup);
describe('public championship bracket', () => {
  it.each(['photo', 'music'] as const)('preserves localized decimal percentages in the %s bracket', kind => {
    const data = championshipFixture();
    data.my_votes = [{ match_id: 'match-1', vote_slot: 1 }];
    data.matches[0].vote_percentages = { slot_1: 33.33, slot_2: 66.67 };
    render(<MemoryRouter><ChampionshipBracket data={data} kind={kind} now={fixtureNow} /></MemoryRouter>);
    expect(screen.getByText('33,33%')).toBeInTheDocument();
    expect(screen.getByText('66,67%')).toBeInTheDocument();
    expect(screen.queryByLabelText('Vota per vedere le percentuali')).not.toBeInTheDocument();
  });

  it('hides live results before voting, then shows percentages for a resolved match without exposing counts', () => {
    const data = championshipFixture(); data.matches[0].votes_1 = 532; data.matches[0].votes_2 = 341;
    data.matches[0].vote_percentages = { slot_1: 61, slot_2: 39 };
    const { container, rerender } = render(<MemoryRouter><ChampionshipBracket data={data} kind="photo" now={fixtureNow} /></MemoryRouter>);
    expect(screen.queryByText('532')).not.toBeInTheDocument();
    expect(screen.queryByText('61%')).not.toBeInTheDocument();
    expect(screen.getAllByLabelText('Vota per vedere le percentuali')).toHaveLength(2);
    expect(container.querySelectorAll('.champ-match:not(.is-live) .champ-entry-votes .lucide-lock-keyhole')).toHaveLength(0);
    data.matches[0].resolved_at = new Date(fixtureNow + 48 * 3600000).toISOString();
    rerender(<MemoryRouter><ChampionshipBracket data={data} kind="photo" now={fixtureNow + 48 * 3600000} /></MemoryRouter>);
    expect(screen.getByText('61%')).toBeInTheDocument();
    expect(screen.getByText('39%')).toBeInTheDocument();
    expect(screen.queryByText('532')).not.toBeInTheDocument();
    expect(screen.queryByText('341')).not.toBeInTheDocument();
  });
  it('shows live percentages only for the match the user has voted in', () => {
    const data = championshipFixture();
    data.my_votes = [{ match_id: 'match-1', vote_slot: 1 }];
    data.matches[0].vote_percentages = { slot_1: 48, slot_2: 52 };
    data.matches[1].vote_percentages = { slot_1: 61, slot_2: 39 };
    render(<MemoryRouter><ChampionshipBracket data={data} kind="music" now={fixtureNow} /></MemoryRouter>);
    expect(screen.getByText('48%')).toBeInTheDocument();
    expect(screen.getByText('52%')).toBeInTheDocument();
    expect(screen.queryByText('61%')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Vota per vedere le percentuali')).not.toBeInTheDocument();
  });
  it('keeps missing percentages unavailable instead of substituting raw counts, and handles zero votes', () => {
    const data = championshipFixture();
    Object.assign(data.matches[0], { resolved_at: new Date(fixtureNow).toISOString(), votes_1: 532, votes_2: 341 });
    const { container, rerender } = render(<MemoryRouter><ChampionshipBracket data={data} kind="photo" now={fixtureNow} /></MemoryRouter>);
    expect(container.querySelectorAll('.champ-entry-votes')[0]).toHaveTextContent('—');
    expect(screen.queryByText('532')).not.toBeInTheDocument();
    data.matches[0].vote_percentages = { slot_1: 0, slot_2: 0 };
    rerender(<MemoryRouter><ChampionshipBracket data={data} kind="photo" now={fixtureNow} /></MemoryRouter>);
    expect(screen.getAllByText('0%')).toHaveLength(2);
  });
  it('allows scores explicitly in the administrator view', () => {
    const data = championshipFixture(); data.matches[0].votes_1 = 532; data.matches[0].votes_2 = 341;
    data.matches[0].vote_percentages = { slot_1: 61, slot_2: 39 };
    const { container } = render(<MemoryRouter><ChampionshipBracket data={data} kind="photo" now={fixtureNow} admin /></MemoryRouter>);
    expect(screen.getByText('532')).toBeInTheDocument();
    expect(screen.getByText('341')).toBeInTheDocument();
    expect(screen.queryByText('61%')).not.toBeInTheDocument();
    expect(container.querySelectorAll('.champ-image-lock')).toHaveLength(0);
  });
  it('shows 15 scheduled matches, forwards a winner and marks only its losing opponent', () => {
    const data = championshipFixture(); data.matches[0].winner_id = 'entry-2'; data.matches[0].resolved_at = new Date(fixtureNow).toISOString(); data.matches[8].entry_1_id = 'entry-2';
    const { container } = render(<MemoryRouter><ChampionshipBracket data={data} kind="photo" now={fixtureNow + 48 * 3600000} /></MemoryRouter>);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getAllByText('Work 2')).toHaveLength(2);
    expect(container.querySelectorAll('.champ-image-lock')).toHaveLength(12);
    expect(container.querySelectorAll('.champ-entry.is-lost')).toHaveLength(1);
    expect(container.querySelector('.champ-entry.is-lost')).toHaveTextContent('Work 1');
    expect(screen.getByRole('link', { name: 'Apri duello 2' })).toHaveClass('is-live');
    expect(screen.getByRole('link', { name: 'Apri duello 2' })).toHaveAttribute('href', '/arena/fotografica?campionato=championship-1&match=match-2');
    expect(screen.queryByRole('link', { name: 'Apri duello 1' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Apri duello 9' })).not.toBeInTheDocument();
    expect(container.querySelectorAll('.champ-match')).toHaveLength(15);
  });
  it('moves the only available link at the exact 48-hour boundary', () => {
    const data = championshipFixture();
    const { rerender } = render(<MemoryRouter><ChampionshipBracket data={data} kind="music" now={fixtureNow + 48 * 3600000 - 1} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Apri duello 1' })).toBeInTheDocument();
    rerender(<MemoryRouter><ChampionshipBracket data={data} kind="music" now={fixtureNow + 48 * 3600000} /></MemoryRouter>);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Apri duello 2' })).toBeInTheDocument();
    expect(screen.getAllByLabelText('Vota per vedere le percentuali')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Apri duello 2' }).querySelectorAll('.champ-entry-votes .lucide-lock-keyhole')).toHaveLength(2);
  });
  it.each(['scheduled', 'completed', 'cancelled'] as const)('keeps the bracket visible without opening duels when %s', status => {
    const data = championshipFixture(); data.championship!.status = status;
    const { container } = render(<MemoryRouter><ChampionshipBracket data={data} kind="photo" now={fixtureNow} /></MemoryRouter>);
    expect(container.querySelectorAll('.champ-match')).toHaveLength(15);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });
  it('shows a full empty bracket without inventing competing entries', () => {
    const { container } = render(<MemoryRouter><ChampionshipBracket kind="music" now={fixtureNow} /></MemoryRouter>);
    expect(container.querySelectorAll('.champ-match')).toHaveLength(15);
    expect(screen.getAllByText(/^Posizione /)).toHaveLength(16);
    expect(screen.queryAllByRole('img')).toHaveLength(0);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });
});
