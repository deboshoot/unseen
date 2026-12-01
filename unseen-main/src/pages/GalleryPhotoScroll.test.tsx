import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GalleryDemo, { type PublishedPhoto } from './GalleryDemo';

const mocks = vi.hoisted(() => ({
  small: true, index: 0, options: {} as { active?: boolean }, ref: vi.fn(),
  listeners: new Map<string, Set<() => void>>(),
  api: { on: vi.fn(), off: vi.fn(), selectedScrollSnap: vi.fn(), scrollSnapList: vi.fn(), scrollProgress: vi.fn(), scrollTo: vi.fn(), scrollNext: vi.fn(), scrollPrev: vi.fn() },
}));
vi.mock('embla-carousel-react', () => ({ default: (options: typeof mocks.options) => { mocks.options = options; return [mocks.ref, mocks.api]; } }));
vi.mock('@/i18n/I18nProvider', () => ({ useI18n: () => ({ locale: 'it', t: (key: string) => key }) }));
vi.mock('@/components/LanguageSwitcher', () => ({ default: () => null }));
vi.mock('@/components/GalleryMusicRoom', () => ({ default: () => null }));
const works: PublishedPhoto[] = [0, 1].map(index => ({ id: `photo-${index}`, title: `Foto ${index + 1}`, artist: 'Artista', image: `/photo-${index}.jpg`, description: 'La storia della fotografia.', monthKey: `2026-${index ? '09' : '10'}-01` }));
const mount = (photos = works) => render(<MemoryRouter><GalleryDemo photoCollection={{ works: photos, loading: false, onRetry: vi.fn() }} /></MemoryRouter>);
beforeEach(() => {
  vi.clearAllMocks(); mocks.listeners.clear(); mocks.index = 0; mocks.small = true;
  mocks.api.on.mockImplementation((event: string, callback: () => void) => { if (!mocks.listeners.has(event)) mocks.listeners.set(event, new Set()); mocks.listeners.get(event)!.add(callback); return mocks.api; });
  mocks.api.off.mockImplementation((event: string, callback: () => void) => { mocks.listeners.get(event)?.delete(callback); return mocks.api; });
  mocks.api.selectedScrollSnap.mockImplementation(() => mocks.index);
  mocks.api.scrollSnapList.mockReturnValue([0, .5]);
  mocks.api.scrollProgress.mockReturnValue(0);
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({ matches: mocks.small && query.includes('pointer: coarse'), media: query, onchange: null, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn() }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('PointerEvent', class extends MouseEvent {
    pointerType: string;
    pointerId: number;
    constructor(type: string, options: PointerEventInit = {}) { super(type, options); this.pointerType = options.pointerType ?? 'mouse'; this.pointerId = options.pointerId ?? 1; }
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('native photo gallery scrolling', () => {
  it.each([1, 2])('does not start control animations during a vertical touch swipe with %i photo(s)', count => {
    const { container } = mount(works.slice(0, count));
    const wall = container.querySelector('.gallery-demo-photo-wall')!;
    const timeline = container.querySelector('.winner-timeline')!;
    for (const target of [wall, timeline]) {
      fireEvent.pointerDown(target, { pointerType: 'touch', button: 0, buttons: 1, clientX: 140, clientY: 320 });
      fireEvent.pointerMove(target, { pointerType: 'touch', buttons: 1, clientX: 142, clientY: 180 });
      fireEvent.pointerUp(target, { pointerType: 'touch', button: 0, clientX: 142, clientY: 180 });
      expect(target).not.toHaveAttribute('data-controls-active', 'true');
    }
    fireEvent.wheel(wall, { deltaY: 120, deltaX: 0 });
    expect(wall).toHaveAttribute('data-controls-active', 'false');
    expect(mocks.options.active).toBe(true);
  });
  it('keeps a single photograph draggable and opens it without showing archive arrows', async () => {
    const { container } = mount(works.slice(0, 1));
    expect(mocks.options.active).toBe(true);
    expect(container.querySelector('.gallery-demo-prev')).toBeNull();
    expect(container.querySelector('.gallery-demo-next')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Apri opera Foto 1' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Foto 1');
  });
  it('uses unfiltered prints on phones, defers other photos, and still opens the selected work', async () => {
    const { container } = mount();
    const prints = container.querySelectorAll('.gallery-demo-print');
    expect(prints[1]).toHaveStyle({ filter: 'none' });
    expect(prints[0].querySelector('img')).toHaveAttribute('loading', 'eager');
    expect(prints[1].querySelector('img')).toHaveAttribute('loading', 'lazy');
    act(() => { mocks.index = 1; mocks.listeners.get('select')?.forEach(callback => callback()); });
    expect(screen.getByRole('heading', { name: 'Foto 2' })).toBeInTheDocument();
    expect(prints[1].querySelector('img')).toHaveAttribute('loading', 'eager');
    fireEvent.click(screen.getByRole('button', { name: 'Apri opera Foto 2' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Foto 2');
  });
  it('keeps desktop rendering and mouse carousel controls available', () => {
    mocks.small = false;
    const { container } = mount();
    expect(container.querySelectorAll('.gallery-demo-print')[1].getAttribute('style')).toContain('blur(');
    const wall = container.querySelector('.gallery-demo-photo-wall')!;
    fireEvent.pointerDown(wall, { pointerType: 'mouse', button: 0 });
    expect(wall).toHaveAttribute('data-controls-active', 'true');
    expect(mocks.options.active).toBe(true);
  });
});
