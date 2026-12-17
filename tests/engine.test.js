import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, legalActions, applyAction, restartGame } from '../shared/engine.js';

// 直接摆出指定牌局，测试仍从公开操作入口驱动，不调用内部结算函数。
function position(...pairs) {
  const game = createGame({ seats: pairs.map(() => ({})) });
  pairs.forEach((pair, i) => {
    game.players[i].hands = pair.map(value => ({ value, abilityUsed: false }));
  });
  return game;
}
const hp = game => game.players.map(p => p.hp);
const digits = (game, i = 0) => game.players[i].hands.map(h => h.value);
const used = (game, i = 0) => game.players[i].hands.map(h => h.abilityUsed);
const options = (game, type) => legalActions(game).filter(a => a.type === type);
const events = (game, type) => game.log.filter(e => e.type === type);
const act = (g, type, fields = {}) =>
  applyAction(g, { step: g.step, actor: g.prompt.actor, type, ...fields });
const touch = (g, hand = 0, target = 1, targetHand = 0) => act(g, 'touch', { hand, target, targetHand });
const ambush = (g, hand, target) => act(g, 'ambush', { hand, target });
const aim = (g, target) => act(g, 'target', { target });

test('开局、先手、混合座位与重新开始', () => {
  for (const count of [2, 3, 4]) {
    const seats = Array.from({ length: count }, (_, i) =>
      ({ name: ' P' + i + ' ', controller: ['human', 'easy', 'normal', 'hard'][i] }));
    const game = createGame({ seats, first: count - 1 });
    assert.equal(game.turn, count - 1);
    assert.equal(game.prompt.actor, game.turn);
    assert.equal(legalActions(game).length, 4 * (count - 1));
    for (const [i, p] of game.players.entries()) {
      assert.equal(p.name, 'P' + i);
      assert.equal(p.controller, seats[i].controller);
      assert.equal(p.hp, 5);
      assert.equal(p.maxHp, 6);
      assert.deepEqual(digits(game, i), [1, 1]);
      assert.deepEqual(used(game, i), [false, false]);
    }
    assert.deepEqual(restartGame(touch(game, 0, 0)), game);
    const random = createGame({ seats, first: 'random' }, () => 0.99);
    assert.equal(random.turn, count - 1);
    assert.equal(restartGame(random, () => 0).turn, 0);
  }
  for (const seats of [[], [{}], Array(5).fill({}), [{}, { controller: 'unknown' }]]) {
    assert.throws(() => createGame({ seats }), RangeError);
  }
  for (const first of [-1, 2, 0.1, '0']) assert.throws(() => createGame({ first }), RangeError);
  for (const value of [NaN, -0.1, 1, '0']) {
    assert.throws(() => createGame({ first: 'random' }, () => value), RangeError);
  }
});

test('遍历 100 种加法，只更新发起手，目标数字保持不变', () => {
  for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) {
    const start = position([7, a], [b, 4]);
    const next = touch(start, 1);
    assert.deepEqual(digits(next), [7, (a + b) % 10]);
    assert.deepEqual(digits(next, 1), [b, 4]);
    assert.deepEqual(digits(start), [7, a]);
    assert.equal(start.log.length, 1);
  }
});

test('仅持有 4 时允许双向自碰，同一只手不能碰自己', () => {
  for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) {
    const game = position([a, b], [4, 4]);
    const self = options(game, 'touch').filter(action => action.target === 0);
    assert.deepEqual(self.map(action => [action.hand, action.targetHand]),
      a === 4 || b === 4 ? [[0, 1], [1, 0]] : []);
    for (const action of self) {
      const next = applyAction(game, action);
      const expected = [a, b];
      expected[action.hand] = (a + b) % 10;
      assert.deepEqual(digits(next), expected);
      assert.deepEqual(digits(next, 1), [4, 4]);
    }
  }
  assert.throws(() => touch(position([2, 3], [4, 4]), 0, 0, 1), RangeError);
});

