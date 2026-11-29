// TUMBLEWORKS: mouse and keyboard input, plus the toolbar wiring.
// One job: turn clicks, drags and keys into tool actions on the world.

import { TOOLS } from './config.js';
import { cycleGravity, releaseGrab, useToolAt } from './world.js';
import { playClick, unlockAudio } from './audio.js';

export function toolForKey(key) {
  const tool = TOOLS.find((candidate) => candidate.key === key);
  return tool ? tool.id : null;
}

export function bindToolbar(document, world, sound, onToolChange) {
  const buttons = [...document.querySelectorAll('[data-tool]')];
  for (const button of buttons) {
    button.addEventListener('click', () => {
      unlockAudio(sound);
      const tool = button.dataset.tool;
      world.selectedTool = tool;
      world.pendingBody = null;
      world.pendingPoint = null;
      playClick(sound);
      onToolChange(tool);
    });
  }
  return buttons;
}

export function markActiveTool(buttons, tool) {
  for (const button of buttons) {
    button.classList.toggle('active', button.dataset.tool === tool);
  }
}

export function bindCanvasInput(canvas, world, sound, onToolChange) {
  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    unlockAudio(sound);
    const point = canvasPoint(event);
    world.mouseX = point.x;
    world.mouseY = point.y;
    world.mouseDown = true;
    if (world.selectedTool === 'grab') {
      useToolAt(world, 'grab', point.x, point.y);
      world.grabTargetX = point.x;
      world.grabTargetY = point.y;
    } else {
      useToolAt(world, world.selectedTool, point.x, point.y);
    }
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    world.mouseX = point.x;
    world.mouseY = point.y;
    if (world.mouseDown && world.selectedTool === 'grab' && world.grabBody) {
      world.grabTargetX = point.x;
      world.grabTargetY = point.y;
    }
  });

  function endPointer() {
    world.mouseDown = false;
    if (world.selectedTool === 'grab') releaseGrab(world);
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
}

export function bindKeyboard(window, document, world, sound, callbacks) {
  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    const key = event.key.toLowerCase();
    const tool = toolForKey(event.key);
    if (tool) {
      world.selectedTool = tool;
      world.pendingBody = null;
      world.pendingPoint = null;
      callbacks.onToolChange(tool);
      playClick(sound);
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      world.paused = !world.paused;
      callbacks.onPause(world.paused);
    } else if (key === 'c') {
      callbacks.onClear();
    } else if (key === 'r') {
      callbacks.onReset();
    } else if (key === 'm') {
      world.muted = !world.muted;
      callbacks.onMute(world.muted);
    } else if (key === 'g') {
      const mode = cycleGravity(world);
      callbacks.onGravity(mode);
    }
  });
}
