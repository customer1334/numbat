export const RULES = Object.freeze({
  minPlayers: 2,
  maxPlayers: 4,
  initialHp: 5,
  maxHp: 6,
  initialDigit: 1,
  modulus: 10,
  healing: 1,
  damage: Object.freeze({
    fist: 1, reflect: 1, knife: 1, hook: 1, grenade: 3, ambush: 1,
    single: 1, double: 1, // 每发伤害
  }),
});

export const CONTROLLERS = Object.freeze(['human', 'easy', 'normal', 'hard']);

export function randomItem(items, random) {
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) throw new RangeError('随机值应在 [0, 1) 内');
  return items[Math.floor(value * items.length)];
}