test('已用双弹碰己方 4 得到药酒并保留工具，反向碰则保留已用双弹', () => {
  const game = position([2, 4], [1, 1]);
  game.players[0].hands[0].abilityUsed = true;
  const reverse = touch(game, 0, 0, 1);
  assert.deepEqual(digits(reverse), [6, 4]);
  assert.deepEqual(used(reverse), [false, false]);
  assert.equal(reverse.players[0].hp, 6);
  assert.equal(reverse.turn, 1);
  assert.throws(() => touch(game, 1, 0, 1));
  const next = touch(game, 1, 0, 0);
  assert.deepEqual(digits(next), [2, 6]);
  assert.deepEqual(used(next), [true, false]);
  assert.equal(next.players[0].hp, 6);
});

test('每个数字碰已用的 0 都重新获得，只刷新发起手，手枪立即可响应', () => {
  for (let digit = 0; digit < 10; digit++) {
    const game = position([digit, 5], [0, 4]);
    game.players[1].hands[0].abilityUsed = true;
    game.players[0].hands[0].abilityUsed = [0, 1, 2, 5, 8].includes(digit);
    game.players[0].hands[1].abilityUsed = true;
    const next = touch(game);
    assert.deepEqual(digits(next), [digit, 5]);
    assert.deepEqual(used(next), [false, true]);
    assert.deepEqual(used(next, 1), [true, false]);
    assert.equal(events(next, 'add')[0].refreshed, true);
    assert.equal(next.prompt.phase, digit === 8 ? 'response' : 'main');
    assert.deepEqual(hp(next), [digit === 6 ? 6 : 5, [3, 9].includes(digit) ? 4 : 5]);
  }
});

test('小刀和钩子碰 0 后可另选目标，钩子仍可破双盾', () => {
  for (const digit of [3, 9]) {
    const pending = touch(position([digit, 4], [0, 2], [5, 5]));
    assert.equal(pending.prompt.effect, digit === 3 ? 'knife' : 'hook');
    const next = aim(pending, 2);
    assert.deepEqual(used(next, 2), [true, digit === 9]);
    assert.deepEqual(used(next, 1), [false, false]);
    assert.equal(events(next, 'damage').length, 0);
  }
});

test('碰 0 恢复子弹或手枪后立即射击，发射后弹药再次耗尽', () => {
  for (const [pair, hand] of [[[7, 2], 1], [[8, 1], 0], [[8, 1], 1]]) {
    const game = position(pair, [0, 4]);
    game.players[0].hands[hand].abilityUsed = true;
    game.players[1].hands[0].abilityUsed = true;
    const next = touch(game, hand);
    assert.deepEqual(used(next), [false, true]);
    assert.deepEqual(hp(next), [5, 5 - pair[1]]);
    assert.equal(events(next, 'add')[0].autoShot, pair[1] === 2 ? 'double' : 'single');
    assert.equal(next.prompt.phase, pair[0] === 8 ? 'response' : 'main');
  }
});

test('引爆过的 0 和 1 分别碰 0 才能再炸，刷新拳头不会立刻出拳', () => {
  for (const first of [0, 1]) {
    const game = position([0, 1], [0, 4]);
    for (const h of game.players[0].hands) h.abilityUsed = true;
    game.players[1].hands[0].abilityUsed = true;
    const one = touch(game, first);
    assert.deepEqual(used(one), [first !== 0, first !== 1]);
    assert.deepEqual(hp(one), [5, 5]);
    const back = touch(one, 1, 0);
    assert.deepEqual(hp(back), [5, first === 0 ? 4 : 5]);
    const both = touch(back, 1 - first);
    assert.deepEqual(used(both), [true, true]);
    assert.equal(events(both, 'damage').at(-1).effect, 'grenade');
    assert.deepEqual(hp(both), [5, first === 0 ? 1 : 2]);
  }
});

