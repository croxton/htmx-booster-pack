export default class Throws {
  constructor(elm) {
    window.thrown = this;
  }

  mount() {
    throw new Error('mount failed');
  }
}
