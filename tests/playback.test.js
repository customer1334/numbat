import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, legalActions, applyAction, traceAction } from '../shared/engine.js';
import { createClock, caption, scenesFor, thinkTime } from '../client/playback.js';

function duel(left, right) {
  const g = createGame();
  [left, right].forEach((values, seat) => values.forEach((value, i) => {
    g.players[seat].hands[i].value = value;
  }));
  return g;
}

function run(g, type = 'touch') {
  const original = structuredClone(g);
  const action = legalActions(g).find(a => a.type === type && a.target !== a.actor);
  const { next, frames } = traceAction(g, action);
  assert.deepEqual(g, original);
  assert.deepEqual(next, applyAction(g, action));
  assert.deepEqual(frames.map(f => f.event), next.log.slice(g.log.length));
  assert.deepEqual(frames.at(-1).players, next.players);
  return scenesFor(frames);
}

test('获得小刀再命中，出手前不扣血，结果停留后才可交接', () => {
  const scenes = run(duel([1, 1], [2, 2]));
  assert.deepEqual(scenes.map(s => s.kind), ['add', 'knife']);
  assert.equal(scenes[0].players[0].hands[0].value, 3);
  assert.equal(scenes[0].players[1].hp, 5);
  assert.equal(scenes[1].players[1].hp, 4);
  assert.doesNotMatch(caption(scenes[1], false), /扣除/);
  assert.match(caption(scenes[1], true), /扣除 1/);
  assert.ok(scenes[1].duration - scenes[1].impact >= 900);
});

test('第一拳破盾后单独播放反伤，第二拳才扣对方生命', () => {
  const scenes = run(duel([5, 2], [0, 0]));
  assert.deepEqual(scenes.map(s => s.kind), ['add', 'fist', 'reflect', 'fist']);
  assert.deepEqual(scenes.map(s => s.event.turn), [1, 2, 2, 2]);
  assert.deepEqual(scenes.map(s => s.players[0].hands[0].abilityUsed), [false, true, true, true]);
  assert.deepEqual(scenes.map(s => s.players[0].hp), [5, 5, 5, 4]);
  assert.deepEqual(scenes.map(s => s.players[1].hp), [5, 5, 4, 4]);
  assert.match(caption(scenes[1], true), /挡住/);
  assert.match(caption(scenes[2], true), /玩家 1 → 玩家 2.*盾牌反伤.*扣除 1/);
  assert.match(caption(scenes[3], false), /右拳/);
});

test('碰 0 先显示刷新，再依次展示药酒或自动双弹', () => {
  const heal = duel([6, 4], [0, 4]);
  heal.players[1].hands[0].abilityUsed = true;
  const [add, healed] = run(heal);
  assert.match(caption(add, true), /药酒已刷新/);
  assert.equal(healed.kind, 'heal');
  const gun = duel([2, 7], [0, 4]);
  gun.players[0].hands[0].abilityUsed = true;
  gun.players[1].hands[0].abilityUsed = true;
  const scenes = run(gun);
  assert.deepEqual(scenes.map(s => s.kind), ['add', 'double', 'double']);
  assert.match(caption(scenes[0], true), /双弹已刷新.*自动射击/);
});

test('双弹依次播放，碰数时已耗弹，首发破盾后次发才扣血', () => {
  const scenes = run(duel([2, 2], [5, 4]));
  assert.deepEqual(scenes.map(s => s.kind), ['add', 'double', 'double']);
  assert.match(caption(scenes[0], true), /自动射击/);
  assert.match(caption(scenes[1], false), /冲锋枪射击.*第 1 发/);
  assert.match(caption(scenes[1], true), /第 1 发.*挡住/);
  assert.match(caption(scenes[2], true), /第 2 发.*扣除 1/);
  assert.ok(scenes.every(s => s.players[0].hands[1].abilityUsed));
  assert.deepEqual(scenes.map(s => s.players[1].hands[0].abilityUsed), [false, true, true]);
  assert.deepEqual(scenes.map(s => s.players[1].hp), [5, 5, 4]);
});

test('手枪获得时先普通射击，再单独播放暗枪或跳过', () => {
  const gun = duel([3, 1], [5, 2]);
  const [add, shot] = run(gun);
  assert.equal(add.players[0].hands[1].abilityUsed, true);
  assert.match(caption(shot, false), /手枪射击/);
  const next = applyAction(gun, legalActions(gun)[0]);
  assert.equal(run(next, 'skip')[0].kind, 'skip');
  const [scene] = run(next, 'ambush');
  assert.equal(scene.kind, 'ambush');
  assert.equal(scene.players[0].hands[0].abilityUsed, true);
});

test('爆炸、淘汰和胜利分开播放，两只手到爆炸时才耗尽', () => {
  const g = duel([9, 1], [1, 2]);
  g.players[1].hp = 2;
  const scenes = run(g);
  assert.deepEqual(scenes.map(s => s.kind), ['add', 'grenade', 'eliminated', 'win']);
  assert.ok(scenes[0].players[0].hands.every(h => !h.abilityUsed));
  assert.ok(scenes[1].players[0].hands.every(h => h.abilityUsed));
  assert.match(caption(scenes[2], true), /玩家 2.*淘汰/);
  assert.match(caption(scenes[3], true), /玩家 1.*获胜/);
});

test('治疗和钩子结算各自独立，不提前回血或破盾', () => {
  const [add, heal] = run(duel([4, 1], [2, 2]));
  assert.equal(add.players[0].hp, 5);
  assert.equal(heal.event.hand, 0);
  assert.equal(heal.players[0].hp, 6);
  const [before, after] = run(duel([4, 2], [5, 5]));
  assert.ok(before.players[1].hands.every(h => !h.abilityUsed));
  assert.ok(after.players[1].hands.every(h => h.abilityUsed));
  assert.match(caption(after, true), /破盾 ×2/);
});

test('同一时钟按顺序完成动画和电脑等待，暂停、变速、重开不会重复执行', () => {
  let next, now = 0, speed = 1;
  const clock = createClock({
    request(fn) { next = fn; },
    cancel() { next = null; },
    speed: () => speed,
  });
  function step(count) {
    while (count--) {
      now += 50;
      if (next) next(now);
    }
  }
  const log = [];
  clock.run(1000, () => {}, () => {
    log.push('动画结束');
    clock.run(thinkTime.main, () => {}, () => log.push('电脑行动'));
  });
  step(11);
  clock.pause(true);
  step(100);
  assert.deepEqual(log, []);
  clock.pause(false);
  step(11);
  assert.deepEqual(log, ['动画结束']);
  step(17);
  speed = 2;
  step(9);
  assert.deepEqual(log, ['动画结束']);
  step(1);
  assert.deepEqual(log, ['动画结束', '电脑行动']);
  clock.run(400, () => {}, () => assert.fail('旧局任务不应在重开后执行'));
  step(2);
  clock.stop();
  step(50);
});
