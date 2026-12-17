import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, legalActions, applyAction } from '../shared/engine.js';
import { chooseAction } from '../shared/ai.js';

function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test('真人操作不由电脑替代，简单电脑按随机值取合法操作', () => {
  const g = createGame();
  assert.throws(() => chooseAction(g), RangeError);
  g.players[0].controller = 'easy';
  assert.deepEqual(chooseAction(g, () => 0), legalActions(g)[0]);
  assert.deepEqual(chooseAction(g, () => 0.999), legalActions(g).at(-1));
});

test('普通、困难电脑能选择手榴弹并锁定可击杀目标，预测不污染战局', () => {
  for (const controller of ['normal', 'hard']) {
    const g = createGame({ seats: [{ controller }, {}, {}] });
    g.players[0].hands[0].value = 9;
    g.players[2].hp = 3;
    const snapshot = structuredClone(g);
    const pending = applyAction(g, chooseAction(g, () => 0));
    assert.deepEqual(g, snapshot);
    assert.equal(pending.prompt.effect, 'grenade');
    const result = applyAction(pending, chooseAction(pending, () => 0));
    assert.equal(result.players[2].hp, 0);
    assert.equal(result.winner, null);
  }
});

test('困难电脑在 1 点生命时避开送给对手小刀的走法', () => {
  const g = createGame({ seats: [{ controller: 'hard' }, {}] });
  g.players[0].hp = 1;
  g.players[1].hands[1].value = 3;
  g.players[1].hands[0].abilityUsed = true; // 排除 3 + 4 得 7 后自动射击的反击。
  // 碰 1 会给对方留下 1 + 2 的绝杀机会，碰 3 得到 4 可避开。
  const move = chooseAction(g, () => 0);
  assert.equal(move.targetHand, 1);
  const next = applyAction(g, move);
  assert.ok(legalActions(next).every(a => applyAction(next, a).winner !== 1));
});

test('普通和困难电脑会凑齐双弹，再选择能破盾击杀的对手', () => {
  for (const controller of ['normal', 'hard']) {
    const g = createGame({ seats: [{ controller }, {}, {}] });
    g.players[0].hands[0].value = 7;
    g.players[0].hands[1].value = 9;
    g.players[1].hands[0].value = 3;
    g.players[2].hands[0].value = 5;
    g.players[2].hp = 1;
    const pending = applyAction(g, chooseAction(g, () => 0));
    assert.equal(pending.prompt.effect, 'double');
    const result = applyAction(pending, chooseAction(pending, () => 0));
    assert.equal(result.players[2].hp, 0);
    assert.equal(result.players[2].hands[0].abilityUsed, true);
  }
});

test('普通和困难电脑只剩 1 点生命时会避开破盾反伤', () => {
  for (const controller of ['normal', 'hard']) {
    const g = createGame({ seats: [{}, { controller }, {}] });
    g.players[0].hands[0].value = 5;
    g.players[1].hands[0].value = 0;
    g.players[1].hp = 1;
    const pending = applyAction(g, legalActions(g)[0]);
    assert.equal(pending.prompt.effect, 'fist');
    assert.equal(chooseAction(pending, () => 0).target, 2);
  }
});

for (const controller of ['easy', 'normal', 'hard', 'mixed']) {
  test(`${controller} 电脑对局覆盖 2～4 人，验证每次操作与最终胜者`, () => {
    const phases = new Set();
    for (const count of [2, 3, 4]) {
      const seats = Array.from({ length: count }, (_, i) => ({
        controller: controller === 'mixed' ? ['normal', 'hard', 'easy', 'normal'][i] : controller,
      }));
      for (let seed = 1; seed <= 12; seed++) {
        const random = seeded(seed);
        let game = createGame({ seats, first: 'random' }, random);
        while (game.prompt) {
          // 仅为测试设置上限，游戏没有回合限制。
          assert.ok(game.step < 350, `未结束，人数 ${count}，种子 ${seed}`);
          const { actor, phase } = game.prompt;
          phases.add(phase);
          assert.ok(game.players[actor].hp > 0);
          const options = legalActions(game);
          assert.ok(options.every(a => a.actor === actor &&
            (a.target === undefined || game.players[a.target].hp > 0)));
          const action = chooseAction(game, random);
          assert.ok(options.some(a => JSON.stringify(a) === JSON.stringify(action)));
          const next = applyAction(game, action);
          assert.equal(next.step, game.step + 1);
          for (const [seat, player] of next.players.entries()) {
            assert.ok(player.hp >= 0 && player.hp <= 6);
            if (!game.players[seat].hp) assert.deepEqual(player, game.players[seat]);
            for (const h of player.hands) {
              assert.ok(Number.isInteger(h.value) && h.value >= 0 && h.value <= 9);
              if (h.abilityUsed) assert.ok([0, 1, 2, 5, 8].includes(h.value));
            }
          }
          game = next;
        }
        assert.equal(game.players.filter(p => p.hp).length, 1);
        assert.equal(game.players.findIndex(p => p.hp), game.winner);
        assert.equal(game.log.at(-1).type, 'win');
        assert.throws(() => chooseAction(game), RangeError);
      }
    }
    assert.deepEqual(phases, new Set(['main', 'target', 'response']));
  });
}