test('小刀允许另选目标，药酒回复不超过 6', () => {
  const knife = touch(position([7, 1], [6, 2], [4, 2]));
  assert.equal(knife.prompt.effect, 'knife');
  assert.deepEqual(options(knife, 'target').map(a => a.target), [1, 2]);
  assert.throws(() => aim(knife, 0));
  assert.throws(() => act(knife, 'skip'));
  assert.deepEqual(hp(aim(knife, 2)), [5, 5, 4]);
  const game = position([2, 1], [4, 4]);
  assert.equal(touch(game).players[0].hp, 6);
  game.players[0].hp = 6;
  assert.equal(touch(game).players[0].hp, 6);
});

test('触碰甲得到钩子可改选乙破双盾或丙扣血，结算前不影响甲', () => {
  const hook = touch(position([4, 2], [5, 1], [5, 5], [1, 2]));
  assert.equal(hook.prompt.effect, 'hook');
  assert.deepEqual(options(hook, 'target').map(a => a.target), [1, 2, 3]);
  assert.throws(() => aim(hook, 0));
  assert.throws(() => act(hook, 'skip'));
  assert.deepEqual(used(hook, 1), [false, false]);
  assert.deepEqual(used(aim(hook, 1), 1), [true, false]);
  const broken = aim(hook, 2);
  assert.deepEqual(used(broken, 1), [false, false]);
  assert.deepEqual(used(broken, 2), [true, true]);
  assert.deepEqual(digits(broken, 2), [5, 5]);
  assert.deepEqual(hp(broken), [5, 5, 5, 5]);
  assert.equal(broken.turn, 1);
  const hit = aim(hook, 3);
  assert.deepEqual(hp(hit), [5, 5, 5, 4]);
  assert.deepEqual(used(hit, 1), [false, false]);
});

test('钩子忽略淘汰者，只有一名对手时自动结算，破损盾牌不挡伤害', () => {
  const game = position([4, 2], [5, 5], [5, 1]);
  game.players[2].hp = 0;
  for (const hand of game.players[1].hands) hand.abilityUsed = true;
  assert.deepEqual(hp(touch(game)), [5, 4, 0]);
});

test('工具组合得到钩子时自由选敌', () => {
  const hook = touch(position([4, 5], [5, 1], [1, 2]), 0, 0, 1);
  assert.equal(hook.prompt.effect, 'hook');
  assert.deepEqual(used(aim(hook, 1), 1), [true, false]);
  assert.deepEqual(hp(aim(hook, 2)), [5, 5, 4]);
});

test('穷举碰数后的左右手组合，先得枪或先得弹均自动射击，选敌前已耗弹', () => {
  for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) for (const hand of [0, 1]) {
    const pair = [a, b];
    pair[hand] = (pair[hand] + 9) % 10;
    const game = position(pair, [1, 1], [2, 2]);
    assert.equal(options(game, 'shoot').length, 0);
    const pending = touch(game, hand);
    const valid = ['71', '72', '81', '17', '27', '18'].includes('' + a + b);
    assert.equal(['single', 'double'].includes(pending.prompt.effect), valid);
    if (!valid) continue;
    const gun = a >= 7 ? 0 : 1;
    assert.equal(pending.prompt.hand, gun);
    assert.deepEqual(used(pending), [gun === 1, gun === 0]);
    assert.deepEqual(digits(pending), [a, b]);
    assert.deepEqual(hp(pending), [5, 5, 5]);
    assert.deepEqual(legalActions(pending).map(x => x.type), ['target', 'target']);
    assert.throws(() => act(pending, 'skip'));
    assert.throws(() => act(pending, 'shoot', { hand: gun, target: 2 }));
    const next = aim(JSON.parse(JSON.stringify(pending)), 2);
    assert.deepEqual(hp(next), [5, 5, 5 - Math.min(a, b)]);
    assert.deepEqual(used(next), used(pending));
    assert.equal(next.prompt.phase, Math.max(a, b) === 8 ? 'response' : 'main');
  }
});

