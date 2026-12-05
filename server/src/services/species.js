import { config } from '../config.js';

// Species are cat, dog, turtle, fox. The server picks one at random on hatch.
// Old pets (blob/frog/ghost) map to the new set on first touch.
const LEGACY_MAP = { blob: 'cat', frog: 'turtle', ghost: 'fox' };

export function randomSpecies() {
  const list = config.pet.species;
  return list[Math.floor(Math.random() * list.length)];
}

export function normalizeSpecies(species) {
  if (config.pet.species.includes(species)) return species;
  return LEGACY_MAP[species] || 'cat';
}
