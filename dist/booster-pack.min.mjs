var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: !0, configurable: !0, writable: !0, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key != "symbol" ? key + "" : key, value);
class Booster {
  constructor(element = "", options = {}) {
    __publicField(this, "mounted", !1);
    __publicField(this, "elm", null);
    __publicField(this, "target", null);
    __publicField(this, "_state", {});
    __publicField(this, "_options", {});
    this._options = options || {}, element && (this.elm = element);
  }
  get options() {
    return this._options;
  }
  set options(defaults = {}) {
    const attributeOptions = this._getOptionsFromAttribute();
    this._options = {
      ...this._options,
      ...defaults,
      ...attributeOptions
    };
  }
  mount() {
  }
  beforeUnmount() {
  }
  unmount() {
  }
  refresh() {
    this.unmount(), this.mount();
  }
  get state() {
    return console.warn("Booster Pack: you should not get state manually. Use getState() instead."), this._state;
  }
  set state(state) {
    console.warn("Booster Pack: you should not change state manually. Use setState() instead."), this._state = this._isPlainObject(state) ? state : {};
  }
  setState(scope = "local", changes = {}) {
    if (!this._isPlainObject(changes))
      return;
    const stateRef = this._getStateRef(scope, !0), stateChanges = {};
    Object.keys(changes).forEach((key) => {
      const nextValue = changes[key], currentValue = stateRef[key];
      if (Array.isArray(nextValue)) {
        this._arraysAreEqual(currentValue, nextValue) || (stateRef[key] = [...nextValue], stateChanges[key] = [...nextValue]);
        return;
      }
      if (this._isPlainObject(nextValue)) {
        if (this._isPlainObject(currentValue)) {
          const mergedValue = {
            ...currentValue,
            ...nextValue
          };
          this._objectsAreEqual(currentValue, mergedValue) || (stateRef[key] = mergedValue, stateChanges[key] = { ...nextValue });
        } else
          stateRef[key] = { ...nextValue }, stateChanges[key] = { ...nextValue };
        return;
      }
      currentValue !== nextValue && (stateRef[key] = nextValue, stateChanges[key] = nextValue);
    }), Object.keys(stateChanges).length > 0 && this.stateChange(stateChanges);
  }
  stateChange(changes) {
  }
  getState(scope = "local", defaults = {}) {
    const stateRef = this._getStateRef(scope, !1);
    return {
      ...defaults,
      ...stateRef
    };
  }
  destroyState(scope = "local") {
    if (scope === "global") {
      Booster._globalState = {};
      return;
    }
    if (scope === "component") {
      Booster._componentState.delete(this.constructor);
      return;
    }
    this._state = {};
  }
  css(urls = []) {
    const list = Array.isArray(urls) ? urls : [urls];
    return Promise.all(list.map((href) => this._loadCSS(href)));
  }
  _loadCSS(href) {
    if (!href)
      return Promise.resolve(!1);
    if (Booster._sheets[href])
      return Booster._sheets[href];
    const existingLink = [...document.querySelectorAll('link[rel="stylesheet"]')].find((link) => link.href === href || link.getAttribute("href") === href);
    return existingLink ? (Booster._sheets[href] = Promise.resolve(existingLink), Booster._sheets[href]) : (Booster._sheets[href] = new Promise((resolve, reject) => {
      const link = document.createElement("link");
      link.type = "text/css", link.rel = "stylesheet", link.href = href, link.onload = () => resolve(link), link.onerror = () => {
        link.remove(), delete Booster._sheets[href], reject(new Error(`Booster Pack: failed to load stylesheet "${href}".`));
      }, document.head.appendChild(link);
    }), Booster._sheets[href]);
  }
  js(urls = []) {
    const list = Array.isArray(urls) ? urls : [urls];
    return Promise.all(list.map((src) => this._loadJS(src)));
  }
  _loadJS(src) {
    if (!src)
      return Promise.resolve(!1);
    if (Booster._scripts[src])
      return Booster._scripts[src];
    const existingScript = [...document.querySelectorAll("script")].find((script) => script.src === src || script.getAttribute("src") === src);
    return existingScript ? (Booster._scripts[src] = Promise.resolve(existingScript), Booster._scripts[src]) : (Booster._scripts[src] = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.onload = () => resolve(script), script.onerror = () => {
        script.remove(), delete Booster._scripts[src], reject(new Error(`Booster Pack: failed to load script "${src}".`));
      }, script.src = src, document.head.appendChild(script);
    }), Booster._scripts[src]);
  }
  _resolveElement(element) {
    return element ? typeof element == "string" ? document.querySelector(element) : element instanceof Element ? element : null : null;
  }
  _getOptionsFromAttribute() {
    const mount = this._resolveElement(this.elm);
    if (!mount || !mount.dataset || !mount.dataset.options)
      return {};
    try {
      const options = JSON.parse(mount.dataset.options);
      return this._isPlainObject(options) ? options : {};
    } catch (error) {
      return console.warn("Booster Pack: invalid JSON in data-options attribute.", error), {};
    }
  }
  _getStateRef(scope = "local", create = !1) {
    if (scope === "global")
      return Booster._globalState;
    if (scope === "component") {
      let componentState = Booster._componentState.get(this.constructor);
      return !componentState && create && (componentState = {}, Booster._componentState.set(this.constructor, componentState)), componentState || {};
    }
    return this._state;
  }
  _arraysAreEqual(first, second) {
    return !Array.isArray(first) || !Array.isArray(second) || first.length !== second.length ? !1 : first.every((item, index) => item === second[index]);
  }
  _objectsAreEqual(first, second) {
    if (!this._isPlainObject(first) || !this._isPlainObject(second))
      return !1;
    const firstKeys = Object.keys(first), secondKeys = Object.keys(second);
    return firstKeys.length !== secondKeys.length ? !1 : firstKeys.every((key) => first[key] === second[key]);
  }
  _isPlainObject(value) {
    return value === null || typeof value != "object" ? !1 : Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null;
  }
}
Object.defineProperty(Booster, "_sheets", {
  value: {},
  writable: !0
});
Object.defineProperty(Booster, "_scripts", {
  value: {},
  writable: !0
});
Object.defineProperty(Booster, "_globalState", {
  value: {},
  writable: !0
});
Object.defineProperty(Booster, "_componentState", {
  value: /* @__PURE__ */ new WeakMap(),
  writable: !0
});
class BoosterExt {
  constructor(factoryClass, extension) {
    if (!/^[a-zA-Z][\w-]*$/.test(extension))
      throw new Error(`Booster Pack: invalid extension name "${extension}".`);
    let factory;
    const parser = new DOMParser();
    let cache = {
      now: /* @__PURE__ */ Object.create(null),
      next: /* @__PURE__ */ Object.create(null),
      hit: !1,
      clean: !0
    };
    function parseHTML(html) {
      return html ? parser.parseFromString(html, "text/html") : null;
    }
    function createCacheStore() {
      return /* @__PURE__ */ Object.create(null);
    }
    function saveToCache(dom, store) {
      const markers = dom.querySelectorAll(
        `[data-${extension}]:not([data-reset="false"]), [hx-history-preserve]:not([data-reset="false"])`
      );
      for (const marker of markers)
        marker.id && (cache[store][marker.id] = marker.outerHTML);
    }
    function rotateCache() {
      const prunedCache = createCacheStore();
      for (const key in cache.now)
        document.getElementById(key) && (prunedCache[key] = cache.now[key]);
      cache.now = prunedCache, Object.keys(cache.next).length > 0 && (cache.now = {
        ...cache.now,
        ...cache.next
      }, cache.next = createCacheStore());
    }
    const REMOVING_SWAP_STYLES = /* @__PURE__ */ new Set(["innerHTML", "outerHTML", "textContent", "delete"]);
    let api = null, pendingSwap = null;
    function removesContent(swap, elt) {
      var _a, _b;
      let swapStyle = htmx.config.defaultSwapStyle;
      try {
        swapStyle = ((_b = (_a = api == null ? void 0 : api.getSwapSpecification) == null ? void 0 : _a.call(api, elt, swap.swapOverride)) == null ? void 0 : _b.swapStyle) ?? swapStyle;
      } catch {
      }
      return REMOVING_SWAP_STYLES.has(swapStyle);
    }
    htmx.defineExtension(extension, {
      init: function(internalAPI) {
        api = internalAPI, factory = new factoryClass(extension), factory.mounted = !0;
        function initCache() {
          saveToCache(document, "now");
        }
        document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", initCache, { once: !0 }) : initCache();
      },
      onEvent: function(name, htmxEvent) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j;
        switch (name) {
          case "htmx:beforeSwap": {
            const incomingDOM = parseHTML((_b = (_a = htmxEvent == null ? void 0 : htmxEvent.detail) == null ? void 0 : _a.xhr) == null ? void 0 : _b.response);
            incomingDOM && saveToCache(incomingDOM, "next"), pendingSwap = (htmxEvent == null ? void 0 : htmxEvent.detail) ?? null;
            break;
          }
          case "htmx:afterSettle":
            htmx.config.currentTargetId = ((_c = htmxEvent.target) == null ? void 0 : _c.id) || "main", (_d = factory == null ? void 0 : factory.refresh) == null || _d.call(factory, htmxEvent.target), cache.clean = !0;
            break;
          case "htmx:beforeHistorySave":
            cache.clean && ((_f = factory == null ? void 0 : factory.beforeUnmount) == null || _f.call(factory, (_e = htmxEvent == null ? void 0 : htmxEvent.detail) == null ? void 0 : _e.historyElt));
            break;
          case "htmx:historyItemCreated": {
            if (!htmxEvent.detail.item.content)
              break;
            const cachedDOM = parseHTML(htmxEvent.detail.item.content);
            if (!cachedDOM)
              break;
            for (const key in cache.now) {
              const el = cachedDOM.getElementById(key);
              el && (el.outerHTML = cache.now[key]);
            }
            htmxEvent.detail.item.content = cachedDOM.body.innerHTML, rotateCache();
            break;
          }
          case "htmx:historyCacheHit":
            cache.hit = !0;
            break;
          case "htmx:historyRestore": {
            htmx.config.currentTargetId = null, cache.hit || (_h = factory == null ? void 0 : factory.refresh) == null || _h.call(factory, (_g = htmxEvent == null ? void 0 : htmxEvent.detail) == null ? void 0 : _g.historyElt), cache.hit = !1;
            const restored = (_j = (_i = htmxEvent == null ? void 0 : htmxEvent.detail) == null ? void 0 : _i.item) == null ? void 0 : _j.content, restoredDOM = parseHTML(restored);
            restoredDOM && saveToCache(restoredDOM, "now");
            break;
          }
        }
      },
      transformResponse: function(text, xhr, elt) {
        var _a;
        const swap = pendingSwap;
        return pendingSwap = null, swap && swap.xhr === xhr && (cache.clean = !1, removesContent(swap, elt) && ((_a = factory == null ? void 0 : factory.beforeUnmount) == null || _a.call(factory, swap.target))), text;
      }
    });
  }
}
const event = (selector = null, requirement) => new Promise((resolve) => {
  let topic;
  if (requirement.indexOf("(") !== -1) {
    const topicStart = requirement.indexOf("(") + 1;
    topic = requirement.slice(topicStart, -1).trim();
  }
  if (topic) {
    const cleanup = () => {
      window.removeEventListener(topic, onEvent), window.removeEventListener("booster:detached", onDetach);
    }, onEvent = (event2) => {
      cleanup(), resolve();
    };
    window.addEventListener(topic, onEvent, { once: !0 });
    const onDetach = (event2) => {
      event2.detail.selector === selector && (cleanup(), resolve(!1));
    };
    window.addEventListener("booster:detached", onDetach);
  } else
    resolve();
}), idle = () => new Promise((resolve) => {
  "requestIdleCallback" in window ? window.requestIdleCallback(resolve) : setTimeout(resolve, 200);
}), media = (selector = null, requirement) => new Promise((resolve) => {
  const queryStart = requirement.indexOf("(");
  if (queryStart === -1) {
    resolve();
    return;
  }
  const query = requirement.slice(queryStart).trim(), mediaQuery = window.matchMedia(query);
  if (mediaQuery.matches)
    resolve();
  else {
    const cleanup = () => {
      mediaQuery.removeEventListener("change", onChange), window.removeEventListener("booster:detached", onDetach);
    }, onChange = (event2) => {
      event2.matches && (cleanup(), resolve());
    };
    mediaQuery.addEventListener("change", onChange);
    const onDetach = (event2) => {
      event2.detail.selector === selector && (cleanup(), resolve(!1));
    };
    window.addEventListener("booster:detached", onDetach);
  }
}), visible = (selector = null, requirement) => selector ? new Promise((resolve, reject) => {
  let intersectionObserver = null;
  const cleanup = () => {
    intersectionObserver && intersectionObserver.disconnect(), window.removeEventListener("booster:detached", onDetach);
  }, onDetach = (event2) => {
    event2.detail.selector === selector && (cleanup(), resolve(!1));
  };
  if (window.addEventListener("booster:detached", onDetach), !("IntersectionObserver" in window)) {
    cleanup(), resolve();
    return;
  }
  let rootMargin = "0px 0px 0px 0px";
  if (requirement.indexOf("(") !== -1) {
    const rootMarginStart = requirement.indexOf("(") + 1;
    rootMargin = requirement.slice(rootMarginStart, -1).trim();
  }
  const elm = document.querySelector(selector);
  if (!elm) {
    cleanup(), resolve();
    return;
  }
  intersectionObserver = new IntersectionObserver((entries) => {
    entries[0].isIntersecting && (cleanup(), resolve());
  }, { rootMargin }), intersectionObserver.observe(elm);
}) : Promise.resolve(!0), IGNORED_STRATEGIES = /* @__PURE__ */ new Set(["immediate", "eager"]);
function parseRequirements(strategy) {
  return strategy ? strategy.split("|").map((requirement) => requirement.trim()).filter(Boolean).filter((requirement) => !IGNORED_STRATEGIES.has(requirement)) : [];
}
function resolveStrategy(requirement, selector) {
  return requirement.startsWith("event") ? event(selector, requirement) : requirement === "idle" ? idle() : requirement.startsWith("media") ? media(selector, requirement) : requirement.startsWith("visible") ? visible(selector, requirement) : null;
}
function loadStrategies(strategy, selector) {
  return parseRequirements(strategy).map((requirement) => resolveStrategy(requirement, selector)).filter(Boolean);
}
class BoosterFactory extends Booster {
  // elements whose content the current swap replaces
  constructor(extension = "booster") {
    super();
    __publicField(this, "loaded", []);
    __publicField(this, "loading", []);
    __publicField(this, "config", {});
    __publicField(this, "extension", "");
    // Track components by the element they were mounted on, not only by their
    // id selector: a swap can replace an element with a new one that has the
    // same id, and the old instance must still be unmounted.
    __publicField(this, "_elements", /* @__PURE__ */ new WeakMap());
    // component instance -> element
    __publicField(this, "_loadingEls", /* @__PURE__ */ new Map());
    // selector -> element a pending load is waiting on
    __publicField(this, "_loadTokens", /* @__PURE__ */ new Map());
    // selector -> token of the newest pending load
    __publicField(this, "_replaced", /* @__PURE__ */ new Set());
    this.extension = extension, this.config = {
      origin: location.origin,
      basePath: "scripts/boosts"
    };
    const configMeta = document.querySelector(`meta[name="${this.extension}-config"]`);
    if (configMeta != null && configMeta.content)
      try {
        this.config = {
          ...this.config,
          ...JSON.parse(configMeta.content)
        };
      } catch (error) {
        console.warn(
          `Booster Pack: invalid JSON in ${this.extension}-config meta tag. Using defaults.`,
          error
        );
      }
    this.config.basePath = this.config.basePath.replace(/^\/|\/$/g, ""), this.mount();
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
    var _a;
    if (!root)
      return;
    const selector = `[data-${this.extension}]`, components = [...root.querySelectorAll(selector)];
    (_a = root.matches) != null && _a.call(root, selector) && components.unshift(root);
    for (const el of components)
      this.lazyload(el);
  }
  /**
   * Unmount components removed by the last swap, then mount components in
   * newly settled content.
   *
   * @param {Element|null} [root] The settled element to scan for new components.
   * @returns {void}
   */
  refresh(root) {
    this.unmount(), this.mount(root);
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
    var _a, _b;
    if (!target)
      return;
    const isWithin = (el) => !!el && (el === target || target.contains(el));
    for (let i = this.loaded.length - 1; i >= 0; i--) {
      const loadedComponent = this.loaded[i], el = this._loadedElement(loadedComponent);
      isWithin(el) && (this._replaced.add(el), (_b = (_a = loadedComponent.instance).beforeUnmount) == null || _b.call(_a));
    }
    for (const selector of this.loading) {
      const el = this._loadingElement(selector);
      isWithin(el) && this._replaced.add(el);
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
    var _a, _b;
    const isGone = (el) => !el || !el.isConnected || this._replaced.has(el);
    for (let i = this.loaded.length - 1; i >= 0; i--) {
      const loadedComponent = this.loaded[i], el = this._loadedElement(loadedComponent);
      isGone(el) && ((_b = (_a = loadedComponent.instance).unmount) == null || _b.call(_a), this.loaded.splice(i, 1), this._elements.delete(loadedComponent.instance), this.publish("booster:detached", {
        selector: loadedComponent.selector,
        target: el
      }));
    }
    for (const selector of [...this.loading]) {
      const el = this._loadingElement(selector);
      isGone(el) && (this.loading = this.loading.filter((item) => item !== selector), this._loadingEls.delete(selector), this._loadTokens.delete(selector), this.publish("booster:detached", {
        selector,
        target: el
      }));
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
    const event2 = new CustomEvent(eventName, { detail });
    window.dispatchEvent(event2);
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
    const component = el.dataset[this.extension], id = el.getAttribute("id"), strategy = el.dataset.load ?? null, version = el.dataset.version ?? "1";
    if (!this._isValidComponent(component, id, strategy, version))
      return;
    const selector = `#${CSS.escape(id)}`;
    if (this.loaded.some((item) => item.selector === selector) || this.loading.includes(selector))
      return;
    this.loading.push(selector), this._loadingEls.set(selector, el);
    const token = {};
    this._loadTokens.set(selector, token);
    const isCurrent = () => this._loadTokens.get(selector) === token, promises = loadStrategies(strategy, selector);
    Promise.all(promises).then((results) => {
      if (!isCurrent() || results.includes(!1) || !el.isConnected)
        return null;
      const url = new URL(`${this.config.basePath}/${component}.js`, this.config.origin);
      return url.searchParams.set("v", version), import(
        /* @vite-ignore */
        url.href
      );
    }).then((lazyComponent) => {
      if (!lazyComponent || !isCurrent())
        return;
      const instance = this.mountComponent(lazyComponent, component, selector, el);
      instance && this.loaded.push({
        name: component,
        selector,
        instance
      });
    }).catch((error) => {
      console.error(`Booster Pack: failed to load component ${component}.`, error);
    }).finally(() => {
      isCurrent() && (this.loading = this.loading.filter((item) => item !== selector), this._loadingEls.delete(selector), this._loadTokens.delete(selector));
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
    var _a;
    if (!module)
      return !1;
    const ComponentClass = module.default;
    if (typeof ComponentClass != "function")
      throw new TypeError(`Booster Pack: component ${component} does not export a default class.`);
    if (!el || !el.isConnected)
      return !1;
    const instance = new ComponentClass(selector);
    this._elements.set(instance, el), instance.mounted = !0;
    try {
      (_a = instance.mount) == null || _a.call(instance);
    } catch (error) {
      throw instance.mounted = !1, error;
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
  _isValidComponent(component, id, strategy = "", version = "1") {
    return component ? /^[A-Za-z0-9]+$/.test(component) ? id ? strategy && !/^(?:eager|immediate|idle|event\s*\([^)]*\)|media\s*\([^)]*\)|visible(?:\s*\([^)]*\))?)(?:\s*\|\s*(?:eager|immediate|idle|event\s*\([^)]*\)|media\s*\([^)]*\)|visible(?:\s*\([^)]*\))?))*$/.test(strategy) ? (console.warn(`Booster Pack: invalid loading strategy for ${component}. Skipping.`), !1) : /^[A-Za-z0-9]+$/.test(version) ? !0 : (console.warn(`Booster Pack: invalid version string for "${component}". Skipping.`), !1) : (console.warn(`Booster Pack: an instance of ${component} doesn't have an ID attribute. Skipping.`), !1) : (console.warn(`Booster Pack: invalid component name "${component}". Skipping.`), !1) : (console.warn(`Booster Pack: missing component name for data-${this.extension}. Skipping.`), !1);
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
    return el || (el = document.querySelector(entry.selector), el && entry.instance && typeof entry.instance == "object" && this._elements.set(entry.instance, el)), el ?? null;
  }
  /**
   * The element a pending load is waiting on.
   *
   * @param {string} selector A `loading` selector.
   * @returns {Element|null}
   */
  _loadingElement(selector) {
    for (const key of this._loadingEls.keys())
      this.loading.includes(key) || this._loadingEls.delete(key);
    let el = this._loadingEls.get(selector);
    return el || (el = document.querySelector(selector), el && this._loadingEls.set(selector, el)), el ?? null;
  }
  /**
   * Get the current swap target
   */
  _getTarget() {
    const targetId = htmx.config.currentTargetId ?? "main";
    return document.getElementById(targetId);
  }
  /**
   * Check if a component is within the swap target
   *
   * @param target The swap target
   * @param selector The component selector
   */
  _isWithinTarget(target, selector) {
    return target.matches(selector) || !!target.querySelector(selector);
  }
}
class BoosterConductor extends BoosterFactory {
  // conductor name -> { token, el } for loads waiting on a strategy
  constructor(extension = "booster", conductors = []) {
    super(extension);
    __publicField(this, "registered", []);
    // ALL registered conductors
    __publicField(this, "loaded", []);
    // Only loaded conductor instances
    __publicField(this, "loading", []);
    __publicField(this, "cacheHit", !1);
    // restoring from history cache?
    __publicField(this, "_pending", /* @__PURE__ */ new Map());
    this.defaults = {
      conductors
    }, this.config = {
      ...this.defaults,
      ...this.config
    }, this.config.conductors.forEach((conductor) => {
      this.register(conductor);
    });
  }
  mount() {
    htmx.on("htmx:beforeSwap", (htmxEvent) => {
      var _a;
      ((_a = htmxEvent == null ? void 0 : htmxEvent.detail) == null ? void 0 : _a.shouldSwap) !== !1 && this.beforeUnmount();
    }), htmx.on("htmx:afterSettle", (htmxEvent) => {
      for (const entry of this.registered)
        this.lifeCycle(entry);
    }), htmx.on("htmx:historyCacheHit", (htmxEvent) => {
      this.cacheHit = !0, this.beforeUnmount();
    }), htmx.on("htmx:historyRestore", (htmxEvent) => {
      if (htmx.config.currentTargetId = null, !this.cacheHit) {
        this.beforeUnmount();
        for (const entry of this.registered)
          this.lifeCycle(entry);
      }
      this.cacheHit = !1;
    });
  }
  beforeUnmount() {
    var _a;
    for (const entry of this.registered) {
      const conductor = this.loaded[entry.conductor];
      !conductor || !entry.selector || document.querySelector(entry.selector) && (conductor.mounted && ((_a = conductor.beforeUnmount) == null || _a.call(conductor)), this.publish("booster:detached", {
        selector: entry.selector,
        target: htmx.config.currentTargetId
      }));
    }
  }
  unmount() {
  }
  /**
   * Manage the conductor lifecycle
   *
   * @param {object}  entry
   */
  lifeCycle(entry) {
    var _a, _b, _c;
    if (!(entry != null && entry.conductor)) {
      console.warn("Booster Pack: conductor is missing a name.", entry);
      return;
    }
    const conductor = this.loaded[entry.conductor];
    if (conductor) {
      if (entry.selector)
        if (document.querySelector(entry.selector))
          if (conductor.mounted)
            (_a = conductor.refresh) == null || _a.call(conductor);
          else {
            conductor.mounted = !0;
            try {
              (_b = conductor.mount) == null || _b.call(conductor);
            } catch (error) {
              throw conductor.mounted = !1, error;
            }
          }
        else conductor.mounted && ((_c = conductor.unmount) == null || _c.call(conductor), conductor.mounted = !1);
    } else {
      if (this.loading.includes(entry.conductor)) {
        const pending = this._pending.get(entry.conductor);
        if (!(pending != null && pending.el) || pending.el.isConnected)
          return;
        this._cancelPending(entry);
      }
      entry.selector ? document.querySelector(entry.selector) && this.lazyload(entry) : this.lazyload(entry);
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
  register(entry, { conductor, selector = null, strategy = "eager", version = 1 } = entry ?? {}) {
    if (!(entry != null && entry.conductor)) {
      console.warn("Booster Pack: invalid conductor registration.", entry);
      return;
    }
    if (this.registered.some((registeredEntry2) => registeredEntry2.conductor === conductor))
      return;
    const registeredEntry = { ...entry, conductor, selector, strategy, version };
    this.registered.push(registeredEntry), this.lifeCycle(registeredEntry);
  }
  /**
   * Cancel a conductor load that is waiting on its loading strategy
   *
   * @param {object}  entry
   */
  _cancelPending(entry) {
    this._pending.delete(entry.conductor), this.loading = this.loading.filter((item) => item !== entry.conductor), this.publish("booster:detached", {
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
    if (this.loaded[entry.conductor] || this.loading.includes(entry.conductor))
      return;
    this.loading.push(entry.conductor);
    const pending = {
      el: entry.selector ? document.querySelector(entry.selector) : null
    };
    this._pending.set(entry.conductor, pending);
    const isCurrent = () => this._pending.get(entry.conductor) === pending, promises = loadStrategies(entry.strategy, entry.selector);
    Promise.all(promises).then((results) => {
      if (!isCurrent() || results.includes(!1))
        return null;
      const url = new URL(`${this.config.basePath}/${entry.conductor}.js`, this.config.origin);
      return url.searchParams.set("v", entry.version), import(
        /* @vite-ignore */
        url.href
      );
    }).then((lazyConductor) => {
      var _a;
      if (!lazyConductor || !isCurrent())
        return;
      const ConductorClass = lazyConductor.default;
      if (typeof ConductorClass != "function")
        throw new TypeError(`Booster Pack: conductor ${entry.conductor} does not export a default class.`);
      if (entry.selector && !document.querySelector(entry.selector))
        return;
      const conductor = new ConductorClass(entry.selector);
      conductor.mounted = !0;
      try {
        (_a = conductor.mount) == null || _a.call(conductor);
      } catch (error) {
        throw conductor.mounted = !1, error;
      }
      this.loaded[entry.conductor] = conductor;
    }).catch((error) => {
      console.error(`Booster Pack: failed to load conductor ${entry.conductor}.`, error);
    }).finally(() => {
      isCurrent() && (this._pending.delete(entry.conductor), this.loading = this.loading.filter((item) => item !== entry.conductor));
    });
  }
}
export {
  Booster,
  BoosterConductor,
  BoosterExt,
  BoosterFactory,
  loadStrategies
};
