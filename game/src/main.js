// TUMBLEWORKS: boot, the fixed-step game loop, and ?shot= screenshot mode.
// One job: start the world, run it at 1/60 s, and paint every frame.

import { FIELD_HEIGHT, FIELD_WIDTH } from './config.js';
import { createSoundEngine, playBoom, playChime, playPop, playThud, setMuted, unlockAudio } from './audio.js';
import { bindCanvasInput, bindKeyboard, bindToolbar, markActiveTool } from './input.js';
import { renderWorld } from './render.js';
import { runShot } from './shots.js';
import { clearDynamic, createWorld, loadBestScore, resetWorld, saveBestScore, stepWorld } from './world.js';

const STEP = 1 / 60;

function drainEvents(world, sound) {
  for (const event of world.events) {
    if (event.type === 'impact') playThud(sound, event.strength);
    else if (event.type === 'placed' || event.type === 'weld' || event.type === 'axle' || event.type === 'spring') playPop(sound);
    else if (event.type === 'goal' || event.type === 'master') playChime(sound);
    else if (event.type === 'bomb') playBoom(sound);
  }
  world.events.length = 0;
}

function updateBestScore(world) {
  if (world.score > world.bestScore) {
    world.bestScore = world.score;
    saveBestScore(world.bestScore);
  }
}

export function bootGame(canvas, document, window) {
  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  const seed = Number(params.get('seed') || 1) || 1;

  const ctx = canvas.getContext('2d');
  const world = createWorld(seed);
  world.bestScore = loadBestScore();
  const sound = createSoundEngine();
  sound.muted = world.muted;
  // Test hook: the smoke driver and the physics self-test read the world here.
  window.__tumbleworks = { world, sound };

  const toolbarButtons = bindToolbar(document, world, sound, (tool) => {
    markActiveTool(toolbarButtons, tool);
    document.getElementById('tool-name').textContent = toolLabel(tool);
  });
  markActiveTool(toolbarButtons, world.selectedTool);

  bindCanvasInput(canvas, world, sound, () => {});
  bindKeyboard(window, document, world, sound, {
    onToolChange: (tool) => {
      markActiveTool(toolbarButtons, tool);
      document.getElementById('tool-name').textContent = toolLabel(tool);
    },
    onPause: (paused) => {
      document.getElementById('pause-state').textContent = paused ? 'Paused — Space to resume' : '';
    },
    onClear: () => clearDynamic(world),
    onReset: () => {
      resetWorld(world);
      world.score = 0;
    },
    onMute: (muted) => {
      setMuted(sound, muted);
      document.getElementById('mute-state').textContent = muted ? 'Muted (M)' : '';
    },
    onGravity: (mode) => {
      document.getElementById('gravity-state').textContent = `Gravity: ${mode}`;
    },
  });

  document.getElementById('clear-btn').addEventListener('click', () => {
    unlockAudio(sound);
    clearDynamic(world);
  });
  document.getElementById('reset-btn').addEventListener('click', () => {
    unlockAudio(sound);
    resetWorld(world);
    world.score = 0;
  });

  if (shotName) {
    // Screenshot mode: stage deterministically, paint once, signal readiness.
    document.body.classList.add('shot-mode');
    const ok = runShot(world, shotName);
    renderWorld(ctx, world);
    window.__shotReady = ok;
    return { world, sound, shot: shotName };
  }

  let lastTime = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepWorld(world, STEP);
      accumulator -= STEP;
    }
    drainEvents(world, sound);
    updateBestScore(world);
    renderWorld(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { world, sound, shot: null };
}

function toolLabel(tool) {
  return tool.charAt(0).toUpperCase() + tool.slice(1);
}

// The page boots itself when loaded as a module.
const canvas = document.getElementById('game-canvas');
if (canvas) bootGame(canvas, document, window);
