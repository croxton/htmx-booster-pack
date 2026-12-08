// Logs its lifecycle calls to window.log as '<selector>:<call>'
export default class Probe {
  constructor(elm) {
    this.elm = elm;
  }

  mount() {
    const el = document.querySelector(this.elm);
    el.dataset.mounts = Number(el.dataset.mounts ?? 0) + 1;
    window.log.push(`${this.elm}:mount`);
  }

  beforeUnmount() {
    window.connectedAtBeforeUnmount ??= {};
    window.connectedAtBeforeUnmount[this.elm] = Boolean(document.querySelector(this.elm)?.isConnected);
    window.log.push(`${this.elm}:beforeUnmount`);
  }

  unmount() {
    window.log.push(`${this.elm}:unmount`);
  }
}
