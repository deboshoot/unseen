import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import GalleryDemo from './GalleryDemo';

vi.mock('@/i18n/I18nProvider', () => ({ useI18n: () => ({ locale: 'it', t: (key: string) => key }) }));
vi.mock('@/components/LanguageSwitcher', () => ({ default: () => null }));
vi.mock('@/components/GalleryMusicRoom', () => ({
  default: ({ reduced, onEnableMotion }: { reduced: boolean; onEnableMotion: () => void }) =>
    <section aria-label="Turntable" data-reduced={reduced}>
      {reduced && <button onClick={onEnableMotion}>Enable animations</button>}
    </section>,
}));

const key = 'unseen-gallery-record-motion';
const mount = () => render(<MemoryRouter><GalleryDemo /></MemoryRouter>);

beforeEach(() => {
  localStorage.clear();
  // Reproduce a Windows desktop with system animations disabled.
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({
    matches: query.includes('prefers-reduced-motion'), media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(),
    removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  }));
});
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

it('animates the turntable by default even when Windows disables system animations', () => {
  const { container } = mount();
  expect(container.querySelector('main')).toHaveAttribute('data-motion', 'full');
  expect(screen.getByRole('region', { name: 'Turntable' })).toHaveAttribute('data-reduced', 'false');
});

it('honors an explicit disabled preference and remembers re-enabling after a reload', () => {
  localStorage.setItem(key, 'reduced');
  const view = mount();
  expect(view.container.querySelector('main')).toHaveAttribute('data-motion', 'reduced');
  fireEvent.click(screen.getByRole('button', { name: 'Enable animations' }));
  expect(view.container.querySelector('main')).toHaveAttribute('data-motion', 'full');
  expect(localStorage.getItem(key)).toBe('full');
  view.unmount();
  expect(mount().container.querySelector('main')).toHaveAttribute('data-motion', 'full');
});
