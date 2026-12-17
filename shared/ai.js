import { applyAction, legalActions } from './engine.js';
import { randomItem } from './config.js';
import { canShoot, ready } from './rules.js';

// 相对收益。同一张手牌已消耗时，不再计算对应能力的价值。
function value(player) {
  if (!player.hp) return 0;
  const { hands } = player;
  let score = 60 + player.hp * 10;
  for (const h of hands) {
    if (ready(h, 5)) score += 7;
    if (ready(h, 8)) score += 6;
    if (ready(h, 0)) score += 5;
  }
  if (canShoot(hands[0], hands[1]) || canShoot(hands[1], hands[0])) score += 4;
  return score;
}

function evaluate(game, actor) {
  if (game.winner !== null) return game.winner === actor ? 10000 : -10000;
  if (!game.players[actor].hp) return -10000;
  return game.players.reduce((total, player, seat) =>
    total + (seat === actor ? 1.15 : -1) * value(player), 0);
}

// 预测一次决策时，将它触发的强制选敌一起评估，避免漏算小刀和手榴弹。
function outcomes(game, action) {
  const next = applyAction(game, action);
  if (next.prompt?.phase !== 'target' || next.prompt.actor !== action.actor) return [next];
  return legalActions(next).flatMap(choice => outcomes(next, choice));
}

function score(game, actor, hard) {
  const current = evaluate(game, actor);
  if (!hard || !game.prompt) return current;
  // 自己还有暗枪等机会时，先按保留机会估算下一个对手的威胁。
  if (game.prompt.actor === actor && game.prompt.phase === 'response') {
    const skip = legalActions(game).find(a => a.type === 'skip');
    game = applyAction(game, skip);
  }
  if (!game.prompt || game.prompt.actor === actor) return evaluate(game, actor);
  const worst = Math.min(...legalActions(game).flatMap(a =>
    outcomes(game, a).map(result => evaluate(result, actor))));
  return current * 0.3 + worst * 0.7;
}

export function chooseAction(game, random = Math.random) {
  if (!game.prompt) throw new RangeError('本局已结束');
  const actor = game.prompt.actor;
  const level = game.players[actor].controller;
  if (level === 'human') throw new RangeError('当前需要真人操作');
  const actions = legalActions(game);
  if (level === 'easy') return randomItem(actions, random);
  // 预测不需要复制历史事件，且不向真实战斗日志写入任何内容。
  const position = { ...game, log: [] };
  const scores = actions.map(action => Math.max(...outcomes(position, action)
    .map(result => score(result, actor, level === 'hard'))));
  const best = Math.max(...scores);
  return randomItem(actions.filter((_, i) => scores[i] === best), random);
}
