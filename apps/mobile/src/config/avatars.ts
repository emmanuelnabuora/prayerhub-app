// Ready-made profile pictures, drawn from the icon font the app already ships
// with so they look the same on every phone. The server stores "preset:<key>"
// and only accepts keys it knows: keep in step with apps/api/src/common/avatars.ts.
export type AvatarPreset = { key: string; icon: string; color: string; label: string };

const make = (rows: [string, string, string, string][]): AvatarPreset[] =>
  rows.map(([key, icon, color, label]) => ({ key, icon, color, label }));

export const AVATAR_GROUPS: { title: string; items: AvatarPreset[] }[] = [
  {
    title: 'Animals',
    items: make([
      ['cat', 'cat', '#C2703D', 'Cat'], ['dog', 'dog', '#8A5A36', 'Dog'], ['rabbit', 'rabbit', '#B0607A', 'Rabbit'],
      ['panda', 'panda', '#3A4A5C', 'Panda'], ['koala', 'koala', '#5F7186', 'Koala'], ['elephant', 'elephant', '#4F6D8F', 'Elephant'],
      ['penguin', 'penguin', '#1F3B57', 'Penguin'], ['owl', 'owl', '#7A5230', 'Owl'], ['turtle', 'turtle', '#3E7D55', 'Turtle'],
      ['fish', 'fish', '#2A7F9E', 'Fish'], ['butterfly', 'butterfly', '#7B5AA6', 'Butterfly'], ['bee', 'bee', '#A97A2E', 'Bee'],
    ]),
  },
  {
    title: 'Nature',
    items: make([
      ['flower', 'flower', '#B5557F', 'Flower'], ['tulip', 'flower-tulip', '#C0473F', 'Tulip'], ['leaf', 'leaf', '#4B8A4A', 'Leaf'],
      ['tree', 'tree', '#2F6B45', 'Tree'], ['palm', 'palm-tree', '#2E8475', 'Palm tree'], ['mountain', 'image-filter-hdr', '#54688A', 'Mountains'],
      ['sun', 'white-balance-sunny', '#C98A1B', 'Sun'], ['moon', 'moon-waning-crescent', '#3D4485', 'Moon'], ['star', 'star', '#A97A2E', 'Star'],
      ['waves', 'waves', '#1F7A99', 'Waves'],
    ]),
  },
  {
    title: 'Vehicles',
    items: make([
      ['car', 'car', '#B2443B', 'Car'], ['sportscar', 'car-sports', '#1F5F8B', 'Sports car'], ['bus', 'bus', '#B87A14', 'Bus'],
      ['bicycle', 'bicycle', '#3C7D5C', 'Bicycle'], ['motorbike', 'motorbike', '#4A4F57', 'Motorbike'], ['train', 'train', '#5B4B8A', 'Train'],
      ['airplane', 'airplane', '#2F72A8', 'Airplane'], ['sailboat', 'sail-boat', '#1D7A84', 'Sailboat'], ['rocket', 'rocket-launch', '#8C3F6B', 'Rocket'],
      ['tractor', 'tractor', '#5B7A2E', 'Tractor'],
    ]),
  },
  {
    title: 'Faith',
    items: make([
      ['cross', 'cross', '#071827', 'Cross'], ['church', 'church', '#6A4C93', 'Church'], ['hands', 'hands-pray', '#A97A2E', 'Praying hands'],
      ['candle', 'candle', '#B5622B', 'Candle'], ['bible', 'book-cross', '#7A2E3A', 'Bible'], ['bird', 'bird', '#4F86A8', 'Bird'],
      ['heart', 'heart', '#B83A4B', 'Heart'], ['anchor', 'anchor', '#1F3B57', 'Anchor'], ['music', 'music', '#2E7D6B', 'Music'],
      ['crown', 'crown', '#94702A', 'Crown'],
    ]),
  },
];

const BY_VALUE = new Map(AVATAR_GROUPS.flatMap((g) => g.items).map((a) => [`preset:${a.key}`, a]));

export function findAvatar(value?: string | null): AvatarPreset | undefined {
  return value ? BY_VALUE.get(value) : undefined;
}
