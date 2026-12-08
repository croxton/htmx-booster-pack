import htmx from 'htmx.org';
import { afterEach, beforeEach } from 'vitest';
import { runCleanups } from './helpers.js';

// Booster Pack expects htmx as a global, as it is when loaded from a <script> tag
window.htmx = htmx;

// Remove htmx listeners added during a test (BoosterConductor adds its own)
const added = [];
const on = htmx.on.bind(htmx);
htmx.on = (...args) => {
  added.push(args);
  return on(...args);
};

beforeEach(() => {
  window.log = [];
  window.connectedAtBeforeUnmount = {};
  sessionStorage.clear(); // the htmx history cache
  htmx.config.currentTargetId = undefined;
});

afterEach(async () => {
  await runCleanups();

  while (added.length) {
    htmx.off(...added.pop());
  }

  window.scrollTo(0, 0);
});
