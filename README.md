# Booster Pack

### A minimalistic component framework for htmx.

Booster Pack for [htmx](https://github.com/bigskysoftware/htmx) helps with managing your own and third-party scripts, especially when using the powerful [hx-boost](https://htmx.org/attributes/hx-boost/) attribute. Since htmx can effectively turn a website into a single page app, it’s easy to get into a mess when trying to (re)instantiate and destruct scripts as the user navigates your app. This extension provides a simple component lifecycle to wrap your logic in; it allows you to load scripts on demand rather than all up-front, and it helps you avoid memory leaks. No bundler required, all you need is `<script>`.

You can try it out online with StackBlitz: 
https://stackblitz.com/github/croxton/htmx-booster-pack

#### Add `data-booster` attributes to your HTML:
```html
<div id="celebrate" data-booster="celebrate"></div>
```

#### Write a class and bring it to life:
```js
import confetti from 'https://cdn.skypack.dev/canvas-confetti';
export default class Celebrate extends Booster {
  constructor(elm) {
    super(elm);
  }
  mount() {
    confetti();
  }
  unmount() {
    confetti.reset();
  }
}
```

## But why?

A core tenet of htmx is to inline implementation details, so that the behaviour of a unit of code is made as obvious as possible. You could reach for [_hyperscript](https://github.com/bigskysoftware/_hyperscript) or [Alpine.js](https://alpinejs.dev/) to enhance your HTML, but sometimes you'll want to reuse behaviour, orchestrate multiple elements on the page, use a third party library, or have different UI behaviour depending on the screen size... At a certain point you may find that separating your logic into discrete components (the [SoC](https://en.wikipedia.org/wiki/Separation_of_concerns) pattern) to be easier to create and maintain than the [LoB](https://htmx.org/essays/locality-of-behaviour/) approach – when that point is reached is entirely up to you.

## Requirements

* [htmx](https://github.com/bigskysoftware/htmx)
* Modern browsers that support [dynamic imports](https://caniuse.com/es6-module-dynamic-import) (sorry IE11!)

## How to use

1. Include `booster.min.js` in the `<head>` of your page, right after `htmx`:
```html
<script defer src="https://cdn.jsdelivr.net/gh/bigskysoftware/htmx@2.0.11/src/htmx.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/gh/croxton/htmx-booster-pack@1.2.0/dist/booster.min.js"></script>
```

2. Create a folder in the webroot of your project to store your scripts, e.g. `/scripts/boosts/`. Add a `<meta>` tag and set the `basePath` of your folder:
```html
<meta name="booster-config" content='{ "basePath" : "/scripts/boosts/" }'>
```

3. Reference the `booster` extension with the `hx-ext` attribute:
```html
<body hx-ext="booster">
```

4. Attach a script to an html element with the `data-booster` attribute.
```html
<div id="message" data-booster="hello"></div>   
```

5. Add a script in the `basePath` folder with the same name, e.g. `hello.js`:
```js
export default class Hello extends Booster {
  message;

  constructor(elm) {
    super(elm);
  }

  mount() {
    this.message = document.querySelector(this.elm);
    this.message.textContent = 'Hello world!';
  }

  unmount() {
    this.message = null;
  }
}
```

## HTML structure with `hx-boost`

Booster Pack expects the `hx-target` and `hx-select` attributes to be specified with `hx-boost`, and to reference a *child element* of `<body>` with an ID of `main`. This would usually also be the [hx-history-elt](https://htmx.org/attributes/hx-history-elt/) element used for history restores.

For example, if you want to boost links in the whole document:

```html
<body hx-ext="booster" 
      hx-boost="true"
      hx-target="#main"
      hx-select="#main"
      hx-swap="outerHTML">
    <main id="main" hx-history-elt>
        [Content that gets swapped]
    </main>
</body>
```

Alternatively, to only boost selected links, inside or outside of the swap target:
```html
<body hx-ext="booster">
    <header id="header">
        <nav
            hx-boost="true"
            hx-target="#main"
            hx-select="#main"
            hx-swap="outerHTML">
            <a href="/">Home</a>
            <a href="/page2.html">Page 2</a>
            <a href="/page3.html">Page 3</a>
        </nav>
    </header>
    <main id="main" hx-history-elt>
        [Content that gets swapped]
    </main>
</body>
```

## HTML structure without `hx-boost`

Not boosting? No problem. Your scripts will still be dynamically imported and use loading strategies, and Booster Pack will look for them inside any html fragments that you swap into the page with htmx. Booster Pack's only requirement is that you include an element with the ID `main`:

```html
<body hx-ext="booster">
    <main id="main" hx-history-elt>
    </main>
</body>
```

## Attributes

### id
Every component instance must have a unique id. If you reuse a component multiple times in the same document, make sure all have unique id attributes.

### data-booster
The name of your component. The name must be alphanumeric, no spaces, underscores, or hyphens. This must match the filename of your script.

### data-load
The loading strategy to use for the component instance. See [Loading strategies](https://github.com/croxton/htmx-booster-pack#loading-strategies) below.

### data-options
A JSON formatted string of options to pass to your component.

```html
<ul
    id="share-buttons"
    data-booster="share"
    data-options='{
         "share"  : [
            "device",
            "linkedin",
            "facebook",
            "twitter",
            "email",
            "copy"
        ],
        "title"  : "My website page",
        "label"  : "Share on",
        "device" : "Share using device sharing",
        "url"    : "https://mywebsite.com"
    }'
></ul>
```

### data-reset
When a component instance is reinitialised on history restore (the user navigates to a page using the browser’s back/forward buttons), the `innerHTML` is automatically reset to its original state, so that your script always has the same markup to work with when it mounts. However, this may not be the desired behaviour when you are appending to the original markup (for example, adding new rows to a table) - in which case you can disable this feature with `data-reset="false"`.

### data-version
An alphanumeric versioning string / hash that will be appended to your script, for cache-busting.

## The `Booster` class

Components are ES6 module classes that extend the `Booster` base class. They are imported dynamically on demand and run directly in the browser. If you need to import npm packages you can use CDNs such as [Skypack](https://www.skypack.dev/), [ESM](https://esm.sh) and [Unpkg](https://unpkg.com), or just host the package files in your project.

### Properties

### elm 
`{string}` A query selector for the element the component is attached to, e.g. `#my-element`.

### options
`{array}` Variable holding options of the component. Default options can be set in the constructor. Options get automatically rewritten from the `data-options` attribute, which should be passed a JSON formatted string.

```html
<div id="my-thing-1" data-booster="myThing" data-options='{"option1":"value1","option2":"value2"}'>
```
```js
constructor() {
    this.options = {
        option1: "default value",
        anotherOption: "default value",
    };
    console.log(this.options); // {"anotherOption":"default value","option1":"value1","option2":"value2"}
}
```

### Methods

The `Booster` base class provides lifecycle hooks that you can override to implement custom behaviour:

#### mount() 
Use this method to initialise your component logic.

```js
mount() {
  this.instance = document.querySelector(this.elm);
  confetti();
}
````

#### beforeUnmount()
Called right before a component instance is to be unmounted. Use this method to:
- Perform any DOM-contingent cleanup before a component is removed from the DOM. For example, video is downloaded into a seperate buffer in memory which can only be released by removing the `src` attribute of a `<video>` element _before_ it is removed from the DOM.
- Create exit animations.

```js
beforeUnmount() {
  if (this.video) {
    this.video.removeAttribute('src'); // remove buffer
  }
}
````

#### unmount()
Called after a component has been unmounted (removed from the DOM). Use this method to cleanup so that the browser can perform garbage collection and release memory: 
- Remove element references
- Disconnect intersection or mutation observers. 
- Remove event listeners that you attached to global objects or dom elements.
- Clear any running timers.
- Abort async tasks / promises.
- Close open server connections.
- Destroy state if you set it.

```js
unmount() {
  this.instance = null;
  confetti.reset();
}
````

#### refresh() 
Used by [conductors](https://github.com/croxton/htmx-booster-pack#conductors) only. Use this method to "refresh" the state of elements managed by the class. By default, `refresh()` will call `unmount()` and then `mount()` on the component, but you can override this method to use your own "refresh" logic.

```js
refresh() {
  this.unmount();
  this.mount();
}
````

The `Booster` base class also provides methods for storing and retrieving data that is specific to a component instance, that can be shared across all instances of a given component, or across all components globally:

#### setState(scope, changes)
Method called to update state. Only changes of state are required to be passed in a form of an object, and these will be merged with current state. Objects stored in state can be scoped as follows:

* `local`: only known to the component instance.
* `component`: shared by all instances of the same class, allowing them to communicate.
* `global`: shared by all components globally.

Use the `component` and `global` scopes with caution: sharing state has the potential to introduce memory leaks if you store large objects, references to dom nodes that get swapped out, or forget to destroy state in `unmount()`.

```js
this.setState('local', {
  a: "a"
});
```

#### getState(scope, defaults)
Retrieve state from the specified scope, optionally passing an object with a set of default values.

```js
let currentState = this.getState('component', { a:null, b:null });
```

#### stateChange(changes)
Called by the `setState` method, with any changes to state passed as an object and intended to be overridden in your class. An example use of this method would be to perform all DOM manipulation in one place.

```js
stateChange(stateChanges) {
    if('a' in stateChanges) {
        // "a" was updated
    }
}
```

#### destroyState(scope)
Reset state in the given scope. If you have used state, call this in the `unmount()` method of your class.
```js
this.destroyState('component');
```

Finally, the `Booster` base class provides utility methods for lazyloading third party scripts and stylesheets:

#### css(urls)
Since ES6 modules running in the browser can’t dynamically import CSS, this method provides a convenient way to load an array of stylesheet URLs, returning a promise. Stylesheets will only be loaded once no matter how many component instances you have, or which pages they appear on.

```js
this.css(['https://cdn.plyr.io/3.7.8/plyr.css']).then(() => {
  this.doSomethingElse();
});
```

#### js(urls)
Load an array of JavaScript files, which may be convenient when scripts cannot be imported as ECMAScript Modules (ESM). The files will only be loaded once no matter how many component instances you have.

```js
this.js(['https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js']).then(() => {
  this.doSomethingElse();
});
```

### Example class

#### html
```html
<div id="my-thing-1" data-booster="myThing" data-options='{"message":"Hello!"}'></div>
```

#### js
```js
export default class MyThing extends Booster {

  constructor(elm) {
    super(elm);

    // default options here are merged with those set on the element
    // with data-options='{"option1":"value1"}'
    this.options = {
      message: "Hi, I'm thing",
    };
  }

  mount() {
    // setup and mount your component instance
    this.thing = document.querySelector(this.elm);

    // do amazing things...
    this.clicked = (e) => {
      console.log('Hello!');
    }
    this.clickHandler = this.clicked.bind(this);
    window.addEventListener('click', this.clickHandler);

    this.thingObserver = new IntersectionObserver(...);

    this.setState('component', {
      playingVideoId: "123"
    });
  }

  unmount() {
    // remove any event listeners you created on global objects like 'window'
    // and on any dom elements that you created in mount()
    window.removeEventListener('click', this.clickHandler);
    this.clickHandler = null;

    // remove any observers you connected
    this.thingObserver.disconnect();
    this.thingObserver = null;

    // unset any references to DOM nodes
    this.thing = null;
    
    // destroy state if you used it
    this.destroyState('component');
  }
}
```

### Conductors

Conductors are a special type of Booster class for managing **multiple** elements matching a selector, rather than being attached to individual elements via `data-booster=""` attributes. They can be a more efficient way to coordinate the behaviour of groups of separated elements, such as lazy loading images, or updating the active state of navigation menus. To register a conductor add a `conductors` array to your meta tag. Specify the conductor name, CSS selector, loading strategy, and version for each conductor you want to register. A conductor is loaded and mounted using the specified strategy when its selector is detected in the dom, and unmounted (but not destroyed) when it is no longer found in the dom; as such, conductors are stateful - they retain any properties that you set on the class regardless of mount/unmount lifecycles, unless you destroy the properties in `unmount()`. Conductors are also not bound to a htmx target, so mounted conductors will be "refreshed" (unmount/mount) on every swap, if the selector remains in the dom after the swap.
```html
<meta name="booster-config" content='{
      "basePath" : "/scripts/boosts/",
      "conductors" : [
        { "conductor": "myClass1", "selector" : "[data-thing1]", "strategy": "eager", "version": "1" },
        { "conductor": "myClass2", "selector" : ".thing2", "strategy": "visible", "version": "1" },
      ]
    }'>
```

## Loading strategies
Loading strategies allow you to load components asynchronously on demand instead of up-front, freeing up the main thread and speeding up page rendering.

#### Eager
The default strategy if not specified. If the component is present in the page on initial load, or in content swapped into the dom by htmx, it will be loaded and mounted immediately.


#### Event
Components can listen for an event on `window` to be triggered before they are loaded. Pass the event name in parentheses.

```html
<div id="my-thing-1" data-booster="myThing" data-load="event (htmx:validation:validate)"></div>
```

#### Idle
Uses `requestIdleCallback` (where supported) to load when the main thread is less busy. Where `requestIdleCallback` isn’t supported (Safari) we use an arbitrary 200ms delay to allow the main thread to clear.

Best used for components that aren’t critical to the initial paint/load.

```html
<div id="my-thing-1" data-booster="myThing" data-load="idle"></div>
```

#### Media
The component will be loaded when the provided media query evaluates as true.

```html
<div id="my-thing-1" data-booster="myThing" data-load="media (max-width: 820px)"></div>
```

#### Visible
Uses IntersectionObserver to only load when the component is in view, similar to lazy-loading images. Optionally, custom root margins can be provided in parentheses.

```html
<div id="my-thing-1" data-booster="myThing" data-load="visible (100px 100px 100px 100px)"></div>
```

#### Combined strategies
Strategies can be combined by separating with a pipe |, allowing for advanced and complex code splitting. All strategies must resolve to trigger loading of the component.

```html
<div id="my-thing-1" data-booster="myThing" data-load="idle | visible | media (min-width: 1024px)"></div>
```

## Using a bundler?

Booster Pack exports some handy modules that you can use to implement your own dynamic imports within a build system such as Vite or Webpack, using the same syntax described here.

Install Booster Pack:
```bash
npm i htmx-booster-pack
```

Use like this:
```js
import { Booster, BoosterExt, BoosterFactory, BoosterConductor, loadStrategies } from 'htmx-booster-pack';
```

### Custom component factory

You'll need to write your own factory to make components, so that your bundler can do code splitting and file hashing. See [/lib/boosterFactory.js](https://github.com/croxton/htmx-booster-pack/blob/main/lib/boosterFactory.js) for an example.

Pass your factory to the extension to load it. The extension name is passed as the second parameter (if you want to change it from the default, 'booster'):

```js
// Create a custom htmx extension with the name 'custom-booster', 
// matching elements with the attribute 'data-custom-booster'
import ComponentFactory from './componentFactory';
new BoosterExt(ComponentFactory, 'custom-booster');
```

Your `lazyload()` must keep Booster's bookkeeping right, because htmx can swap an element out while its component is still loading:

- Add the selector to `this.loading` while the component loads, and skip elements that are already loaded or loading.
- Give up if a loading strategy resolves `false` (its element was swapped out), or if the element is no longer in the page. A swap can replace it with a new element that has the same id, so check the element itself rather than looking up its id.
- Give up if a newer load for the same selector has started, and only remove your own entry from `this.loading` when you finish.
- Mount with `this.mountComponent(module, component, selector, el)`. It checks the default export, sets `mounted`, and records which element the component is mounted on.

Full example for Vite:

```js
import { BoosterExt, BoosterFactory, loadStrategies } from 'htmx-booster-pack';

// Your custom factory
class ComponentFactory extends BoosterFactory {

  constructor(extension='booster') {
    super(extension);
  }

  // Overwrite the lazyload method so that dynamic imports are done in a
  // way that is compliant with your build system's requirements for the
  // dynamic import path, to allow code-splitting, file hashing and HMR.
  // This example works with Vite:
  lazyload(el) {
    const component = el.dataset[this.extension];
    const strategy = el.dataset.load ?? null;
    const id = el.getAttribute('id');

    if (!id) {
      return console.warn(`Booster Pack: an instance of ${component} doesn't have an ID attribute. Skipping.`);
    }

    const selector = `#${CSS.escape(id)}`;

    // prevent duplicate component instances for the same element
    if (
      this.loaded.some((item) => item.selector === selector) ||
      this.loading.includes(selector)
    ) {
      return;
    }
    this.loading.push(selector);

    // A newer load for the same selector replaces this token, cancelling this one.
    // (Created here rather than as a class field: Booster calls lazyload()
    // from its constructor, before a subclass's fields are initialised.)
    this.loadTokens ??= new Map();
    const token = {};
    this.loadTokens.set(selector, token);
    const isCurrent = () => this.loadTokens.get(selector) === token;

    Promise.all(loadStrategies(strategy, selector))
      .then((results) => {
        // A strategy resolves false when its element is swapped out
        if (!isCurrent() || results.includes(false) || !el.isConnected) {
          return null;
        }
        // 1. Import path must be relative
        // 2. Do not use @alias's
        // 3. Must have a hardcoded extension
        return import(`../boosts/${component}.js`);
      })
      .then((lazyComponent) => {
        if (!lazyComponent || !isCurrent()) {
          return;
        }
        const instance = this.mountComponent(lazyComponent, component, selector, el);
        if (instance) {
          this.loaded.push({
            name: component,
            selector: selector,
            instance: instance,
          });
        }
      })
      .catch((error) => {
        console.error(`Booster Pack: failed to load component ${component}.`, error);
      })
      .finally(() => {
        if (isCurrent()) {
          this.loadTokens.delete(selector);
          this.loading = this.loading.filter(item => item !== selector);
        }
      });
  }
}

// Create a custom htmx extension with the name 'custom-booster',
// matching elements with the attribute 'data-custom-booster'
new BoosterExt(ComponentFactory, 'custom-booster');
```

You can get creative with the types of component Booster Pack makes. Here's an example of a [custom factory](https://github.com/croxton/craftcms-hda-starter-kit/blob/main/src/scripts/framework/componentFactory.js) that also makes Vue SFCs.

### Custom conductor factory

Similarly, you will need to write your own factory to make conductors if you want to take advantage of code-splitting and file hashing. See [/lib/boosterConductor.js](https://github.com/croxton/htmx-booster-pack/blob/main/lib/boosterConductor.js) for an example.

```js
import ConductorFactory from './conductorFactory';
new ConductorFactory('custom-booster', [
  { conductor: 'unveil', selector: '[data-unveil]', strategy: 'eager' },
  { conductor: "scrollAnimation", selector: "[data-sal]", strategy: "eager" }
]);
```

As with components, track the load in `this.loading`, give up if a loading strategy resolves `false`, and remove only your own entry when you finish. A conductor waiting on a strategy such as `visible` watches the element that matched its selector when it started loading. If a swap removes that element, cancel the load in `lifeCycle()` so it can start again for the conductor's new elements.

Full example for Vite:

```js
import { BoosterConductor, loadStrategies } from 'htmx-booster-pack';

export default class ConductorFactory extends BoosterConductor {
  constructor(extension = 'booster', conductors = []) {
    super(extension, conductors);
  }

  /**
   * Manage the conductor lifecycle
   *
   * @param {object}  entry
   */
  lifeCycle(entry) {
    const pending = this.pendingLoads?.get(entry.conductor);

    // The element its loading strategy is waiting on has been removed:
    // cancel that load so the conductor can load again
    if (pending?.el && !pending.el.isConnected) {
      this.pendingLoads.delete(entry.conductor);
      this.loading = this.loading.filter(item => item !== entry.conductor);
      this.publish('booster:detached', { selector: entry.selector, target: null });
    }

    super.lifeCycle(entry);
  }

  /**
   * Import a conductor and run its constructor
   * We'll use lazy loading for the chunk file
   *
   * @param {object}  entry
   */
  lazyload(entry) {
    if (this.loaded[entry.conductor] || this.loading.includes(entry.conductor)) {
      return;
    }
    this.loading.push(entry.conductor);

    // Created here rather than as a class field: Booster registers conductors
    // from its constructor, before a subclass's fields are initialised.
    this.pendingLoads ??= new Map();
    const pending = {
      el: entry.selector ? document.querySelector(entry.selector) : null,
    };
    this.pendingLoads.set(entry.conductor, pending);
    const isCurrent = () => this.pendingLoads.get(entry.conductor) === pending;

    Promise.all(loadStrategies(entry.strategy, entry.selector))
      .then((results) => {
        // A strategy resolves false when its element is swapped out
        if (!isCurrent() || results.includes(false)) {
          return null;
        }
        return import(`../components/local/${entry.conductor}.js`);
      })
      .then((lazyConductor) => {
        if (!lazyConductor || !isCurrent()) {
          return;
        }
        // Conductor selector is still in the dom after waiting for the load strategy?
        if (entry.selector && !document.querySelector(entry.selector)) {
          return;
        }
        const conductor = new lazyConductor.default(entry.selector);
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
          this.pendingLoads.delete(entry.conductor);
          this.loading = this.loading.filter(item => item !== entry.conductor);
        }
      });
  }
}
```


## Thank you

Inspired by:

* [Async Alpine](https://github.com/Accudio/async-alpine)
* [Gia](https://github.com/giantcz/gia)
