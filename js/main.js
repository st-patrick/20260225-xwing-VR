import * as THREE from 'three';
import { initInput, endFrame, justPressed } from './input.js?v=12';
import { GameState } from './GameState.js?v=12';
import { DesktopRenderer } from './DesktopRenderer.js?v=12';

initInput();

const gameState = new GameState();
const renderer = new DesktopRenderer(gameState);
const clock = new THREE.Clock();

clock.start();
renderer.renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);

  // VR controller input (no-op when not presenting)
  renderer.pollInput();

  if (!renderer.isPresenting && gameState.state === 'GAME_OVER' && justPressed('KeyR')) {
    gameState.restart();
  }

  gameState.update(dt);
  renderer.render(dt);
  endFrame();
});
