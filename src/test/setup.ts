import '@testing-library/jest-dom';

// Mock ResizeObserver
class RO { observe(){} unobserve(){} disconnect(){} }
(globalThis as any).ResizeObserver = RO;
(window as any).ResizeObserver = RO;

// Mock matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});