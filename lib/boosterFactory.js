import Booster from './booster.js';
import {loadStrategies} from './loadStrategies.js';

export default class BoosterFactory extends Booster {
  loaded = [];
  loading = [];
  config = {};
  extension = '';

  // Track components by the element they were mounted on, not only by their
  // id selector: a swap can replace an element with a new one that has the
  // same id, and the old instance must still be unmounted.
  _elements = new WeakMap();  // component instance -> element
  _loadingEls = new Map();    // selector -> element a pending load is waiting on
  _loadTokens = new Map();    // selector -> token of the newest pending load
  _replaced = new Set();      // elements whose content the current swap replaces

  constructor(extension='booster') {
    super();

    this.extension = extension;

    this.config = {
      origin: location.origin,
      basePath : 'scripts/boosts'
    }
    const configMeta = document.querySelector(`meta[name="${this.extension}-config"]`);
    if (configMeta?.content) {
      try {
        this.config = {
          ...this.config,
          ...JSON.parse(configMeta.content),
        };
      } catch (error) {
        console.warn(
          `Booster Pack: invalid JSON in ${this.extension}-config meta tag. Using defaults.`,
          error,
        );
      }
    }
    // trim slashes from basePath
    this.config.basePath = this.config.basePath.replace(/^\/|\/$/g, '');

    this.mount();
  }

  /**
   * Discover and lazy-load component placeholders in newly settled content.
   *
   * Finds elements in `root` (including `root` itself) that use this
   * extension's data attribute, then passes each matching element to
   * `lazyload()`. Components elsewhere on the page are intentionally ignored
   * so they can remain mounted across swaps.
   *
   * @param {Element|null} [root] The settled element to scan; defaults to the last settled target.
   * @returns {void}
   */
  mount(root = this._getTarget()) {
    if (!root) {
      return;
    }

    const selector = `[data-${this.extension}]`;
    const components = [...root.querySelectorAll(selector)];

    if (root.matches?.(selector)) {
      components.unshift(root);
    }

    for (const el of components) {
      // load on demand
      this.lazyload(el);
    }
  }

  /**
   * Unmount components removed by the last swap, then mount components in
   * newly settled content.
   *
   * @param {Element|null} [root] The settled element to scan for new components.
   * @returns {void}
   */
  refresh(root) {
    this.unmount();
    this.mount(root);
  }

  /**
   * Run pre-unmount lifecycle hooks for components inside the current swap target.
   *
   * Before htmx swaps content out of the document, this calls each affected
   * component's optional `beforeUnmount()` hook. This gives components a chance
   * to perform DOM-dependent cleanup while their elements are still present.
   *
   * Pass the element that is about to be swapped. `htmx.config.currentTargetId`
   * is only updated in `htmx:afterSettle`, so before a swap it still names the
   * target of the previous swap (or nothing at all on the first swap).
   *
   * @param {Element|null} [target] The element about to be swapped; defaults to the last settled target.
   * @returns {void}
   */
  beforeUnmount(target = this._getTarget()) {
    if (!target) {
      return;
    }

    const isWithin = (el) => Boolean(el) && (el === target || target.contains(el));

    for (let i = this.loaded.length - 1; i >= 0; i--) {
      // Call beforeUnmount() on the component if it is within the target that is about to be swapped
      const loadedComponent = this.loaded[i];
      const el = this._loadedElement(loadedComponent);

      if (isWithin(el)) {
        this._replaced.add(el);
        loadedComponent.instance.beforeUnmount?.();
      }
    }

    // Remember pending loads inside the target, so they can be cancelled after the swap
    for (const selector of this.loading) {
      const el = this._loadingElement(selector);

      if (isWithin(el)) {
        this._replaced.add(el);
      }
    }
  }

