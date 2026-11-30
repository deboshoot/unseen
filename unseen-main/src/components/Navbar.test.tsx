import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Navbar from './Navbar';

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), signOut: vi.fn() }));
vi.mock('@/supabaseClient', () => ({ supabase: { auth: { getUser: mocks.getUser, signOut: mocks.signOut, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) } } }));
vi.mock('@/i18n/I18nProvider', () => ({ useI18n: () => ({ locale: 'it', t: (key: string) => key }) }));
vi.mock('./LanguageSwitcher', () => ({ default: () => null }));
beforeEach(() => { vi.clearAllMocks(); mocks.getUser.mockResolvedValue({ data: { user: { id: 'member', email: 'member@example.test' } } }); });
afterEach(cleanup);
describe('profile navigation', () => {
  it('opens the profile from the desktop user menu', async () => {
    const { container } = render(<MemoryRouter><Navbar /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'nav.profile' }));
    const menu = within(container.querySelector('.site-nav-links') as HTMLElement);
    expect(menu.getByRole('link', { name: 'Il mio profilo' })).toHaveAttribute('href', '/profilo');
    fireEvent.click(menu.getByRole('link', { name: 'Il mio profilo' }));
    expect(screen.getByRole('button', { name: 'nav.profile' })).toHaveAttribute('aria-expanded', 'false');
  });
  it('offers the profile in mobile navigation and closes the menu after selecting it', async () => {
    const { container } = render(<MemoryRouter><Navbar /></MemoryRouter>);
    await screen.findByRole('button', { name: 'nav.profile' });
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    const menu = within(container.querySelector('.site-mobile-panel') as HTMLElement);
    expect(menu.getByRole('link', { name: 'Il mio profilo' })).toHaveAttribute('href', '/profilo');
    fireEvent.click(menu.getByRole('link', { name: 'Il mio profilo' }));
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false');
  });
});
