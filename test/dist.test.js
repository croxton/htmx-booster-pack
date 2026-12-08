// Smoke tests for the built bundle (the `dist` project points
// 'booster-under-test' at dist/booster-pack.min.mjs). Run `npm run build` first.
import { describe, expect, it } from 'vitest';
import * as bundle from 'booster-under-test';
import { clearLog, logged, mountPage, swap, untilLogged } from './helpers.js';

describe('dist/booster-pack.min.mjs', () => {
  it('exports the public API', () => {
    expect(Object.keys(bundle).sort()).toEqual(
      ['Booster', 'BoosterConductor', 'BoosterExt', 'BoosterFactory', 'loadStrategies'],
    );
  });

  it('mounts, unmounts and remounts components across a swap', async () => {
    mountPage('<div id="poll">poll</div><div id="c1" data-booster="probe">c1</div>');
    await untilLogged('#c1:mount');
    clearLog();

    await swap('/__fixtures/poll.html', '#poll', 'outerHTML');
    expect(logged()).toEqual([]);

    await swap('/__fixtures/main-c3.html', '#main');
    await untilLogged('#c3:mount');
    expect(logged()).toEqual(['#c1:beforeUnmount', '#c1:unmount', '#c3:mount']);
  });

  it('loads and unmounts a conductor', async () => {
    mountPage('<div id="poll">poll</div>', { conductors: [{ conductor: 'conductorA', selector: '[data-ca]' }] });

    await swap('/__fixtures/with-ca.html', '#main');
    await untilLogged('conductorA:mount');
    clearLog();

    await swap('/__fixtures/empty.html', '#main');
    expect(logged()).toEqual(['conductorA:beforeUnmount', 'conductorA:unmount']);
  });
});