test('新枪不能发射已用弹药，已用手枪不能发射新弹药', () => {
  for (const [pair, operand] of [[[6, 1], 1], [[6, 2], 1], [[6, 1], 2], [[9, 8], 2]]) {
    const game = position(pair, [operand, 4]);
    game.players[0].hands[1].abilityUsed = true;
    const next = touch(game);
    assert.deepEqual(hp(next), [5, 5]);
    assert.deepEqual(used(next), [false, true]);
    assert.equal(next.prompt.phase, digits(next)[0] === 8 ? 'response' : 'main');
  }
});

test('7 碰得单弹立即击发，枪保留，已用子弹变为双弹时再次自动射击', () => {
  const single = touch(position([7, 9], [2, 1]), 1);
  assert.deepEqual(hp(single), [5, 4]);
  assert.deepEqual(used(single), [false, true]);
  assert.equal(single.turn, 1);
  const back = touch(single, 0, 0);
  const double = touch(back, 1, 1, 1);
  assert.deepEqual(digits(double), [7, 2]);
  assert.deepEqual(used(double), [false, true]);
  assert.deepEqual(hp(double), [4, 2]);
});

test('工具自碰 7 得到 1 时立即开火，击杀后不再询问暗枪', () => {
  const game = position([4, 7], [8, 4]);
  game.players[1].hp = 1;
  const end = touch(game, 0, 0, 1);
  assert.deepEqual(digits(end), [1, 7]);
  assert.deepEqual(used(end), [true, false]);
  assert.equal(end.winner, 0);
  assert.equal(end.prompt, null);
  assert.deepEqual(end.log.map(e => e.type), ['turn', 'add', 'damage', 'eliminated', 'win']);
});

test('双弹逐发结算，无盾扣两点，单盾破盾扣一点，双盾各挡一发', () => {
  for (const [defense, remaining, shields] of [
    [[4, 4], 3, []], [[5, 4], 4, [0]], [[4, 5], 4, [1]], [[5, 5], 5, [0, 1]],
  ]) {
    const next = touch(position([7, 12 - defense[0]], defense), 1);
    const hits = next.log.filter(e => e.effect === 'double');
    assert.deepEqual(hits.map(e => e.shot), [1, 2]);
    assert.deepEqual(hits.flatMap(e => e.shields ?? []), shields);
    assert.deepEqual(hits.map(e => e.type), [0, 1].map(i => i < shields.length ? 'block' : 'damage'));
    assert.deepEqual(hp(next), [5, remaining]);
    assert.deepEqual(used(next, 1), [shields.includes(0), shields.includes(1)]);
    assert.deepEqual(used(next), [false, true]);
    assert.equal(next.turnNumber, 2);
  }
});

test('首发淘汰即停止，不转移剩余子弹或重复结算胜负', () => {
  for (const pairs of [[[6, 2], [1, 1]], [[6, 2], [1, 1], [4, 4]]]) {
    const game = position(...pairs);
    game.players[1].hp = 1;
    const pending = touch(game);
    const end = pairs.length === 2 ? pending : aim(pending, 1);
    assert.equal(events(end, 'damage').length, 1);
    assert.equal(events(end, 'eliminated').length, 1);
    assert.equal(end.winner, pairs.length === 2 ? 0 : null);
    assert.deepEqual(used(end), [false, true]);
    if (pairs.length === 3) {
      assert.equal(end.turn, 2);
      assert.equal(end.players[2].hp, 5);
    }
  }
});

test('小刀和暗枪可被盾挡，普通射击后可立即暗枪，暗枪后手枪报废', () => {
  const knife = touch(position([2, 4], [1, 5]));
  assert.deepEqual(used(knife, 1), [false, true]);
  const shot = touch(position([3, 1], [5, 5]));
  assert.deepEqual(events(shot, 'block').map(e => e.effect), ['single']);
  assert.equal(shot.prompt.phase, 'response');
  assert.deepEqual(used(shot), [false, true]);
  const after = ambush(shot, 0, 1);
  assert.deepEqual(used(after), [true, true]);
  assert.deepEqual(used(after, 1), [true, true]);
  assert.deepEqual(hp(after), [5, 5]);
});

