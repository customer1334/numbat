import { RULES } from './config.js';

export const newHand = value => ({ value, abilityUsed: false });
export const ready = (hand, value) => hand.value === value && !hand.abilityUsed;

export function opponents(game, actor) {
  return game.players.flatMap((player, seat) =>
    seat !== actor && player.hp > 0 ? [seat] : []);
}

export function record(game, type, details) {
  const event = { turn: game.turnNumber, type, ...details };
  game.log.push(event);
  game.frames?.push({ event, players: structuredClone(game.players) });
}

export function canShoot(gun, ammo) {
  return (ready(gun, 7) && (ready(ammo, 1) || ready(ammo, 2))) ||
    (ready(gun, 8) && ready(ammo, 1));
}

export function hasGrenade(hands) {
  return hands.some(h => ready(h, 0)) && hands.some(h => ready(h, 1));
}

// 只改动引擎为本次操作创建的副本。未改变数字时，完整保留原手牌状态。
export function add(game, { actor, hand, target, targetHand }) {
  const player = game.players[actor];
  const before = player.hands[hand].value;
  const operand = game.players[target].hands[targetHand].value;
  const value = (before + operand) % RULES.modulus;
  if (before !== value) player.hands[hand] = newHand(value);
  record(game, 'add', { actor, hand, target, targetHand, before, operand, value });
  if (before === value) return;
  if (value === 6) {
    const hp = player.hp;
    player.hp = Math.min(player.maxHp, hp + RULES.healing);
    record(game, 'heal', { actor, hand, amount: player.hp - hp, hp: player.hp });
  }
  if (value === 3) return 'knife';
  if (value === 9) return 'hook';
}

// 所有攻击共用一次结算。先消耗攻击资源，再处理盾牌、伤害和胜负。
export function attack(game, { effect, actor, hand, target }) {
  const source = game.players[actor];
  const victim = game.players[target];
  const event = { actor, hand, target, effect };
  if (effect === 'grenade') {
    for (const component of source.hands) component.abilityUsed = true;
  } else if (effect === 'ambush') {
    source.hands[hand].abilityUsed = true;
  } else if (effect === 'single' || effect === 'double') {
    source.hands[1 - hand].abilityUsed = true;
  }

  const shields = victim.hands.flatMap((h, i) => ready(h, 5) ? [i] : []);
  const power = RULES.damage[effect];
  if (effect !== 'grenade' && shields.length) {
    const broken = effect === 'hook' ? shields : shields.slice(0, 1);
    for (const index of broken) victim.hands[index].abilityUsed = true;
    record(game, effect === 'hook' ? 'destroy' : 'block', { ...event, shields: broken });
    return;
  }

  const amount = Math.min(victim.hp, power);
  victim.hp -= amount;
  record(game, 'damage', { ...event, power, amount, hp: victim.hp });
  if (victim.hp > 0) return;
  record(game, 'eliminated', { actor, target });
  if (opponents(game, actor).length === 0) {
    game.winner = actor;
    game.prompt = null;
    record(game, 'win', { actor });
  }
}