  /**
   * Unmount components removed by the last swap.
   *
   * Calls each mounted component's `unmount()` lifecycle hook when its
   * element has been removed from the document, or when the swap replaced
   * its content (the component element was itself the swap target). Matching
   * components are removed from the loaded registry and a `booster:detached`
   * event is published.
   *
   * Pending loads for removed elements are cancelled, and `booster:detached`
   * is published so their loading strategies can clean up. Pending loads
   * elsewhere on the page are left alone.
   *
   * @returns {void}
   */
  unmount() {
    const isGone = (el) => !el || !el.isConnected || this._replaced.has(el);

    for (let i = this.loaded.length - 1; i >= 0; i--) {
      const loadedComponent = this.loaded[i];
      const el = this._loadedElement(loadedComponent);

      if (isGone(el)) {
        loadedComponent.instance.unmount?.();
        this.loaded.splice(i, 1);
        this._elements.delete(loadedComponent.instance);
        this.publish("booster:detached",  {
          selector: loadedComponent.selector,
          target: el
        });
      }
    }

    for (const selector of [...this.loading]) {
      const el = this._loadingElement(selector);

      if (isGone(el)) {
        this.loading = this.loading.filter(item => item !== selector);
        this._loadingEls.delete(selector);
        this._loadTokens.delete(selector); // cancels the pending load
        this.publish("booster:detached",  {
          selector: selector,
          target: el
        });
      }
    }

    this._replaced.clear();
  }

  /**
   * Emit a custom event
   *
   * @param eventName
   * @param detail
   */
  publish(eventName, detail) {
    const event = new CustomEvent(eventName, { detail });
    window.dispatchEvent(event);
  }

  /**
   * Load and mount a component for the given DOM element.
   *
   * Reads the component name, loading strategy, and cache-busting version
   * from the element's data attributes. The component module is imported
   * only after all configured loading strategies have resolved.
   *
   * Duplicate loads are prevented by checking both mounted and in-progress
   * component selectors.
   *
   * @param {HTMLElement} el The element with the data attribute for this Booster extension.
   * @returns {void}
   */
  lazyload(el) {
    const component = el.dataset[this.extension];
    const id = el.getAttribute('id');
    const strategy = el.dataset.load ?? null;
    const version = el.dataset.version ?? '1';

    if (!this._isValidComponent(component, id, strategy, version)) {
      return;
    }

    const selector = `#${CSS.escape(id)}`;

    // prevent duplicate component instances for the same dom element
    if (
      this.loaded.some((item) => item.selector === selector) ||
      this.loading.includes(selector)
    ) {
      return;
    }
    this.loading.push(selector);
    this._loadingEls.set(selector, el);

    // A newer load for the same selector, or unmount(), replaces this token
    // and so cancels this load.
    const token = {};
    this._loadTokens.set(selector, token);
    const isCurrent = () => this._loadTokens.get(selector) === token;

    const promises = loadStrategies(strategy, selector);

    // mount the component instance
    Promise.all(promises)
      .then((results) => {
        // A strategy resolves false when its element is detached
        if (!isCurrent() || results.includes(false) || !el.isConnected) {
          return null;
        }
        const url = new URL(`${this.config.basePath}/${component}.js`, this.config.origin);
        url.searchParams.set('v', version);
        return import(/* @vite-ignore */ url.href);
      })
      .then((lazyComponent) => {
        if (!lazyComponent || !isCurrent()) {
          return;
        }
        const instance = this.mountComponent(lazyComponent, component, selector, el);
        if (instance) {
          this.loaded.push({
            name: component,
            selector,
            instance,
          });
        }
      })
      .catch((error) => {
        console.error(`Booster Pack: failed to load component ${component}.`, error);
      })
      .finally(() => {
        if (isCurrent()) {
          this.loading = this.loading.filter(item => item !== selector);
          this._loadingEls.delete(selector);
          this._loadTokens.delete(selector);
        }
      });
  }

