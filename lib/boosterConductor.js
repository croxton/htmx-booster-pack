import BoosterFactory from './boosterFactory.js';
import {loadStrategies} from './loadStrategies.js';

export default class BoosterConductor extends BoosterFactory {

  registered = []; // ALL registered conductors
  loaded = []; // Only loaded conductor instances
  loading = [];
  cacheHit = false; // restoring from history cache?
  _pending = new Map(); // conductor name -> { token, el } for loads waiting on a strategy

  constructor(extension='booster', conductors = []) {
    super(extension);

    // register any conductors defined in the config
    this.defaults = {
      conductors: conductors,
    }
    this.config = {
      ...this.defaults,
      ...this.config
    };
    this.config.conductors.forEach(conductor => {
      this.register(conductor);
    });
  }

  mount() {
    htmx.on('htmx:beforeSwap', (htmxEvent) => {
      // No afterSettle (and so no refresh) follows a response that isn't swapped
      if (htmxEvent?.detail?.shouldSwap === false) {
        return;
      }
      this.beforeUnmount();
    });

    htmx.on('htmx:afterSettle', (htmxEvent) => {
      for (const entry of this.registered) {
        this.lifeCycle(entry);
      }
    });

    htmx.on('htmx:historyCacheHit', (htmxEvent) => {
      // event only exists in >= htmx 2.0.5
      this.cacheHit = true;
      this.beforeUnmount();
    });

    htmx.on('htmx:historyRestore', (htmxEvent) => {
      htmx.config.currentTargetId = null;
      if (!this.cacheHit) {
        // Support for older versions of htmx which don't
        // trigger htmx:afterSettle or htmx:historyCacheHit
        // on history restore
        this.beforeUnmount();
        for (const entry of this.registered) {
          this.lifeCycle(entry);
        }
      }

      this.cacheHit = false;
    });
  }

  beforeUnmount() {
    for (const entry of this.registered) {
      const conductor = this.loaded[entry.conductor];
      if (!conductor || !entry.selector) {
        continue;
      }
      if (document.querySelector(entry.selector)) {
        if (conductor.mounted) {
          conductor.beforeUnmount?.();
        }
        this.publish("booster:detached",  {
          selector: entry.selector,
          target: htmx.config.currentTargetId
        });
      }
    }
  }

  unmount() {}

  /**
   * Manage the conductor lifecycle
   *
   * @param {object}  entry
   */
  lifeCycle(entry) {

    if (!entry?.conductor) {
      console.warn('Booster Pack: conductor is missing a name.', entry);
      return;
    }

    const conductor = this.loaded[entry.conductor];

    if (conductor) {
      // Conductor has already been loaded
      if (entry.selector) {
        // If the conductor must match a selector,
        // mount/unmount as necessary if found in DOM
        if (document.querySelector(entry.selector)) {
          if (conductor.mounted) {
            conductor.refresh?.();
          } else {
            conductor.mounted = true;
            try {
              conductor.mount?.();
            } catch (error) {
              conductor.mounted = false;
              throw error;
            }
          }
        } else if (conductor.mounted) {
          conductor.unmount?.();
          conductor.mounted = false;
        }
      }
    } else {
      // Not loaded yet
      if (this.loading.includes(entry.conductor)) {
        const pending = this._pending.get(entry.conductor);

        if (!pending?.el || pending.el.isConnected) {
          return; // still waiting on its loading strategy
        }

        // The element its loading strategy is waiting on has been removed:
        // cancel that load so the conductor can load again
        this._cancelPending(entry);
      }

      if (entry.selector) {
        if (document.querySelector(entry.selector)) {
          // we matched selector in the DOM, so load the entry
          this.lazyload(entry);
        }
      } else {
        // load immediately (only once)
        this.lazyload(entry);
      }
    }
  }

  /**
   * Register a conductor
   *
   * @param entry
   * @param {string}  conductor
   * @param {string | null}  selector
   * @param {string | null}  strategy
   * @param {number}  version
   */
  register(entry, {conductor, selector=null, strategy='eager', version=1}=entry ?? {}) {

    if (!entry?.conductor) {
      console.warn('Booster Pack: invalid conductor registration.', entry);
      return;
    }

    if (this.registered.some((registeredEntry) => registeredEntry.conductor === conductor)) {
      return;
    }

    // register conductor, with defaults for omitted settings
    const registeredEntry = { ...entry, conductor, selector, strategy, version };
    this.registered.push(registeredEntry);

    // lazyload
    this.lifeCycle(registeredEntry);
  }

  /**
   * Cancel a conductor load that is waiting on its loading strategy
   *
   * @param {object}  entry
   */
  _cancelPending(entry) {
    this._pending.delete(entry.conductor);
    this.loading = this.loading.filter(item => item !== entry.conductor);
    this.publish("booster:detached", {
      selector: entry.selector,
      target: null
    });
  }

  /**
   * Import a conductor and run its constructor
   * We'll use lazy loading for the chunk file
   *
   * @param {object}  entry
   */
  lazyload(entry) {

    if (!/^[A-Za-z0-9]+$/.test(entry.conductor)) {
      console.warn(`Booster Pack: invalid conductor name "${entry.conductor}". Skipping.`);
      return;
    }

    if (this.loaded[entry.conductor] ||
      this.loading.includes(entry.conductor)
    ) {
      return;
    }

    this.loading.push(entry.conductor);

    // Loading strategies wait on the first element matching the selector
    const pending = {
      el: entry.selector ? document.querySelector(entry.selector) : null,
    };
    this._pending.set(entry.conductor, pending);
    const isCurrent = () => this._pending.get(entry.conductor) === pending;

    const promises = loadStrategies(entry.strategy, entry.selector);

    Promise.all(promises)
      .then((results) => {
        // A strategy resolves false when its element is detached
        if (!isCurrent() || results.includes(false)) {
          return null;
        }
        const url = new URL(`${this.config.basePath}/${entry.conductor}.js`, this.config.origin);
        url.searchParams.set('v', entry.version);
        return import(/* @vite-ignore */ url.href);
      })
      .then((lazyConductor) => {
        if (!lazyConductor || !isCurrent()) {
          return;
        }

        const ConductorClass = lazyConductor.default;

        // Do we have a default export?
        if (typeof ConductorClass !== 'function') {
          throw new TypeError(`Booster Pack: conductor ${entry.conductor} does not export a default class.`);
        }

        // Conductor selector is still in the dom after waiting for the load strategy?
        if (entry.selector && !document.querySelector(entry.selector)) {
          return;
        }

        const conductor = new ConductorClass(entry.selector);
        conductor.mounted = true;
        try {
          conductor.mount?.();
        } catch (error) {
          conductor.mounted = false;
          throw error;
        }

        this.loaded[entry.conductor] = conductor;
      })
      .catch((error) => {
        console.error(`Booster Pack: failed to load conductor ${entry.conductor}.`, error);
      })
      .finally(() => {
        if (isCurrent()) {
          this._pending.delete(entry.conductor);
          this.loading = this.loading.filter(item => item !== entry.conductor);
        }
      });
  }
}