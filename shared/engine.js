import { RULES, CONTROLLERS, randomItem } from './config.js';
import { newHand, ready, opponents, record, canShoot, hasGrenade, add, attack } from './rules.js';

function createPlayer({ name, controller = 'human' }, seat) {
  if (!CONTROLLERS.includes(controller)) throw new RangeError('未知的玩家类型');
  return {
    name: name?.trim() || `玩家 ${seat + 1}`, controller,
    hp: RULES.initialHp, maxHp: RULES.maxHp,
    hands: [newHand(RULES.initialDigit), newHand(RULES.initialDigit)],
  };
}

export function createGame({ seats = [{}, {}], first = 0 } = {}, random = Math.random) {
  if (!Array.isArray(seats) || seats.length < RULES.minPlayers || seats.length > RULES.maxPlayers) {
    throw new RangeError('需要 2～4 个座位');
  }
  const players = Array.from(seats, createPlayer);
  const turn = first === 'random' ? randomItem(players.map((_, i) => i), random) : first;
  if (!Number.isInteger(turn) || !players[turn]) throw new RangeError('先手座位无效');
  const game = { players, first, turn, turnNumber: 1, step: 0, winner: null, log: [] };
  startTurn(game);
  return game;
}

export function restartGame(game, random = Math.random) {
  return createGame({ seats: game.players, first: game.first }, random);
}

// 返回可直接提交的完整操作。step 也能区分同一玩家连续两次选敌。
export function legalActions(game) {
  if (!game.prompt) return [];
  const { phase, actor } = game.prompt;
  const base = { step: game.step, actor };
  const targets = opponents(game, actor);
  const { hands } = game.players[actor];
  if (phase === 'target') {
    return targets.map(target => ({ ...base, type: 'target', target }));
  }
  const actions = [];
  if (phase === 'response') {
    actions.push({ ...base, type: 'skip' });
    hands.forEach((h, hand) => {
      if (ready(h, 8)) {
        for (const target of targets) actions.push({ ...base, type: 'ambush', hand, target });
      }
    });
    return actions;
  }
  hands.forEach((h, hand) => {
    const other = 1 - hand;
    if (h.value === 4) {
      actions.push({ ...base, type: 'touch', hand, target: actor, targetHand: other });
    }
    for (const target of targets) {
      for (const targetHand of [0, 1]) {
        actions.push({ ...base, type: 'touch', hand, target, targetHand });
      }
      if (canShoot(h, hands[other])) actions.push({ ...base, type: 'shoot', hand, target });
    }
  });
  return actions;
}

function startTurn(game) {
  record(game, 'turn', { actor: game.turn });
  nextFist(game, 0);
}

function nextFist(game, from) {
  const actor = game.turn;
  const hand = game.players[actor].hands.findIndex((h, i) => i >= from && ready(h, 0));
  if (hand >= 0) return requestTarget(game, 'fist', hand);
  game.prompt = { phase: 'main', actor };
}

function requestTarget(game, effect, hand) {
  const actor = game.turn;
  const targets = opponents(game, actor);
  game.prompt = { phase: 'target', actor, effect, hand };
  if (targets.length === 1) resolveTarget(game, targets[0]);
}

function resolveTarget(game, target) {
  const { effect, actor, hand } = game.prompt;
  attack(game, { effect, actor, hand, target });
  if (game.winner !== null) return;
  if (effect === 'fist') return nextFist(game, hand + 1);
  if (effect === 'grenade') return nextResponse(game, 0);
  checkGrenade(game);
}

function checkGrenade(game) {
  const { hands } = game.players[game.turn];
  if (hasGrenade(hands)) return requestTarget(game, 'grenade', hands.findIndex(h => h.value === 0));
  nextResponse(game, 0);
}

// 始终从本回合的原座位计算顺序，行动者中途被淘汰也不改变基准。
function nextResponse(game, offset) {
  const count = game.players.length;
  for (let i = offset; i < count; i++) {
    const actor = (game.turn + i) % count;
    const player = game.players[actor];
    if (player.hp && player.hands.some(h => ready(h, 8))) {
      game.prompt = { phase: 'response', actor };
      return;
    }
  }
  do {
    game.turn = (game.turn + 1) % count;
  } while (!game.players[game.turn].hp);
  game.turnNumber++;
  startTurn(game);
}

function execute(game, action) {
  const { type, actor, hand, target } = action;
  if (type === 'target') return resolveTarget(game, target);
  if (type === 'ambush' || type === 'skip') {
    if (type === 'skip') record(game, 'skip', { actor });
    else attack(game, { effect: 'ambush', actor, hand, target });
    if (game.winner !== null) return;
    const count = game.players.length;
    return nextResponse(game, (actor - game.turn + count) % count + 1);
  }
  if (type === 'shoot') {
    const ammo = game.players[actor].hands[1 - hand].value;
    attack(game, { effect: ammo === 1 ? 'single' : 'double', actor, hand, target });
    if (game.winner === null) nextResponse(game, 0);
    return;
  }
  const effect = add(game, action);
  if (effect) return requestTarget(game, effect, hand);
  checkGrenade(game);
}

export function applyAction(game, input) {
  return runAction(game, input);
}

// 仅在真实对局需要回放时记录中间状态。电脑预测依旧只计算终局状态。
export function traceAction(game, input) {
  const frames = [];
  const next = runAction(game, input, frames);
  return { next, frames };
}

function runAction(game, input, frames) {
  const action = legalActions(game).find(candidate =>
    input && Object.keys(candidate).length === Object.keys(input).length &&
    Object.entries(candidate).every(([key, value]) => input[key] === value));
  if (!action) throw new RangeError('操作不合法或已过期');
  const next = {
    ...game, step: game.step + 1, log: game.log.slice(),
    players: game.players.map(player => ({
      ...player, hands: player.hands.map(hand => ({ ...hand })),
    })),
  };
  if (frames) next.frames = frames;
  execute(next, action);
  if (frames) delete next.frames;
  return next;
}
