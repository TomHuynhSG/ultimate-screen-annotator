// What can go behind a framed screenshot. Drawn by editor/frame.js, so they are sharp at any size.
// Everything is in fractions of the frame: x and y from its top left corner.

/**
 * base:  colours from the top left to the bottom right
 * glows: [x, y, radius, colour], soft spots of light on top of that
 * hills: [left, first bend, second bend, right, colour on the left, colour on the right],
 *        curves given by their heights, from back to front; everything below is filled
 * petals: { x, y, rings: [[how many, first angle, length, width, colour on one side, on the other]] },
 *        a flower that is not stretched with the frame: lengths are fractions of its longer side
 * beams: [x, y, angle, spread, colour], light from a point; angles are in degrees, 0 to the right
 */
export const WALLPAPER_GROUPS = [{ id: 'mac', label: 'Mac style' }, { id: 'windows', label: 'Windows style' }, { id: 'plain', label: 'Plain' }];

export const WALLPAPERS = [
  { id: 'coast', label: 'Coast', group: 'mac', base: ['#1b2a6b', '#e8637a'], glows: [[0.75, 0.1, 0.6, '#ff9d6c']], hills: [
    [0.42, 0.1, 0.62, 0.3, '#5b2a9d', '#f0506e'], [0.62, 0.4, 0.78, 0.44, '#2f49d1', '#a93bb5'],
    [0.72, 0.95, 0.55, 0.74, '#1f8fe0', '#3b3fc4'], [0.95, 0.78, 1.02, 0.84, '#25c3dc', '#2a62d8'],
  ] },
  { id: 'lagoon', label: 'Lagoon', group: 'mac', base: ['#0f2a5e', '#58c6c9'], glows: [[0.2, 0.05, 0.6, '#3f7de0']], hills: [
    [0.35, 0.62, 0.22, 0.5, '#1d5fae', '#38b2c0'], [0.58, 0.42, 0.8, 0.58, '#15807f', '#5fd0b0'],
    [0.86, 0.66, 0.92, 0.72, '#0c4a6e', '#1fa39a'],
  ] },
  { id: 'dunes', label: 'Dunes', group: 'mac', base: ['#f6c58f', '#d9668a'], glows: [[0.72, 0.18, 0.4, '#fff0c9']], hills: [
    [0.5, 0.38, 0.6, 0.42, '#c75b7a', '#ef9a6a'], [0.66, 0.78, 0.46, 0.64, '#8c3f73', '#d96f63'],
    [0.88, 0.7, 0.96, 0.76, '#4f2a5e', '#a34a6b'],
  ] },
  { id: 'orchard', label: 'Orchard', group: 'mac', base: ['#d9f0c0', '#5fb58f'], glows: [[0.25, 0.1, 0.5, '#fff7cf']], hills: [
    [0.46, 0.3, 0.58, 0.4, '#8fcf8a', '#4faa86'], [0.6, 0.76, 0.5, 0.66, '#4a9d74', '#2c7d73'],
    [0.9, 0.7, 0.92, 0.8, '#1f6b5c', '#174f57'],
  ] },
  { id: 'aurora', label: 'Aurora', group: 'mac', base: ['#3b1f8f', '#0f6fb8'], glows: [
    [0.1, 0.9, 0.7, '#e0489a'], [0.9, 0.1, 0.65, '#38d6c8'], [0.55, 0.5, 0.45, '#7a5cf0'],
  ] },
  { id: 'peach', label: 'Peach', group: 'mac', base: ['#ffd2a8', '#ff8fa3'], glows: [
    [0.1, 0.1, 0.55, '#fff0d8'], [0.95, 0.25, 0.6, '#ffb36b'], [0.7, 1, 0.65, '#f06fb0'],
  ] },
  { id: 'sky', label: 'Sky', group: 'mac', base: ['#a9d4ff', '#6f9bf2'], glows: [
    [0.15, 0.15, 0.6, '#e6f5ff'], [0.95, 0.85, 0.65, '#9f8bf5'], [0.3, 1, 0.5, '#7fd8f0'],
  ] },
  { id: 'berry', label: 'Berry', group: 'mac', base: ['#7a1fa0', '#f0466b'], glows: [
    [0.05, 0.05, 0.6, '#4a35d6'], [0.95, 0.9, 0.6, '#ff9a5a'], [0.6, 0.3, 0.4, '#d83fa5'],
  ] },
  { id: 'petals', label: 'Petals', group: 'windows', base: ['#dbe9f7', '#a9c8ec'], glows: [[0.5, 0.5, 0.6, '#f2f8ff']], petals: { x: 0.5, y: 0.56, rings: [
    [9, 10, 0.62, 0.2, '#6fb4ff', '#0b4fd0'], [8, 32, 0.5, 0.17, '#8fd0ff', '#1467e6'], [7, 5, 0.34, 0.13, '#b5e3ff', '#2a7df2'],
  ] } },
  { id: 'petals-dark', label: 'Dark petals', group: 'windows', base: ['#0a1020', '#04060c'], glows: [[0.5, 0.55, 0.6, '#12306e']], petals: { x: 0.5, y: 0.56, rings: [
    [9, 10, 0.62, 0.2, '#2f7bea', '#04164a'], [8, 32, 0.5, 0.17, '#4b9bff', '#08267a'], [7, 5, 0.34, 0.13, '#7fc0ff', '#0d3cae'],
  ] } },
  { id: 'beam', label: 'Beam', group: 'windows', base: ['#021a3a', '#043a70'], glows: [[0.8, 0.45, 0.75, '#0a78c8'], [0.8, 0.45, 0.25, '#7fdcff']], beams: [
    [0.8, 0.45, 180, 26, '#59c8ff'], [0.8, 0.45, 205, 14, '#8fe0ff'], [0.8, 0.45, 152, 16, '#3aa9f0'], [0.8, 0.45, 20, 30, '#59c8ff'], [0.8, 0.45, 250, 18, '#2f95e0'],
  ] },
  { id: 'meadow', label: 'Meadow', group: 'windows', base: ['#2f7fe0', '#bfe2ff'], glows: [
    [0.2, 0.2, 0.22, '#ffffff'], [0.36, 0.14, 0.16, '#ffffff'], [0.85, 0.28, 0.24, '#ffffff'],
  ], hills: [[0.6, 0.5, 0.42, 0.56, '#7cc04a', '#5aa53a'], [0.78, 0.62, 0.86, 0.7, '#5fae35', '#3b8a2b']] },
  { id: 'flare', label: 'Flare', group: 'windows', base: ['#1a1440', '#0d1030'], petals: { x: 0.95, y: 1.02, rings: [
    [16, 0, 1.25, 0.16, '#ff8ac0', '#5a2fd0'], [14, 12, 0.95, 0.14, '#ffb07a', '#c23aa8'], [12, 4, 0.6, 0.12, '#ffd9a0', '#ff6f7d'],
  ] } },
  { id: 'mist', label: 'Mist', group: 'plain', base: ['#eef1f5', '#cfd6e0'], glows: [[0.2, 0.1, 0.6, '#ffffff'], [0.9, 0.95, 0.6, '#c3cbe0']] },
  { id: 'night', label: 'Night', group: 'plain', base: ['#2a2f3a', '#101318'], glows: [[0.8, 0.1, 0.6, '#3d4a66'], [0.1, 1, 0.5, '#2b2440']] },
];
