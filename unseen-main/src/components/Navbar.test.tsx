import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Navbar from './Navbar';
import GalleryDemo from '@/pages/GalleryDemo';

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), signOut: vi.fn() }));
vi.mock('@/supabaseClient', () => ({ supabase: { auth: { getUser: mocks.getUser, signOut: mocks.signOut, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) } } }));
vi.mock('@/i18n/I18nProvider', () => ({ useI18n: () => ({ locale: 'it', t: (key: string) => key }) }));
vi.mock('./LanguageSwitcher', () => ({ default: () => null }));
vi.mock('@/components/GalleryMusicRoom', () => ({ default: () => null }));
beforeEach(() => { vi.clearAllMocks(); mocks.getUser.mockResolvedValue({ data: { user: { id: 'member', email: 'member@example.test' } } }); });
afterEach(cleanup);
describe('shared navigation', () => {
  it('keeps the standard navigation and profile available in the published gallery without a second header', async () => {
    const { container } = render(<MemoryRouter initialEntries={['/gallery']}><Navbar /><GalleryDemo photoCollection={{ works: [], loading: true, onRetry: vi.fn() }} /></MemoryRouter>);
    const navigation = within(container.querySelector('.site-nav-links') as HTMLElement);
    expect(navigation.getByRole('link', { name: 'nav.home' })).toHaveAttribute('href', '/');
    expect(navigation.getByRole('link', { name: 'Campionato' })).toHaveAttribute('href', '/campionato');
    expect(navigation.getByRole('link', { name: 'nav.gallery' })).toHaveClass('text-primary');
    fireEvent.click(await navigation.findByRole('button', { name: 'nav.profile' }));
    expect(navigation.getByRole('link', { name: 'Il mio profilo' })).toHaveAttribute('href', '/profilo');
    expect(screen.getByRole('button', { name: 'Fotografia' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Musica' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Menu galleria' })).not.toBeInTheDocument();
    expect(container.querySelector('.gallery-demo-header')).toBeNull();
  });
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
