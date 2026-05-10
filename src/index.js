import './css/style.css';
import Trello from './js/Trello.js';

document.addEventListener('DOMContentLoaded', () => {
  const app = new Trello('board');
  app.init();
});
