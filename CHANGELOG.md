# Changelog

All notable changes to this project will be documented in this file.

## [1.3.0] - 2026-12-08

### Fixed

- `beforeUnmount()` now runs for components inside the element htmx is about to swap. Previously it used the target of the previous swap, so a small swap elsewhere on the page (e.g. a polling component) called `beforeUnmount()` on every component in `#main` the first time it ran, and a later swap of `#main` skipped it.
- `beforeUnmount()` is no longer called when htmx will not swap the response (`shouldSwap` is false), when a `htmx:beforeSwap` listener cancels or retargets the swap, or for swap styles that don't remove content (e.g. `beforeend`, `none`).
- Components are now tracked by the element they are mounted on, not only by their id:
  - A swap whose settled element has no id no longer unmounts and remounts every component in `#main`. Nor does an outerHTML swap with several top-level elements, or a `beforeend`-style swap.
  - A component whose own element is replaced by an outerHTML swap is mounted again.
  - A component still waiting on its loading strategy (e.g. `visible`, `media`, `event`) is cancelled when its element is swapped out. Previously it could mount without its strategy being met, and mount twice when the new content reused the same id.
  - Pending loads elsewhere on the page are no longer forgotten after a swap.
- Back/forward navigation now calls `beforeUnmount()` for components in the history element, not only those in the last swapped target.
- Conductors are no longer torn down by responses that aren't swapped (e.g. 204 or error responses).
- A conductor waiting on its loading strategy can load again after its element is removed and later returns.
- Conductors registered without a `version` no longer request `?v=undefined`.
- The `event` loading strategy no longer leaks event listeners.
- Component-scoped state is keyed by the component class rather than its name, so components that a minifier gives the same name no longer share state. Component state is no longer stored inside global state: `getState('global')` no longer includes it, and `destroyState('global')` no longer clears it.
- `css()` and `js()` load a stylesheet or script again after it failed to load. Previously the failed tag stayed in the page, and the next call resolved with it.

### Changed

- `BoosterFactory.mount()` and `refresh()` take the element to scan for new components; `beforeUnmount()` takes the element about to be swapped. Called without arguments they behave as before.
- `htmx.config.currentTargetId` is still set after each swap for backwards compatibility, but Booster no longer relies on it, and `BoosterConductor` no longer sets it.
- Built with Vite 8 (Rolldown). The bundles are now fully minified, with identifier names kept, and no longer transpile class fields, so they need a browser from about 2022 onwards (Vite 8's default `baseline-widely-available` target).

### Added

- A test suite: Vitest in browser mode with Playwright Chromium, covering the `Booster` class, loading strategies, component and conductor lifecycles across htmx swaps and history navigation, the README's custom factory examples, and the built bundle. Run `npm test`, and `npm run test:dist` to build and test the bundle.

## [1.2.0] - 2026-09-23

### ⚠️ Breaking changes
- Components no longer need to call `mount()` in the constructor.
- The `event` loading strategy now listens for custom events on `window` instead of `document.body`. You may need to update your code to dispatch events that trigger component loading to `window`, e.g. change `document.body.dispatchEvent(new CustomEvent('myCustomEvent'))` to `window.dispatchEvent(new CustomEvent('myCustomEvent'))`;

### Added

- Added `beforeUnmount()` lifecycle support for cleanup that must happen before a component is removed from the DOM (e.g. removing video buffers).
- Added a `booster:detached` event that loading strategies can use to perform cleanup routines.
- Added a helper function `js()` for lazy loading JavaScript files (for non-module scripts that can’t be statically imported).
- Added support for htmx 2.0.5+ history restore behaviour while retaining backwards compatibility.

### Fixed

- Prevented unresolved loading strategies from leaking memory.
- Fixed history restores for conductors when using htmx 2.0.5+.
- Fixed lifecycle cleanup edge cases when elements are swapped or removed.
- Components loaded via custom events are now triggered only once.

## [1.1.3] - 2025-09-06

### Changed

- Replaced Skypack examples with jsDelivr.
- Updated README documentation, including an example HTML structure for usage without `hx-boost`.

### Fixed

- Fixed conductor history restore behaviour for htmx 2.0.5+.
- Added compatibility with revised htmx history restore logic.

## [1.1.2] - 2024-05-29

### Fixed

- Fixed `data-reset="false"` behaviour for components.

## [1.1.0] - 2023-12-21

### Added

- Added Conductors for managing multiple elements from a single class.
- Added support for using `hx-history-preserve` on elements swapped by htmx.

### Changed

- Updated README documentation.

## [1.0.0] - 2023-12-07

### Added

- Exported `BoosterFactory` so it can be subclassed.
- Added reusable Booster extension support with custom factories.
- Added npm/import workflow support.
- Added separate browser script and npm module build workflow.
- Added optional component state with local, component, and global scopes.
- Added component loading strategies.
- Added cache-busting support via component version strings.
- Added dynamic component loading based on `data-booster` attributes.

### Changed

- Refactored the extension to support different factories.
- Split library code into separate imports.
- Updated package build workflow.
- Standardised naming and documentation.

## [0.x] - 2023-12-03

### Added

- Initial Booster Pack implementation.
- Initial example components and demo pages.
- Initial Vite build setup.
- Initial README documentation.