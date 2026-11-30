// The brain areas the game can light up. Case Files use the short ids (pfc, striatum, amygdala).
// Colors are colorblind safe, and every area also has a number, so color is never the only clue.
export const BRAIN_REGIONS = [
  { id: 'pfc', num: 1, name: 'Prefrontal cortex', job: 'the brakes, for planning and self control', color: '#0072B2' },
  { id: 'striatum', num: 2, name: 'Ventral striatum', job: 'the reward center, which uses dopamine', color: '#E69F00' },
  { id: 'amygdala', num: 3, name: 'Amygdala', job: 'the emotion and threat alarm', color: '#CC79A7' },
]
