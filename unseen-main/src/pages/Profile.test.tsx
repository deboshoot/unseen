import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Profile from './Profile';

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), signOut: vi.fn(), invoke: vi.fn(), clear: vi.fn(), navigate: vi.fn(), success: vi.fn(), listener: null as null | ((event: string, session: unknown) => void) }));
const user = { id: 'member-1', email: 'member@example.test', created_at: '2026-11-01T12:00:00Z', user_metadata: { full_name: 'Test Member' } };
vi.mock('@/supabaseClient', () => ({ supabase: { auth: { getUser: mocks.getUser, signOut: mocks.signOut, onAuthStateChange: (callback: typeof mocks.listener) => { mocks.listener = callback; return { data: { subscription: { unsubscribe: vi.fn() } } }; } }, functions: { invoke: mocks.invoke } } }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ clear: mocks.clear }) }));
vi.mock('react-router-dom', async importOriginal => ({ ...await importOriginal<typeof import('react-router-dom')>(), useNavigate: () => mocks.navigate }));
vi.mock('@/i18n/I18nProvider', () => ({ useI18n: () => ({ locale: 'it' }) }));
vi.mock('sonner', () => ({ toast: { success: mocks.success } }));
beforeEach(() => {
  vi.clearAllMocks(); sessionStorage.clear(); mocks.listener = null;
  mocks.getUser.mockResolvedValue({ data: { user }, error: null });
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.invoke.mockResolvedValue({ data: { deleted: true }, error: null });
});
afterEach(cleanup);
const mount = () => render(<MemoryRouter><Profile /></MemoryRouter>);
const openConfirmation = async () => { fireEvent.click(await screen.findByRole('button', { name: 'Elimina il mio profilo' })); return screen.getByRole('alertdialog'); };

describe('profile and permanent account deletion', () => {
  it('shows account details and asks for confirmation without deleting on the first click', async () => {
    mount();
    expect(await screen.findByRole('heading', { name: 'Test Member' })).toBeInTheDocument();
    const dialog = await openConfirmation();
    expect(within(dialog).getByText('Vuoi eliminare definitivamente il tuo profilo?')).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Il tuo account Google non verrà eliminato');
    expect(mocks.invoke).not.toHaveBeenCalled();
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Annulla' })).toHaveFocus());
    fireEvent.click(within(dialog).getByRole('button', { name: 'Annulla' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it('deletes only after the second confirmation and clears private data and the local session', async () => {
    sessionStorage.setItem('unseen-championship-draft:member-1:photo', 'private draft');
    sessionStorage.setItem('unseen-championship-draft:another-member:photo', 'other draft');
    mount();
    const dialog = await openConfirmation();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sì, elimina definitivamente' }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/', { replace: true }));
    expect(mocks.invoke).toHaveBeenCalledExactlyOnceWith('delete-account', { body: { confirmation: 'DELETE_MY_ACCOUNT' } });
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(mocks.clear).toHaveBeenCalledOnce();
    expect(sessionStorage.getItem('unseen-championship-draft:member-1:photo')).toBeNull();
    expect(sessionStorage.getItem('unseen-championship-draft:another-member:photo')).toBe('other draft');
    expect(mocks.success).toHaveBeenCalledWith('Il tuo profilo è stato eliminato definitivamente.');
  });
  it('prevents duplicate deletion and keeps the popup open while the request is pending', async () => {
    let complete!: (value: unknown) => void;
    mocks.invoke.mockReturnValue(new Promise(resolve => { complete = resolve; }));
    mount();
    const dialog = await openConfirmation();
    const confirm = within(dialog).getByRole('button', { name: 'Sì, elimina definitivamente' });
    fireEvent.click(confirm); fireEvent.click(confirm);
    expect(mocks.invoke).toHaveBeenCalledOnce();
    expect(within(dialog).getByRole('button', { name: 'Annulla' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Eliminazione in corso…' })).toBeDisabled();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    complete({ data: { deleted: true }, error: null });
    await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
  });
  it.each([{ data: null, error: new Error('Network error') }, { data: {}, error: null }])('retains the profile and popup for a failed or unconfirmed deletion', async result => {
    mocks.invoke.mockResolvedValueOnce(result);
    mount();
    const dialog = await openConfirmation();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sì, elimina definitivamente' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Il profilo non è stato eliminato');
    expect(mocks.signOut).not.toHaveBeenCalled();
    expect(mocks.clear).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
    expect(within(dialog).getByRole('button', { name: 'Sì, elimina definitivamente' })).toBeEnabled();
  });
  it('redirects signed-out visitors back through the profile login route', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    mount();
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/auth?redirect=%2Fprofilo', { replace: true }));
    expect(screen.queryByRole('button', { name: 'Elimina il mio profilo' })).not.toBeInTheDocument();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it('shows a retry when account verification fails without offering deletion', async () => {
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: { status: 503 } });
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a caricare il profilo');
    expect(screen.queryByRole('button', { name: 'Elimina il mio profilo' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByRole('button', { name: 'Elimina il mio profilo' })).toBeEnabled();
  });
});
