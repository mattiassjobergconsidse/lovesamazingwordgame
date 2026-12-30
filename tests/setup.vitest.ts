/**
 * Global test setup, loaded by Vitest before every test file (see `test.setupFiles` in vite.config.ts).
 */
import "@testing-library/jest-dom/vitest";
// Provides an in-memory IndexedDB implementation so storage code can be tested in jsdom.
import "fake-indexeddb/auto";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, expect, vi } from "vitest";
import * as axeMatchers from "vitest-axe/matchers";

expect.extend(axeMatchers);
// findBy*/waitFor poll for 1 s by default, which is too short when many test files run in parallel (CI).
configure({ asyncUtilTimeout: 5000 });

// jsdom has no canvas implementation; axe-core probes it for colour-contrast checks.
// Contrast is verified in real browsers instead (FR-THEME-2), so a null context is sufficient here.
Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
  value: () => null,
});

// Recent Node versions ship an experimental global `localStorage` that shadows jsdom's and is unusable
// without `--localstorage-file`. Install an in-memory Storage so tests behave like a browser.
class MemoryStorage implements Storage {
  private readonly items = new Map<string, string>();

  get length(): number {
    return this.items.size;
  }

  clear(): void {
    this.items.clear();
  }

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

if (typeof globalThis.localStorage.clear !== "function") {
  const storage = new MemoryStorage();
  for (const target of [globalThis, window]) {
    Object.defineProperty(target, "localStorage", {
      configurable: true,
      get: () => storage,
    });
  }
}

// jsdom has no matchMedia; default to "no preference" (light, no reduced motion). Tests override it with vi.spyOn.
Object.defineProperty(window, "matchMedia", {
  configurable: true,
  writable: true,
  value: (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the MediaQueryList type still requires both
    addListener: () => undefined,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the MediaQueryList type still requires both
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

// jsdom does no layout, so it has nothing to scroll.
Element.prototype.scrollIntoView = () => undefined;

// jsdom has no modal <dialog> support. Emulate the parts the app relies on: open state, close event, Esc is not needed.
if (typeof HTMLDialogElement.prototype.showModal !== "function") {
  HTMLDialogElement.prototype.showModal = function showModal(
    this: HTMLDialogElement,
  ) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (this.hasAttribute("open")) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    }
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
