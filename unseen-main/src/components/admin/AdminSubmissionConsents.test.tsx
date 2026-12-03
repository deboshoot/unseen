import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminSubmissionConsents from './AdminSubmissionConsents';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/supabaseClient', () => ({ supabase: { rpc: mocks.rpc } }));
const row = { submission_id: 'receipt-id', user_id: 'person', email: 'person@example.test', submission_kind: 'photo', accepted_at: '2026-12-03T08:12:34Z', completed_at: null,
  submission_title: 'Una fotografia', artist: 'Autore', terms_version: '2026-11-23', privacy_version: '2026-11-23', rules_version: '2026-12-03', locale: 'it', release_version: '2026-12-03' };
const result = { total: 51, rows: [row], stats: { recorded: 51, completed: 50, without_record: 126, activated_at: '2026-12-03T08:00:00Z' } };
const detail = { consent: { ...row, age_rights_confirmed: true, terms_accepted: true }, events: [], checkbox_texts: { photo: 'Conferma età e diritti', music: 'Diritti del brano', termsAcceptance: 'Termini e Regolamento accettati, Privacy letta' },
  documents: [{ id: 'rules', document_kind: 'rules', version: '2026-12-03', locale: 'it', content: 'TESTO ARCHIVIATO ORIGINALE', content_sha256: 'abc123', archived_at: '2026-12-03T08:00:00Z' }] };
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}><AdminSubmissionConsents /></QueryClientProvider>);
}
beforeEach(() => {
  mocks.rpc.mockReset();
  mocks.rpc.mockImplementation(name => ({ abortSignal: () => Promise.resolve({ data: name === 'get_admin_submission_consent_detail' ? detail : result, error: null }) }));
});
afterEach(cleanup);

describe('admin acceptance register', () => {
  it('distinguishes an accepted upload from a received work and displays a precise Rome timestamp', async () => {
    mount(); await screen.findByText(row.email);
    expect(screen.getByText('Invio avviato')).toBeInTheDocument();
    expect(screen.queryByText('Opera ricevuta')).not.toBeInTheDocument();
    expect(screen.getByText('03/12/2026, 09:12:34')).toHaveAttribute('datetime', row.accepted_at);
    expect(screen.getByText('Regolamento: 2026-12-03')).toBeInTheDocument();
    expect(screen.getByText(/126 opere presenti senza/)).toBeInTheDocument();
  });
  it('queries bounded pages and resets the page when searching or changing category', async () => {
    mount(); await screen.findByText(row.email);
    fireEvent.click(screen.getByRole('button', { name: 'Successivi' }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenLastCalledWith('get_admin_submission_consents', { p_page: 1, p_kind: null, p_search: '' }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: ' person@ ' } });
    await waitFor(() => expect(mocks.rpc).toHaveBeenLastCalledWith('get_admin_submission_consents', { p_page: 0, p_kind: null, p_search: 'person@' }));
    fireEvent.click(screen.getByRole('button', { name: 'Musica' }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenLastCalledWith('get_admin_submission_consents', { p_page: 0, p_kind: 'music', p_search: 'person@' }));
  });
  it('fetches archived evidence only after opening its receipt', async () => {
    mount(); await screen.findByText(row.email);
    expect(mocks.rpc).not.toHaveBeenCalledWith('get_admin_submission_consent_detail', expect.anything());
    fireEvent.click(screen.getByRole('button', { name: 'Dettagli' }));
    await screen.findByText('TESTO ARCHIVIATO ORIGINALE');
    expect(screen.getByText('Conferma età e diritti')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Scarica ricevuta/ })).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledWith('get_admin_submission_consent_detail', { p_id: row.submission_id });
  });
  it('marks unknown historical versions as unrecorded rather than inferring them', async () => {
    mocks.rpc.mockImplementation(() => ({ abortSignal: () => Promise.resolve({ data: { ...result, rows: [{ ...row, release_version: null, privacy_version: null, rules_version: null }] }, error: null }) }));
    mount(); await screen.findByText('Registrazione precedente parziale');
    expect(screen.getByText('Privacy: Non registrata')).toBeInTheDocument();
    expect(screen.getByText('Regolamento: Non registrata')).toBeInTheDocument();
  });
  it('reports an authorization or service error without fabricating an empty successful register', async () => {
    mocks.rpc.mockImplementation(() => ({ abortSignal: () => Promise.resolve({ data: null, error: new Error('Denied') }) }));
    mount(); expect(await screen.findByRole('alert')).toHaveTextContent('Registro non disponibile');
    expect(screen.queryByText('Non ci sono ancora accettazioni registrate.')).not.toBeInTheDocument();
  });
});
