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

// 枪弹配对时立即耗弹。多人选敌只决定受击者，不再检查或扣除弹药。
function triggerShot(hands) {
  const hand = hands.findIndex((gun, i) => canShoot(gun, hands[1 - i]));
  if (hand < 0) return;
  const ammo = hands[1 - hand];
  ammo.abilityUsed = true;
  return { effect: ammo.value === 1 ? 'single' : 'double', hand };
}

// 每次触碰都重新获得主动手的数字，包括加零。被碰的手不刷新。
export function add(game, { actor, hand, target, targetHand }) {
  const player = game.players[actor];
  const before = player.hands[hand].value;
  const operand = game.players[target].hands[targetHand].value;
  const value = (before + operand) % RULES.modulus;
  const event = { actor, hand, target, targetHand, before, operand, value };
  const { hands } = player;
  if (operand === 0) event.refreshed = true;
  hands[hand] = newHand(value);
  const shot = triggerShot(hands);
  if (shot) event.autoShot = shot.effect;
  record(game, 'add', event);
  if (shot) return shot;
  if (hasGrenade(hands)) return { effect: 'grenade', hand: hands.findIndex(h => h.value === 0) };
  if (value === 6) {
    const hp = player.hp;
    player.hp = Math.min(player.maxHp, hp + RULES.healing);
    record(game, 'heal', { actor, hand, amount: player.hp - hp, hp: player.hp });
  }
  if (value === 3) return { effect: 'knife', hand };
  if (value === 9) return { effect: 'hook', hand };
}

// 双弹锁定同一目标，每发独立检查盾牌、生命和胜负。
export function attack(game, { effect, actor, hand, target }) {
  const source = game.players[actor];
  const event = { actor, hand, target, effect };
  if (effect === 'grenade') {
    for (const component of source.hands) component.abilityUsed = true;
  } else if (effect === 'ambush') {
    source.hands[hand].abilityUsed = true;
  } else if (effect === 'double') {
    hit(game, { ...event, shot: 1 });
    if (game.players[target].hp > 0) hit(game, { ...event, shot: 2 });
    return;
  }
  hit(game, event);
}

function hit(game, event) {
  const { actor, target, effect } = event;
  const victim = game.players[target];
  const shields = victim.hands.flatMap((h, i) => ready(h, 5) ? [i] : []);
  if (effect !== 'grenade' && shields.length) {
    const broken = effect === 'hook' ? shields : shields.slice(0, 1);
    for (const index of broken) victim.hands[index].abilityUsed = true;
    record(game, effect === 'hook' ? 'destroy' : 'block', { ...event, shields: broken });
    if (effect === 'fist') {
      // 反伤直接扣生命，保留出拳者自己的盾牌。
      damage(game, { effect: 'reflect', actor: target, hand: broken[0], target: actor, targetHand: event.hand });
    }
    return;
  }
  damage(game, event);
}

function damage(game, event) {
  const { actor, target, effect } = event;
  const victim = game.players[target];
  const power = RULES.damage[effect];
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