test('8 不能发射双弹，暗枪不耗弹，之后碰得 1 也不能射击', () => {
  const response = touch(position([6, 2], [2, 9]));
  assert.equal(response.prompt.phase, 'response');
  const fired = ambush(response, 0, 1);
  assert.deepEqual(used(fired), [true, false]);
  assert.deepEqual(hp(fired), [5, 4]);
  const back = touch(fired, 0, 0, 1);
  const next = touch(back, 1, 1, 1);
  assert.deepEqual(digits(next), [8, 1]);
  assert.deepEqual(used(next), [true, false]);
  assert.deepEqual(hp(next), [5, 4]);
  assert.equal(next.prompt.phase, 'main');
});

test('双手枪每阶段选一把，跳过可保留，顺时针从行动者开始并绕回', () => {
  const game = position([8, 2], [8, 2], [8, 8]);
  game.turn = game.prompt.actor = 2;
  const response = touch(game, 0, 0, 1);
  // 先将新得的 0 留到下轮，另一只 8 仍可响应。
  assert.equal(response.prompt.actor, 2);
  const first = act(response, 'skip');
  assert.equal(first.prompt.actor, 0);
  assert.equal(act(first, 'skip').prompt.actor, 1);
  const two = touch(position([8, 8], [0, 2]));
  assert.equal(options(two, 'ambush').length, 2);
  const after = ambush(two, 1, 1);
  assert.deepEqual(used(after), [false, true]);
  assert.equal(after.turn, 1);
  const again = touch(after, 1, 0);
  assert.equal(again.prompt.actor, 0);
  assert.deepEqual(options(again, 'ambush').map(a => a.hand), [0]);
  assert.deepEqual(used(act(again, 'skip')), [false, true]);
});

test('暗枪淘汰行动者及后续响应者后，按原座次继续', () => {
  const game = position([2, 1], [8, 2], [8, 1], [8, 1]);
  game.players[0].hp = game.players[3].hp = 1;
  const one = ambush(touch(game, 0, 1, 1), 0, 0);
  assert.equal(one.prompt.actor, 2);
  assert.equal(one.turn, 0);
  assert.deepEqual(options(one, 'ambush').map(a => a.target), [1, 3]);
  const two = ambush(one, 0, 3);
  assert.deepEqual(hp(two), [0, 5, 5, 0]);
  assert.equal(two.turn, 1);
  assert.equal(two.prompt.phase, 'main');
  assert.ok(legalActions(two).every(a => a.target === 2));
  assert.throws(() => touch(two, 0, 3));
});

test('手榴弹强制选敌，双向组合穿盾，击杀前同时消耗 0 和 1', () => {
  const first = touch(position([9, 1], [1, 4], [5, 5]));
  assert.equal(first.prompt.effect, 'grenade');
  assert.throws(() => act(first, 'skip'));
  const result = aim(first, 2);
  assert.deepEqual(hp(result), [5, 5, 2]);
  assert.deepEqual(used(result, 2), [false, false]);
  assert.deepEqual(digits(result), [0, 1]);
  assert.deepEqual(used(result), [true, true]);
  const game = position([1, 9], [1, 8]);
  game.players[1].hp = 2;
  const end = touch(game, 1);
  assert.deepEqual(hp(end), [5, 0]);
  assert.deepEqual(used(end), [true, true]);
  assert.deepEqual(end.log.map(e => e.type), ['turn', 'add', 'damage', 'eliminated', 'win']);
  assert.equal(end.winner, 0);
  assert.equal(end.prompt, null);
  assert.deepEqual(legalActions(end), []);
  assert.throws(() => applyAction(end, legalActions(game)[0]));
  assert.deepEqual(restartGame(end), createGame());
});

