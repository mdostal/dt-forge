// Theme button for the local workbench: light or dark, remembered under dt-forge-theme.
// The change runs inside the dostal-tools motion kit's themeWipe, so the new theme spreads from the button
// (the click point, or the button's centre from the keyboard). Under reduced motion, or without View
// Transitions, the theme just changes. Everything the page needs is passed in so it can be tested without a DOM.
import { themeWipe } from './motion-kit.js';

export const THEME_KEY = 'dt-forge-theme';

function read(storage) {
  try {
    const saved = storage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

export function initTheme({ root, button, storage, matchMedia, wipe = themeWipe }) {
  const saved = read(storage);
  if (saved) root.setAttribute('data-theme', saved);

  function current() {
    const attr = root.getAttribute('data-theme');
    if (attr === 'light' || attr === 'dark') return attr;
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function sync() {
    if (!button) return;
    const dark = current() === 'dark';
    button.textContent = dark ? 'Light mode' : 'Dark mode';
    button.setAttribute('aria-pressed', String(dark));
  }

  if (button) {
    sync();
    button.addEventListener('click', (event) => {
      const next = current() === 'dark' ? 'light' : 'dark';
      wipe(() => {
        root.setAttribute('data-theme', next);
        try {
          storage.setItem(THEME_KEY, next);
        } catch {
          /* private mode: the choice just is not remembered */
        }
        sync();
      }, { from: event });
    });
  }

  return { current, sync };
}
