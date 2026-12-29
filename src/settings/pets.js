// The Pets page: their size, shown as large as it will be on the screen, and their names.
import { PETS } from '../shared/pets.js';
import { paint, petImage } from '../pets/paint.js';

const GROUND = 14; // as in settings.css

export function createPetSettings({ update }) {
  const canvas = document.querySelector('#pet-preview canvas'), names = document.querySelector('#pet-names');
  let settings = null;

  const inputs = PETS.map(({ id, name }) => {
    const label = document.createElement('label'), portrait = document.createElement('canvas'), input = document.createElement('input');
    Object.assign(portrait, { width: 36, height: 38 });
    portrait.getContext('2d').drawImage(petImage(id, { body: 'sit' }), -6, -6);
    Object.assign(input, { type: 'text', className: 'text', maxLength: 16, placeholder: name, spellcheck: false });
    input.setAttribute('aria-label', `Name of the ${id}`);
    input.addEventListener('change', () => update({ pets: { names: { ...settings.names, [id]: input.value } } }));
    label.append(portrait, input);
    names.append(label);
    return { id, input };
  });

  /** Two of them on the spot, moving a little. */
  function draw() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!settings || !width) return; // another page is open
    const ratio = devicePixelRatio, t = performance.now() / 1000;
    canvas.width = width * ratio; canvas.height = height * ratio;
    const ctx = canvas.getContext('2d'), scale = Math.max(1, Math.round(3 * settings.size * ratio)) / ratio;
    const y = height - GROUND, eyes = t % 3 < 0.15 ? 'shut' : 'open';
    ctx.scale(ratio, ratio);
    paint(ctx, {
      scale, things: [], front: [],
      pets: [
        { kind: 'cat', x: width * 0.3, y, face: 1, angle: 0, lean: 0, stretch: 0, pivot: 13, pose: { walk: 1 + (Math.floor(t * 13) % 8), bob: Math.floor(t * 3.5) % 2, tail: Math.floor(t * 2) % 2, eyes } },
        { kind: 'dragon', x: width * 0.7, y, face: -1, angle: 0, lean: 0, stretch: 0, pivot: 13, pose: { body: 'sit', paw: Math.floor(t * 4) % 2 ? 'wave' : 'wave2', eyes: 'happy', mouth: 'open' } },
      ],
    });
  }
  let timer = 0;

  return {
    /** Keep them moving, while the page is open. */
    play(on) {
      clearInterval(timer);
      if (on) { draw(); timer = setInterval(draw, 60); }
    },
    render(next) {
      settings = next;
      for (const { id, input } of inputs) if (input !== document.activeElement || input.value.trim() === '') input.value = next.names[id];
      draw();
    },
  };
}
