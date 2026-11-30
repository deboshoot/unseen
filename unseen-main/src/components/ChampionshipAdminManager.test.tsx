import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ChampionshipAdminManager from './ChampionshipAdminManager';
import { championshipFixture } from '@/test/championship-fixture';
import type { Championship, ChampionshipData } from '@/lib/championship';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), refetch: vi.fn(), invalidate: vi.fn(), toastError: vi.fn(), history: [] as Championship[], data: { championship: null } as ChampionshipData, selectedId: null as string | null }));
const works = Array.from({ length: 17 }, (_, i) => ({ id: `photo-${i + 1}`, title: `Work ${i + 1}`, artist: `Artist ${i + 1}`, image: '/example.webp', identity: `owner-${i < 16 ? i + 1 : 1}` }));
vi.mock('@/supabaseClient', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: mocks.invalidate }), useQuery: ({ queryKey }: { queryKey: string[] }) => ({ data: queryKey[1] === 'choices' ? works : mocks.history, isLoading: false, isFetching: false, refetch: mocks.refetch }) }));
vi.mock('@/hooks/useChampionship', () => ({ useChampionship: (_kind: string, selectedId: string | null) => { mocks.selectedId = selectedId; return { data: mocks.data, now: Date.now(), refetch: mocks.refetch, isLoading: false, error: null }; } }));
vi.mock('@/i18n/I18nProvider', () => ({ useI18n: () => ({ locale: 'it' }) }));
vi.mock('sonner', () => ({ toast: { error: mocks.toastError, success: vi.fn() } }));
beforeEach(() => { vi.clearAllMocks(); mocks.history = []; mocks.data = { championship: null } as ChampionshipData; mocks.selectedId = null; mocks.rpc.mockResolvedValue({ error: null }); mocks.refetch.mockResolvedValue({}); mocks.invalidate.mockResolvedValue({}); });
afterEach(cleanup);
const mount = () => render(<MemoryRouter><ChampionshipAdminManager /></MemoryRouter>);
function fill(seed: number, work = seed) {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Scegli partecipante posizione ${seed}(:|$)`) }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: `Work ${work} — Artist ${work}` }));
}
describe('championship dashboard setup', () => {
  it('prepares another month during a running championship, blocks overlaps and opens the saved future bracket', async () => {
    mocks.data = championshipFixture();
    mocks.data.championship = { ...mocks.data.championship!, name: 'November', start_at: '2099-11-01T00:00:00Z', end_at: '2099-12-01T00:00:00Z', status: 'running' };
    mocks.history = [mocks.data.championship];
    mocks.rpc.mockResolvedValue({ data: 'december-id', error: null });
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Programma prossimo mese' }));
    fireEvent.change(screen.getByLabelText('Mese campionato'), { target: { value: '2099-12' } });
    expect(screen.getByLabelText('Inizio campionato')).toHaveValue('2099-12-01T00:00');
    for (let i = 1; i <= 16; i++) fill(i);
    expect(screen.getByRole('alert')).toHaveTextContent('Le date si sovrappongono a November');
    expect(screen.getByRole('button', { name: 'Programma campionato' })).toBeDisabled();
    // The current tournament ends at 01:00 in Rome: the exact boundary is valid.
    fireEvent.change(screen.getByLabelText('Inizio campionato'), { target: { value: '2099-12-01T01:00' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Programma campionato' }));
    await waitFor(() => expect(mocks.selectedId).toBe('december-id'));
    expect(mocks.rpc).toHaveBeenCalledWith('create_championship', expect.objectContaining({ p_start_at: '2099-12-01T00:00:00.000Z', p_name: 'UNSEEN · Fotografia · dicembre 2099' }));
    expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['championship'] });
  });
  it('lets administrators switch between the running and scheduled championships', () => {
    mocks.data = championshipFixture();
    mocks.history = [mocks.data.championship!, { ...mocks.data.championship!, id: 'future', name: 'December', status: 'scheduled' }];
    mount();
    fireEvent.change(screen.getByLabelText('Seleziona campionato'), { target: { value: 'future' } });
    expect(mocks.selectedId).toBe('future');
    expect(screen.getByRole('button', { name: 'Programma prossimo mese' })).toBeEnabled();
  });
  it('keeps the draft when the server rejects a concurrent overlapping schedule', async () => {
    mocks.rpc.mockResolvedValue({ error: { code: '23P01' } });
    mount();
    for (let i = 1; i <= 16; i++) fill(i);
    fireEvent.change(screen.getByLabelText('Inizio campionato'), { target: { value: '2099-12-01T00:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Programma campionato' }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith(expect.stringContaining('si sovrappongono')));
    expect(screen.getByRole('button', { name: 'Scegli partecipante posizione 16: Work 16' })).toBeInTheDocument();
  });
  it('requires 16 distinct slots and a future Rome date, preserves swaps and creates one schedule', async () => {
    mount();
    const create = screen.getByRole('button', { name: 'Programma campionato' });
    fireEvent.change(screen.getByLabelText('Nome campionato'), { target: { value: 'November' } });
    for (let i = 1; i <= 15; i++) fill(i);
    expect(create).toBeDisabled();
    fill(16);
    expect(create).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Inizio campionato'), { target: { value: '2099-11-01T12:00' } });
    expect(create).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Scegli partecipante posizione 3: Work 3' }));
    fireEvent.change(screen.getByLabelText('Sposta partecipante'), { target: { value: '2' } });
    fireEvent.click(create); fireEvent.click(create);
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(1));
    expect(mocks.rpc).toHaveBeenCalledWith('create_championship', { p_kind: 'photo', p_name: 'November', p_entry_ids: ['photo-1', 'photo-3', 'photo-2', ...Array.from({ length: 13 }, (_, i) => `photo-${i + 4}`)], p_start_at: '2099-11-01T11:00:00.000Z' });
  });
  it('disables another work by the same author and leaves other seed positions intact', () => {
    mount(); fill(5, 1);
    fireEvent.click(screen.getByRole('button', { name: 'Scegli partecipante posizione 2' }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Work 17 — Artist 17' })).toBeDisabled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Work 2 — Artist 2' }));
    expect(screen.getByRole('button', { name: 'Scegli partecipante posizione 5: Work 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Scegli partecipante posizione 1' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Scegli partecipante posizione 5: Work 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rimuovi' }));
    expect(screen.getByRole('button', { name: 'Scegli partecipante posizione 5' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Scegli partecipante posizione 2: Work 2' })).toBeInTheDocument();
  });
  it('keeps each category draft when changing sections and restores only the same administrator account', () => {
    sessionStorage.clear();
    const { unmount } = render(<MemoryRouter><ChampionshipAdminManager accountId="admin-1" /></MemoryRouter>);
    fill(4, 1);
    fireEvent.click(screen.getByRole('button', { name: 'Musica' }));
    expect(screen.getByRole('button', { name: 'Scegli partecipante posizione 4' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fotografia' }));
    expect(screen.getByRole('button', { name: 'Scegli partecipante posizione 4: Work 1' })).toBeInTheDocument();
    unmount();
    const restored = render(<MemoryRouter><ChampionshipAdminManager accountId="admin-1" /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Scegli partecipante posizione 4: Work 1' })).toBeInTheDocument();
    restored.unmount();
    render(<MemoryRouter><ChampionshipAdminManager accountId="admin-2" /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Scegli partecipante posizione 4' })).toBeInTheDocument();
    sessionStorage.clear();
  });
});
