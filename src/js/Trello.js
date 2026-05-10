import Column from './Column.js';

export default class Trello {
  constructor(containerId = 'board') {
    this.container = document.getElementById(containerId);
    this.columns = [];
    this.storageKey = 'trello_state';
    // Drag state
    this.draggedCard = null;
    this.sourceColumn = null;
    this.sourceIndex = null;   // индекс карточки в исходной колонке
    this.clone = null;
    this.startX = 0;
    this.startY = 0;
    this.shiftX = 0;
    this.shiftY = 0;
    this.placeholder = null;
    this.placeholderColumn = null;
    this.placeholderInsertIndex = null;
    this.isDragging = false;
    this.hasMoved = false;
    // bind
    this.onMouseMove = this.onMouseMove.bind(this);
    this.onMouseUp = this.onMouseUp.bind(this);
  }

  init() {
    const saved = localStorage.getItem(this.storageKey);
    if (saved) {
      try {
        const state = JSON.parse(saved);
        this.columns = state.map(col => {
          // Удаляем дубликаты по id
          const uniqueCards = [];
          const seenIds = new Set();
          for (const cardData of col.cards) {
            if (!seenIds.has(cardData.id)) {
              seenIds.add(cardData.id);
              uniqueCards.push(cardData);
            }
          }
          return new Column(col.id, col.title, uniqueCards);
        });
        const correctTitles = ['Выполнить', 'В процессе', 'Выполнено'];
        this.columns.forEach((col, idx) => {
          if (col.title !== correctTitles[idx]) {
            col.title = correctTitles[idx];
          }
        });
      } catch {
        this.setDefaultColumns();
      }
    } else {
      this.setDefaultColumns();
    }
    this.bindEvents();
    this.render();
  }

  setDefaultColumns() {
    this.columns = [
      new Column(this.generateId(), 'Выполнить', []),
      new Column(this.generateId(), 'В процессе', []),
      new Column(this.generateId(), 'Выполнено', [])
    ];
  }

