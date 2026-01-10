import Phaser from 'phaser';
import GameScene from './scenes/GameScene.js';
import { CONSTANTS } from './constants.js';
import logoUrl from '../assets/logo.png';

// Step 3: Validate constants are loaded
console.log('🎮 ZOMBIETIME Prototype - Initializing...');
console.log('✓ Constants loaded:', {
  canvasWidth: CONSTANTS.CANVAS_WIDTH,
  canvasHeight: CONSTANTS.CANVAS_HEIGHT,
  physicsEngine: CONSTANTS.PHYSICS_ENGINE,
  zombieSpeed: CONSTANTS.ZOMBIE_SPEED,
  zombieHealth: CONSTANTS.ZOMBIE_HEALTH_MAX,
});

const logo = document.getElementById('game-logo');
if (logo) {
  logo.src = logoUrl;
}

const sidePanels = document.getElementById('side-panels');
const updateSidePanelsWidth = () => {
  if (!sidePanels) {
    return;
  }

  const width = Math.ceil(sidePanels.getBoundingClientRect().width);
  document.documentElement.style.setProperty('--side-panels-width', `${width}px`);
};

if (sidePanels) {
  updateSidePanelsWidth();
  sidePanels.querySelectorAll('details').forEach((panel) => {
    panel.addEventListener('toggle', updateSidePanelsWidth);
  });
  window.addEventListener('resize', updateSidePanelsWidth);
}

// Step 4: Configure Phaser game with Matter.js physics
const config = {
  type: Phaser.AUTO,
  width: CONSTANTS.CANVAS_WIDTH,
  height: CONSTANTS.CANVAS_HEIGHT,
  parent: 'game-container',
  scene: [GameScene],
  physics: {
    default: CONSTANTS.PHYSICS_ENGINE,
    matter: {
      enableSleeping: false,
      gravity: { y: 0 },
      debug: false // Set to true for collision visualization
    }
  },
  render: {
    pixelArt: true,
    antialias: false
  }
};

console.log('✓ Phaser config created with Matter.js physics');
const game = new Phaser.Game(config);
console.log('✓ Game instance created successfully');
