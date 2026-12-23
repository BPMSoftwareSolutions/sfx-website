// The order page under the frontend: what the page shows for the notice the order form hands it, money in the shop's own currency.
export class OrderPage {
  constructor(locale = 'en-US', currency = 'USD') {
    this.money = new Intl.NumberFormat(locale, { style: 'currency', currency });
  }

  show(tone, order, totalCents, refusal) {
    if (tone === 'placed') return { shown: `Order ${order} placed · ${this.money.format(totalCents / 100)}` };
    if (tone === 'refused') return { shown: `Not placed · ${refusal}` };
    return { shown: 'Quantity must be a whole number' };
  }

  close() {}
}