  /**
   * Mount a dynamically imported component instance.
   *
   * @param {object|null} module The imported component module.
   * @param {string} component The component name, used for error messages.
   * @param {string} selector The selector for the component element.
   * @param {Element|null} [el] The element the component was requested for.
   * @returns {object|false} The mounted component instance, or false when it cannot be mounted.
   */
  mountComponent(module, component, selector, el = document.querySelector(selector)) {

    if (!module) {
      return false;
    }
    const ComponentClass = module.default;

    // Do we have a default export?
    if (typeof ComponentClass !== 'function') {
      throw new TypeError(`Booster Pack: component ${component} does not export a default class.`);
    }

    // Component element is still in the dom after waiting for load strategy?
    if (!el || !el.isConnected) {
      return false;
    }

    const instance = new ComponentClass(selector);
    this._elements.set(instance, el);
    instance.mounted = true;
    try {
      instance.mount?.();
    } catch (error) {
      instance.mounted = false;
      throw error;
    }

    return instance;
  }

  /**
   * Validate component metadata before attempting to load it.
   *
   * @param {string|null|undefined} component The component name from the data attribute.
   * @param {string|null|undefined} id The ID of the DOM element the component is attached to.
   * @param {string|null} [strategy=''] The optional loading strategy, e.g. "idle", "visible", or "idle | media (min-width: 1024px)".
   * @param {string} [version='1'] The optional alphanumeric version string used for cache busting.
   * @returns {boolean} True when the component metadata is valid; otherwise false.
   */
  _isValidComponent(component, id, strategy='', version='1') {

    if (!component) {
      console.warn(`Booster Pack: missing component name for data-${this.extension}. Skipping.`);
      return false;
    }

    if (!/^[A-Za-z0-9]+$/.test(component)) {
      console.warn(`Booster Pack: invalid component name "${component}". Skipping.`);
      return false;
    }

    if (!id) {
      console.warn(`Booster Pack: an instance of ${component} doesn't have an ID attribute. Skipping.`);
      return false;
    }

    if (strategy && !/^(?:eager|immediate|idle|event\s*\([^)]*\)|media\s*\([^)]*\)|visible(?:\s*\([^)]*\))?)(?:\s*\|\s*(?:eager|immediate|idle|event\s*\([^)]*\)|media\s*\([^)]*\)|visible(?:\s*\([^)]*\))?))*$/.test(strategy)) {
      console.warn(`Booster Pack: invalid loading strategy for ${component}. Skipping.`);
      return false;
    }

    if (!/^[A-Za-z0-9]+$/.test(version)) {
      console.warn(`Booster Pack: invalid version string for "${component}". Skipping.`);
      return false;
    }

    return true;
  }

  /**
   * The element a loaded component is mounted on.
   *
   * Custom factories that push their own `loaded` entries don't record it,
   * so it is looked up by id the first time it is needed, which is before
   * the swap that could replace it.
   *
   * @param {object} entry A `loaded` entry.
   * @returns {Element|null}
   */
  _loadedElement(entry) {
    let el = this._elements.get(entry.instance);

    if (!el) {
      el = document.querySelector(entry.selector);
      if (el && entry.instance && typeof entry.instance === 'object') {
        this._elements.set(entry.instance, el);
      }
    }

    return el ?? null;
  }

  /**
   * The element a pending load is waiting on.
   *
   * @param {string} selector A `loading` selector.
   * @returns {Element|null}
   */
  _loadingElement(selector) {
    // Custom factories remove finished loads from `loading` themselves
    for (const key of this._loadingEls.keys()) {
      if (!this.loading.includes(key)) {
        this._loadingEls.delete(key);
      }
    }

    let el = this._loadingEls.get(selector);

    if (!el) {
      el = document.querySelector(selector);
      if (el) {
        this._loadingEls.set(selector, el);
      }
    }

    return el ?? null;
  }

  /**
   * Get the current swap target
   */
  _getTarget() {
    const targetId = htmx.config.currentTargetId ?? 'main'; // default
    return document.getElementById(targetId);
  }

  /**
   * Check if a component is within the swap target
   *
   * @param target The swap target
   * @param selector The component selector
   */
  _isWithinTarget(target, selector) {
    return target.matches(selector) || Boolean(target.querySelector(selector));
  }
}