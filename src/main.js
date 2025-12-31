import './styles/main.css';
import './styles/ui.css';
import { initScene } from './js/three-setup.js';
import { initInteractions } from './js/interactions.js';
import { initUI } from './js/ui-handler.js';

import { initCursor } from './js/cursor.js';

console.log('Initializing BMW Portfolio...');

document.addEventListener('DOMContentLoaded', () => {
    initScene();
    initInteractions();
    initUI();
    initCursor();
});
