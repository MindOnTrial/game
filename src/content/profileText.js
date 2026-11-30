// Text for the Decision Profile. It is the same for every case.
// Fun and educational only: never a test or a diagnosis.
export const PROFILE_TEXT = {
  peer: {
    heading: 'Friends watching',
    more: { emoji: '🚦', name: 'Peer Powered', text: 'You took more risks when others were watching. In the brain studies, friends watching gave the teen reward center a boost.' },
    same: { emoji: '🧊', name: 'Cool Under Eyes', text: 'You drove the same way alone and watched. Friends watching did not change your choices this time.' },
    less: { emoji: '🛡️', name: 'Extra Careful', text: 'You took fewer risks when others were watching. Some people slow down when they feel watched.' },
  },
  patience: {
    heading: 'Now or later',
    high: { emoji: '🌱', name: 'Future Planner', text: 'You often picked the bigger reward later. Waiting uses the prefrontal cortex, the brakes.' },
    mid: { emoji: '⚖️', name: 'Balancer', text: 'You mixed now and later. You weighed each deal on its own.' },
    low: { emoji: '⚡', name: 'Right Now', text: 'You often picked the reward now. Rewards right now light up the reward center strongly.' },
  },
  mind: {
    heading: 'New evidence',
    changed: { emoji: '🔄', name: 'Open Mind', text: 'You changed your vote after new evidence. Being willing to update is a key skill for a judge.' },
    stayed: { emoji: '🪨', name: 'Steady', text: 'You kept your vote after new evidence. You held on to your first view.' },
  },
  note: 'This profile is just for fun and learning. It is not a test or a diagnosis. Your brain is still growing, and every style has strengths.',
}