test('爆炸后不出拳，只更新 1 不能再炸，继续更新 0 才能再炸', () => {
  let game = touch(position([5, 1], [5, 5]));
  assert.deepEqual(hp(game), [5, 2]);
  // 对手反复触碰已失效的 0，原样保留两面盾。
  game = touch(game, 0, 0);
  assert.deepEqual(used(game, 1), [false, false]);
  game = touch(game, 1); // 1 → 6
  game = touch(game, 0, 0);
  game = touch(game, 1); // 6 → 1
  assert.deepEqual(used(game), [true, false]);
  assert.deepEqual(hp(game), [6, 2]);
  game = touch(game, 0, 0);
  game = touch(game); // 0 → 5
  game = touch(game, 0, 0); // 对手左手 5 → 0
  game = touch(game, 0, 1, 1); // 5 → 0
  assert.equal(game.winner, 0);
  assert.deepEqual(used(game), [true, true]);
  assert.deepEqual(events(game, 'damage').map(e => e.effect), ['grenade', 'grenade']);
});

test('新 0 配旧子弹不能引爆，新 0 开始回合时可出拳', () => {
  const game = position([9, 1], [1, 2]);
  game.players[0].hands[1].abilityUsed = true;
  const after = touch(game);
  assert.deepEqual(used(after), [false, true]);
  assert.deepEqual(hp(after), [5, 5]);
  const back = touch(after, 0, 0);
  assert.deepEqual(hp(back), [5, 4]);
  assert.deepEqual(used(back), [false, true]);
  assert.equal(back.prompt.phase, 'main');
});

test('双拳分两次选敌，可打同一人或不同人，旧指令不能重放', () => {
  const first = touch(position([2, 2], [0, 0], [4, 4]));
  assert.deepEqual(first.prompt, { phase: 'target', actor: 1, effect: 'fist', hand: 0 });
  const second = aim(first, 2);
  assert.equal(second.prompt.hand, 1);
  assert.throws(() => applyAction(second, legalActions(first)[0]));
  assert.deepEqual(hp(aim(second, 0)), [4, 5, 4]);
  assert.deepEqual(hp(aim(second, 2)), [5, 5, 3]);
  assert.deepEqual(aim(second, 0).prompt, { phase: 'main', actor: 1 });
});

test('双拳各破一面盾并逐次反伤，已失效的拳头跳过', () => {
  const game = position([5, 5], [0, 0]);
  const both = touch(game);
  assert.deepEqual(used(both), [true, true]);
  assert.deepEqual(hp(both), [5, 3]);
  assert.equal(events(both, 'block').length, 2);
  assert.deepEqual(events(both, 'damage').map(e => [e.effect, e.hand, e.targetHand]),
    [['reflect', 0, 0], ['reflect', 1, 1]]);
  game.players[1].hands[0].abilityUsed = true;
  assert.deepEqual(used(touch(game)), [true, false]);
  assert.deepEqual(hp(touch(game)), [5, 4]);
});

test('拳头破盾反伤穿过自己的盾，打已破盾牌没有反伤', () => {
  const game = position([2, 5], [0, 5]);
  const next = touch(game);
  assert.deepEqual(hp(next), [5, 4]);
  assert.deepEqual(used(next, 1), [false, false]);
  assert.deepEqual(used(next), [false, true]);
  game.players[0].hands[1].abilityUsed = true;
  assert.deepEqual(hp(touch(game)), [4, 5]);
});

test('首拳反伤致死，双人局直接结算持盾者获胜，不再出第二拳', () => {
  const game = position([5, 5], [0, 0]);
  game.players[1].hp = 1;
  const end = touch(game);
  assert.deepEqual(used(end), [true, false]);
  assert.equal(end.winner, 0);
  assert.equal(end.prompt, null);
  assert.deepEqual(end.log.slice(-4).map(e => e.type), ['block', 'damage', 'eliminated', 'win']);
  assert.equal(events(end, 'eliminated')[0].target, 1);
});

test('多人局首拳反伤淘汰后跳过余拳和主行动，继续暗枪和顺时针交接', () => {
  const game = position([5, 5], [0, 0], [8, 4]);
  game.players[1].hp = 1;
  const first = act(touch(game), 'skip');
  const after = aim(first, 0);
  assert.deepEqual(hp(after), [5, 0, 5]);
  assert.deepEqual(after.prompt, { phase: 'response', actor: 2 });
  assert.deepEqual(options(after, 'ambush').map(a => a.target), [0]);
  const next = act(after, 'skip');
  assert.deepEqual(next.prompt, { phase: 'main', actor: 2 });
  assert.equal(next.turnNumber, 3);
});