  generateId() {
    return `col_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  bindEvents() {
    this.columns.forEach(col => {
      col.onAddCard = () => this.saveState();
      col.onDeleteCard = () => this.saveState();
    });

    this.container.addEventListener('mousedown', (evt) => {
      const cardEl = evt.target.closest('.card');
      if (!cardEl) return;
      if (evt.button !== 0) return;
      evt.preventDefault();

      const columnEl = cardEl.closest('.column');
      if (!columnEl) return;
      const columnId = columnEl.dataset.columnId;
      const cardId = cardEl.dataset.id;
      const sourceCol = this.columns.find(c => c.id === columnId);
      const index = sourceCol.cards.findIndex(c => c.id === cardId);
      const card = sourceCol.cards[index];
      if (!card) return;

      this.startDrag(card, sourceCol, index, cardEl, evt);
    });
  }

  startDrag(card, sourceCol, sourceIndex, cardEl, event) {
    this.draggedCard = card;
    this.sourceColumn = sourceCol;
    this.sourceIndex = sourceIndex;
    this.isDragging = true;
    this.hasMoved = false;

    const rect = cardEl.getBoundingClientRect();
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.shiftX = event.clientX - rect.left;
    this.shiftY = event.clientY - rect.top;

    // Клон
    this.clone = cardEl.cloneNode(true);
    this.clone.classList.add('card-clone');
    this.clone.style.width = `${rect.width}px`;
    this.clone.style.left = `${event.clientX - this.shiftX}px`;
    this.clone.style.top = `${event.clientY - this.shiftY}px`;
    document.body.append(this.clone);

    // Плейсхолдер
    this.placeholder = document.createElement('div');
    this.placeholder.classList.add('placeholder');
    this.placeholder.style.height = `${rect.height}px`;
    cardEl.replaceWith(this.placeholder);

    document.body.classList.add('grabbing');

    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mouseup', this.onMouseUp);
  }

  onMouseMove(event) {
    if (!this.isDragging) return;

    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // Только после преодоления порога начинаем обрабатывать как перетаскивание
    if (!this.hasMoved && distance > 5) {
      this.hasMoved = true;
    }

    if (!this.hasMoved) return; // ещё просто клик – ничего не делаем

    // Перемещаем клон
    this.clone.style.left = `${event.clientX - this.shiftX}px`;
    this.clone.style.top = `${event.clientY - this.shiftY}px`;

    const targetColumn = this.getColumnUnderPoint(event.clientX, event.clientY);
    if (!targetColumn) {
      this.removePlaceholder();
      this.placeholderColumn = null;
      this.placeholderInsertIndex = null;
      return;
    }

    // Временно удаляем плейсхолдер для корректного расчёта координат
    if (this.placeholder && this.placeholder.parentElement) {
      this.placeholder.remove();
    }

    const cards = targetColumn.cards;
    const container = targetColumn.cardsContainer;
    const cardElements = [...container.children].filter(el => el.classList.contains('card'));
    let insertIndex = 0;

    if (cards.length > 0) {
      let placed = false;
      for (let i = 0; i < cardElements.length; i++) {
        const cardEl = cardElements[i];
        const rect = cardEl.getBoundingClientRect();
        if (event.clientY <= rect.bottom) {
          if (event.clientY < rect.top + rect.height / 2) {
            insertIndex = i;
          } else {
            insertIndex = i + 1;
          }
          placed = true;
          break;
        }
      }
      if (!placed) {
        insertIndex = cards.length;
      }
    } else {
      insertIndex = 0;
    }

    this.placePlaceholder(targetColumn, insertIndex);
    this.placeholderColumn = targetColumn;
    this.placeholderInsertIndex = insertIndex;
  }

  placePlaceholder(targetColumn, insertIndex) {
    if (!this.placeholder) return;
    const container = targetColumn.cardsContainer;
    const children = container.children;

    if (insertIndex >= children.length) {
      container.append(this.placeholder);
    } else {
      children[insertIndex].before(this.placeholder);
    }
  }

  removePlaceholder() {
    if (this.placeholder && this.placeholder.parentElement) {
      this.placeholder.remove();
    }
  }

  getColumnUnderPoint(clientX, clientY) {
    for (const col of this.columns) {
      const colRect = col.getBoundingClientRect();
      if (clientX >= colRect.left && clientX <= colRect.right &&
          clientY >= colRect.top && clientY <= colRect.bottom) {
        return col;
      }
    }
    return null;
  }

  onMouseUp(event) {
    if (!this.isDragging) return;

    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('mouseup', this.onMouseUp);
    document.body.classList.remove('grabbing');

    if (this.clone) {
      this.clone.remove();
      this.clone = null;
    }

    // Простой клик без перетаскивания – восстанавливаем карточку на место
    if (!this.hasMoved) {
      if (this.placeholder && this.placeholder.parentElement) {
        this.placeholder.replaceWith(this.draggedCard.element);
      }
      // Сбрасываем всё состояние без сохранения
      this.draggedCard = null;
      this.sourceColumn = null;
      this.sourceIndex = null;
      this.placeholder = null;
      this.placeholderColumn = null;
      this.placeholderInsertIndex = null;
      this.isDragging = false;
      return;
    }

    // Полноценное перетаскивание
    const finalColumn = this.placeholderColumn;
    let insertIndex = this.placeholderInsertIndex;

    this.removePlaceholder();

    if (finalColumn && this.draggedCard && this.sourceColumn) {
      // Удаляем из исходной колонки
      this.sourceColumn.removeCard(this.draggedCard.id);

      // Если перемещение внутри одной колонки, корректируем индекс вставки
      if (finalColumn === this.sourceColumn && insertIndex !== null) {
        if (insertIndex > this.sourceIndex) {
          insertIndex -= 1;
        }
      }

      this.insertCardAt(finalColumn, this.draggedCard, insertIndex);
      this.saveState();
    } else {
      // Перетащили мимо колонок – возвращаем на исходное место
      if (this.draggedCard && this.sourceColumn) {
        // Вставляем на исходную позицию
        this.insertCardAt(this.sourceColumn, this.draggedCard, this.sourceIndex);
        this.saveState();
      }
    }

    this.draggedCard = null;
    this.sourceColumn = null;
    this.sourceIndex = null;
    this.placeholder = null;
    this.placeholderColumn = null;
    this.placeholderInsertIndex = null;
    this.isDragging = false;
  }

  insertCardAt(column, card, index) {
    // Вставка в массив
    if (index >= column.cards.length) {
      column.cards.push(card);
    } else {
      column.cards.splice(index, 0, card);
    }
    // Вставка DOM-элемента
    const container = column.cardsContainer;
    const cardElements = [...container.children].filter(el => el.classList.contains('card'));
    if (index >= cardElements.length) {
      container.append(card.element);
    } else {
      cardElements[index].before(card.element);
    }
  }

  render() {
    this.container.replaceChildren();
    this.columns.forEach(col => {
      this.container.append(col.render());
    });
  }

  saveState() {
    const state = this.columns.map(col => ({
      id: col.id,
      title: col.title,
      cards: col.cards.map(c => ({ id: c.id, text: c.text }))
    }));
    localStorage.setItem(this.storageKey, JSON.stringify(state));
  }
}
