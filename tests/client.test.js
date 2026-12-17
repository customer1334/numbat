import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, legalActions, applyAction } from '../shared/engine.js';
import { interaction, promptView, playerView, eventText, feedback, ruleBook } from '../client/presentation.js';

function table(...pairs) {
  const game = createGame({ seats: pairs.map(() => ({})) });
  pairs.forEach((pair, i) => pair.forEach((value, hand) => game.players[i].hands[hand].value = value));
  return game;
}
const view = (g, selection = null) => interaction(g, legalActions(g), selection);
const text = (g, ui = view(g)) => promptView(g, ui, legalActions(g));
const play = (g, type, target) => applyAction(g, legalActions(g).find(a => a.type === type && a.target === target));

test('触碰只能先选自己，工具可自碰，失效的手牌仍可用来加法', () => {
  const g = table([4, 5], [5, 1], [2, 4]);
  g.players[0].hands[1].abilityUsed = true;
  assert.equal(view(g).handFor(1, 0), undefined);
  assert.deepEqual(view(g).handFor(0, 1), { type: 'select', hand: 1 });
  const ui = view(g, { type: 'touch', hand: 0 });
  assert.equal(ui.handFor(0, 1).type, 'touch');
  assert.equal(ui.handFor(0, 0).type, 'select');
  assert.equal(ui.handFor(1, 1).type, 'touch');
  const next = applyAction(g, ui.handFor(0, 1));
  assert.match(text(next), /钩子/);
  assert.equal(view(next).targetFor(2).type, 'target');
  assert.equal(view(next).handFor(0, 0), undefined);
  assert.ok(!view(next).targetFor(0));
});

test('先选另一手再点自己的 4 会自碰，保留 4 并触发钩子选敌', () => {
  const g = table([4, 5], [2, 1], [5, 5]);
  const ui = view(g, { type: 'touch', hand: 1 });
  assert.match(text(g), /可自碰/);
  assert.match(text(g, ui), /可碰自己的 4/);
  assert.equal(ui.handFor(0, 1).type, 'select');
  assert.equal(ui.handFor(1, 1).type, 'touch');
  assert.equal(ui.handFor(0, 0).type, 'touch');
  const next = applyAction(g, ui.handFor(0, 0));
  assert.deepEqual(next.players[0].hands.map(h => h.value), [4, 9]);
  assert.match(text(next), /钩子/);
  assert.ok(!view(next).targetFor(0));
  assert.equal(view(next).targetFor(2).type, 'target');
});

test('触碰对手获得钩子时，牌桌高亮所有合法目标，选敌后记录实际受击者', () => {
  const pending = play(table([4, 1], [5, 2], [1, 2]), 'touch', 1);
  const ui = view(pending);
  assert.match(text(pending), /钩子 · 选择对手/);
  assert.ok(!ui.targetFor(0));
  assert.equal(ui.targetFor(1).target, 1);
  const next = applyAction(pending, ui.targetFor(2));
  const damage = next.log.find(e => e.type === 'damage');
  assert.match(eventText(next, damage), /钩子击中 玩家 3/);
  assert.equal(next.players[1].hands[0].abilityUsed, false);
});

test('凑齐枪弹后立即耗弹，仅允许选存活对手，无法取消', () => {
  const start = table([9, 7], [2, 1], [3, 5], [4, 2]);
  start.players[1].hp = 0;
  const g = play(start, 'touch', 2);
  assert.match(text(g), /双弹射击 · 选择对手/);
  assert.doesNotMatch(text(g), /取消|跳过|shoot-/);
  const ui = view(g);
  assert.match(playerView(g, ui, g.players[0], 0), /已用尽.*等待选敌/s);
  assert.equal(ui.handFor(0, 0), undefined);
  assert.ok(!ui.targetFor(0) && !ui.targetFor(1));
  const next = applyAction(g, ui.targetFor(3));
  assert.equal(next.players[3].hp, 3);
  assert.doesNotMatch(text(next), /shoot-/);
  assert.match(playerView(next, view(next), next.players[0], 0), /已用尽/);
});

test('双手枪响应可选左右，目标不受当前回合座位限制', () => {
  const g = play(table([1, 1], [8, 8], [1, 1]), 'touch', 2);
  assert.equal(g.turn, 0);
  assert.equal(g.prompt.actor, 1);
  assert.match(text(g), /ambush-0/);
  assert.match(text(g), /ambush-1/);
  assert.match(text(g), /跳过/);
  const ui = view(g, { type: 'ambush', hand: 1 });
  const next = applyAction(g, ui.targetFor(0));
  assert.equal(next.players[1].hands[1].abilityUsed, true);
  assert.equal(next.players[1].hands[0].abilityUsed, false);
  assert.equal(next.prompt.phase, 'main');
});

test('电脑决策时不提供可操作手牌或射击按钮', () => {
  const g = table([6, 1], [2, 1], [3, 1]);
  g.players[0].controller = 'hard';
  assert.equal(view(g).handFor(0, 0), undefined);
  assert.doesNotMatch(text(g), /data-command/);
  const next = play(g, 'touch', 1);
  assert.equal(next.prompt.effect, 'single');
  assert.doesNotMatch(text(next), /data-command/);
});

test('玩家名字在开局、目标和获胜界面上作为纯文本处理', () => {
  const g = table([9, 1], [1, 2], [4, 5]);
  g.players[0].name = '<i>"&</i>';
  assert.doesNotMatch(text(g), /<i>/);
  const pick = play(g, 'touch', 1);
  assert.match(text(pick), /手榴弹/);
  assert.doesNotMatch(playerView(pick, view(pick), pick.players[0], 0), /<i>/);
  assert.match(playerView(pick, view(pick), pick.players[0], 0), /等待选敌/);
  const duel = table([9, 1], [1, 2]);
  duel.players[0].name = g.players[0].name;
  duel.players[1].hp = 3;
  const end = play(duel, 'touch', 1);
  assert.match(text(end), /&lt;i&gt;.*获胜/);
  assert.match(text(end), /再来一局/);
  assert.equal(view(end).handFor(0, 0), undefined);
});

test('战斗记录和即时反馈覆盖伤害、治疗、破盾及淘汰', () => {
  const g = table([9, 1], [1, 2]);
  g.players[1].hp = 3;
  const end = play(g, 'touch', 1);
  const log = end.log.map(e => eventText(end, e));
  assert.match(log.join(' '), /9 \+ 1 → 0.*手榴弹.*淘汰.*获胜/);
  assert.match(feedback(end.log, 1), /手榴弹 −3/);
  assert.match(feedback(play(table([4, 2], [5, 5]), 'touch', 1).log, 1), /破盾 ×2/);
  const shots = play(table([2, 2], [5, 2]), 'touch', 1);
  assert.match(feedback(shots.log, 1), /挡住双弹射击.*双弹射击 −1/);
  assert.match(shots.log.map(e => eventText(shots, e)).join(' '), /自动射击.*挡住.*第 1 发.*第 2 发击中/);
  assert.match(feedback(play(table([4, 2], [2, 2]), 'touch', 1).log, 0), /药酒 \+1/);
  assert.equal(ruleBook().match(/class="guide /g).length, 11);
});