test('首拳淘汰后第二拳自动锁定唯一对手，已决胜则立即停止', () => {
  const game = position([2, 2], [0, 0], [2, 2]);
  game.players[2].hp = 1;
  const next = aim(touch(game), 2);
  assert.deepEqual(hp(next), [4, 5, 0]);
  assert.equal(next.winner, null);
  assert.deepEqual(next.prompt, { phase: 'main', actor: 1 });
  const duel = position([2, 2], [0, 0]);
  duel.players[0].hp = 1;
  const end = touch(duel);
  assert.equal(end.winner, 1);
  assert.equal(events(end, 'damage').length, 1);
  assert.equal(end.prompt, null);
});

test('暗枪被挡也失效，旧 8 离开再回来恢复普通射击及暗枪', () => {
  const game = position([8, 4], [1, 5]);
  const after = ambush(touch(game, 1), 0, 1); // 4 → 5，暗枪被对方盾牌挡住
  assert.deepEqual(used(after), [true, false]);
  assert.deepEqual(used(after, 1), [false, true]);
  const other = touch(after, 0, 0, 1); // 1 → 6
  const ammo = touch(other, 1); // 5 → 1，手枪已失效
  assert.deepEqual(used(ammo), [true, false]);
  const back = touch(ammo, 0, 0, 1); // 6 → 7
  const knife = touch(back, 0, 1, 1);
  assert.deepEqual(digits(knife), [3, 1]);
  const next = touch(knife, 0, 0); // 7 → 0
  const restored = touch(next, 0, 1, 1); // 3 → 8
  assert.deepEqual(used(restored), [false, true]);
  assert.deepEqual(events(restored, 'damage').map(e => e.effect), ['knife', 'single']);
  assert.equal(restored.prompt.phase, 'response');
  assert.equal(options(restored, 'ambush').length, 1);
});

test('暗枪决胜时不再询问其他响应者，回合不递增', () => {
  const game = position([8, 2], [8, 2]);
  game.players[1].hp = 1;
  const end = ambush(touch(game, 1, 1, 1), 0, 1);
  assert.equal(end.winner, 0);
  assert.equal(end.turnNumber, 1);
  assert.deepEqual(legalActions(end), []);
  assert.deepEqual(used(end, 1), [false, false]);
});

test('禁止越权、越阶段、伪造伤害和重复行动，拒绝操作不改变原状态', () => {
  const game = createGame();
  const action = legalActions(game)[0];
  for (const invalid of [null, {}, { ...action, actor: 1 }, { ...action, target: 5 },
    { ...action, damage: 99 }, { ...action, hand: -1 }, { ...action, type: 'skip' }]) {
    assert.throws(() => applyAction(game, invalid), RangeError);
  }
  const next = applyAction(game, action);
  assert.throws(() => applyAction(next, action), RangeError);
  assert.deepEqual(game, createGame());
});

test('旧弹药和盾牌离开原数字后再获得时恢复能力', () => {
  for (const digit of [1, 2, 5]) {
    const game = position([digit, 3], [5, 2]);
    game.players[0].hands[0].abilityUsed = true;
    let next = touch(game);
    assert.equal(digits(next)[0], (digit + 5) % 10);
    next = touch(next, 1, 0, 1);
    next = touch(next);
    assert.deepEqual(digits(next), [digit, 3]);
    assert.deepEqual(used(next), [false, false]);
  }
});

test('中途保存为 JSON 后仍可从暗枪响应继续，结果和日志相同', () => {
  const game = touch(position([4, 2], [4, 2], [8, 2]));
  const first = act(game, 'skip');
  const restored = JSON.parse(JSON.stringify(first));
  assert.deepEqual(restored.prompt, { phase: 'response', actor: 2 });
  assert.deepEqual(ambush(restored, 0, 0), ambush(first, 0, 0));
});
