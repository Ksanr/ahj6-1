import Card from './Card.js';

export default class Column {
  constructor(id, title, cards = []) {
    this.id = id;
    this.title = title;
    this.cards = cards.map(cardData => new Card(cardData.id, cardData.text));
    this.element = null;
    // колбэки для оповещения родителя (Trello)
    this.onAddCard = null;
    this.onDeleteCard = null;
  }

  render() {
    this.element = document.createElement('div');
    this.element.classList.add('column');
    this.element.dataset.columnId = this.id;

    const titleEl = document.createElement('div');
    titleEl.classList.add('column-title');
    titleEl.textContent = this.title;
    this.element.append(titleEl);

    this.cardsContainer = document.createElement('div');
    this.cardsContainer.classList.add('cards-container');
    this.element.append(this.cardsContainer);

    this.renderCards();

    const addCardBtn = this.createAddCardButton();
    this.element.append(addCardBtn);

    this.element.addEventListener('click', (evt) => {
      // делегирование клика по кнопке удаления карточки
      const deleteBtn = evt.target.closest('.card-delete');
      if (deleteBtn) {
        evt.stopPropagation();
        const cardEl = deleteBtn.closest('.card');
        if (cardEl) {
          this.deleteCard(cardEl.dataset.id);
        }
      }
    });

    return this.element;
  }

  renderCards() {
    this.cardsContainer.replaceChildren();
    this.cards.forEach(card => {
      this.cardsContainer.append(card.element);
    });
  }

  createAddCardButton() {
    const btn = document.createElement('button');
    btn.classList.add('add-card-btn');
    btn.textContent = '+ Добавить другую карточку';
    btn.addEventListener('click', () => this.showAddForm(btn));
    return btn;
  }

  showAddForm(triggerBtn) {
    triggerBtn.replaceWith(this.createAddForm());
  }

  createAddForm() {
    const form = document.createElement('div');
    form.classList.add('add-card-form');

    const textarea = document.createElement('textarea');
    textarea.placeholder = 'Введите название карточки';
    textarea.rows = 3;
    form.append(textarea);

    const controls = document.createElement('div');
    controls.classList.add('form-controls');

    const submitBtn = document.createElement('button');
    submitBtn.classList.add('add-card-submit');
    submitBtn.textContent = 'Добавить карточку';
    controls.append(submitBtn);

    const cancelBtn = document.createElement('button');
    cancelBtn.classList.add('add-card-cancel');
    cancelBtn.innerHTML = '&#10005;';
    controls.append(cancelBtn);

    form.append(controls);

    submitBtn.addEventListener('click', () => {
      const text = textarea.value.trim();
      if (text) {
        this.addCard(text);
        form.replaceWith(this.createAddCardButton());
        if (this.onAddCard) this.onAddCard(this.id);
      }
    });

    cancelBtn.addEventListener('click', () => {
      form.replaceWith(this.createAddCardButton());
    });

    textarea.addEventListener('keydown', (evt) => {
      if (evt.key === 'Enter' && !evt.shiftKey) {
        evt.preventDefault();
        submitBtn.click();
      }
    });

    return form;
  }

  addCard(text) {
    const newId = `card_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newCard = new Card(newId, text);
    this.cards.push(newCard);
    this.cardsContainer.append(newCard.element);
    if (this.onAddCard) this.onAddCard(this.id);
  }

  deleteCard(cardId) {
    const index = this.cards.findIndex(c => c.id === cardId);
    if (index === -1) return;
    const card = this.cards[index];
    card.element.remove();
    this.cards.splice(index, 1);
    if (this.onDeleteCard) this.onDeleteCard(this.id, cardId);
  }

  // Вспомогательные методы для DnD (вызываются из Trello)

  // Вставляет карточку в колонку перед элементом с указанным cardId, или в конец, если targetId = null
  insertCardBefore(card, targetId = null) {
    if (!targetId) {
      this.cards.push(card);
      this.cardsContainer.append(card.element);
      return;
    }
    const index = this.cards.findIndex(c => c.id === targetId);
    if (index === -1) {
      this.cards.push(card);
      this.cardsContainer.append(card.element);
      return;
    }
    // вставка перед найденной карточкой
    this.cards.splice(index, 0, card);
    const targetEl = this.cardsContainer.querySelector(`[data-id="${targetId}"]`);
    if (targetEl) {
      targetEl.before(card.element);
    } else {
      this.cardsContainer.append(card.element);
    }
  }

  // Удаляет карточку из колонки (но не из DOM – это делает вызывающий)
  removeCard(cardId) {
    const index = this.cards.findIndex(c => c.id === cardId);
    if (index === -1) return null;
    const card = this.cards.splice(index, 1)[0];
    return card;
  }

  // Возвращает boundingClientRect контейнера для определения, над какой колонкой находится курсор
  getBoundingClientRect() {
    return this.element.getBoundingClientRect();
  }
}
