import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Vitest's current jsdom setup does not expose storage as a bare Node global.
// Keep the browser contract available to code and tests that use localStorage.
const storage = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    clear: () => storage.clear(),
    getItem: (key: string) => storage.get(key) ?? null,
    removeItem: (key: string) => storage.delete(key),
    setItem: (key: string, value: string) => storage.set(key, String(value)),
  },
});

afterEach(() => {
  cleanup();
});

// jsdom has no modal dialogs. Focus trapping is left to the browser; tests only
// need the dialog to open and close.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  this.open = false;
};

// jsdom does not implement CSS.escape.
globalThis.CSS ??= { escape: (value: string) => value } as typeof CSS;
