// The stock panel: the part on screen, the stores that carry it, and what a check answers.
import { availableUnits } from './stock.js';

export class StockPanel {
  constructor(part, stores) {
    this.part = part;
    this.stores = stores;
    this.store = stores[0].id;
    this.stock = null;
  }

  choose(store) {
    this.store = store;
    this.stock = null;
  }

  async check() {
    this.stock = await availableUnits(this.store, this.part);
  }

  draw(root) {
    const name = document.createElement('h2');
    name.textContent = this.part.name;
    const stores = document.createElement('div');
    stores.setAttribute('role', 'group');
    for (const s of this.stores) {
      const pick = document.createElement('button');
      pick.textContent = s.name;
      pick.setAttribute('aria-pressed', String(s.id === this.store));
      pick.addEventListener('click', () => this.choose(s.id));
      stores.append(pick);
    }
    const ask = document.createElement('button');
    ask.type = 'submit';
    ask.textContent = 'Check stock';
    ask.addEventListener('click', () => this.check());
    const line = document.createElement('output');
    line.textContent = this.stock ? inWords(this.stock) : 'Pick a store, then check.';
    root.replaceChildren(name, stores, ask, line);
  }
}

function inWords(stock) {
  return `${stock.units} available`;
}
