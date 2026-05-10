export default class Card {
  constructor(id, text) {
    this.id = id;
    this.text = text;
    this.element = this.createCardElement();
  }

  createCardElement() {
    const cardEl = document.createElement('div');
    cardEl.classList.add('card');
    cardEl.dataset.id = this.id;

    const textNode = document.createTextNode(this.text);
    cardEl.append(textNode);

    const deleteBtn = document.createElement('button');
    deleteBtn.classList.add('card-delete');
    // используем символ умножения (крестик)
    deleteBtn.innerHTML = '\u00D7'; // "×"
    cardEl.append(deleteBtn);

    return cardEl;
  }
}
