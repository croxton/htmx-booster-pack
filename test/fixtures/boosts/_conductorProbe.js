// Make a conductor that logs its lifecycle calls to window.log as '<name>:<call>'
export default name => class {
  constructor(selector) {
    this.selector = selector;
  }

  mount() {
    window.log.push(`${name}:mount`);
  }

  beforeUnmount() {
    window.log.push(`${name}:beforeUnmount`);
  }

  unmount() {
    window.log.push(`${name}:unmount`);
  }

  refresh() {
    window.log.push(`${name}:refresh`);
  }
};
