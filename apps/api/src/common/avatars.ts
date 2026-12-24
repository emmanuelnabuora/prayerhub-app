// Ready-made profile pictures. The app draws them itself, so only the name is
// stored (as "preset:<name>" in users.avatar_url). Keep this list in step with
// apps/mobile/src/config/avatars.ts.
export const AVATAR_KEYS = [
  'cat', 'dog', 'rabbit', 'panda', 'koala', 'elephant', 'penguin', 'owl', 'turtle', 'fish', 'butterfly', 'bee',
  'flower', 'tulip', 'leaf', 'tree', 'palm', 'mountain', 'sun', 'moon', 'star', 'waves',
  'car', 'sportscar', 'bus', 'bicycle', 'motorbike', 'train', 'airplane', 'sailboat', 'rocket', 'tractor',
  'cross', 'church', 'hands', 'candle', 'bible', 'bird', 'heart', 'anchor', 'music', 'crown',
];
export const AVATAR_VALUES = AVATAR_KEYS.map((key) => `preset:${key}`);
