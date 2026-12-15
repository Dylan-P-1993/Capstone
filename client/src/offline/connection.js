import { useSyncExternalStore } from 'react';

// Remembers whether pages are showing saved copies because the server can't be reached.
let state = { usingSaved: false, savedAt: null };
const listeners = new Set();

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const update = (next) => {
  state = next;
  listeners.forEach((listener) => listener());
};

/** Called when a page gets a saved copy instead of a fresh answer. */
export const showingSaved = (savedAt) => update({ usingSaved: true, savedAt });

/** Called when the server answers again. */
export const backOnline = () => {
  if (state.usingSaved) update({ usingSaved: false, savedAt: null });
};

/** Whether saved copies are on screen, and when they were saved. */
export const useSavedCopies = () => useSyncExternalStore(subscribe, () => state);

const subscribeOnline = (listener) => {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
};

/** Whether the device says it has a network connection at all. */
export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine);
