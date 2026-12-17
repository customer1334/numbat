import { cards, effects, escape, feedback } from './presentation.js';
import { icon } from './art.js';

// 每个事件分为出手、移动、结果停留。单位为标准速度下的毫秒。
export const thinkTime = { main: 1800, target: 1250, response: 1450 };
const durations = {
  add: [320, 490, 820], heal: [160, 350, 900], skip: [0, 0, 850],
  single: [450, 410, 1050], double: [300, 350, 850], ambush: [560, 410, 1050],
  knife: [370, 480, 980], fist: [360, 410, 960], hook: [390, 550, 1050],
  reflect: [180, 360, 950],
  grenade: [460, 780, 1300], eliminated: [0, 0, 1100], win: [0, 0, 1150],
};

// turn 只标记回合边界。开局拳头等自动效果仍单独播放。
export function scenesFor(frames) {
  return frames.filter(({ event }) => event.type !== 'turn').map(frame => {
    const { event } = frame;
    const kind = event.effect || event.type;
    const [windup, travel, hold] = durations[kind];
    return { ...frame, kind, windup, travel, impact: windup + travel, duration: windup + travel + hold };
  });
}

export function caption(scene, landed) {
  const { event: e, players, kind } = scene;
  const from = escape(players[e.actor].name);
  const to = e.target === undefined ? '' : escape(players[e.target].name);
  const gun = ['single', 'double', 'ambush'].includes(kind);
  const hand = players[e.actor].hands[e.hand];
  let title = effects[kind];
  let subject = from;
  let detail = '';
  if (kind === 'add') {
    title = `${e.before} + ${e.operand} → ${landed ? e.value : '?'}`;
    subject = e.target === e.actor ? from + ' · 自碰' : from + ' 触碰 ' + to;
    detail = landed ? (e.refreshed ? cards[e.value][0] + '已刷新' : '获得' + cards[e.value][0]) :
      (e.hand ? '右手' : '左手') + '相加，取个位';
    if (landed && e.autoShot) detail += ' · 自动射击';
  } else if (kind === 'skip') {
    title = '保留暗枪';
  } else if (kind === 'heal') {
    title = icon(6) + '药酒';
    detail = landed ? feedback([e], e.actor) : '回复生命';
  } else if (kind === 'win') {
    title = icon('trophy') + '获胜';
  } else if (kind === 'eliminated') {
    subject = to;
    title = '已淘汰';
  } else {
    subject = from + ' → ' + to;
    const weapon = gun ? hand.value : { knife: 3, fist: 0, reflect: 5, hook: 9, grenade: 'grenade' }[kind];
    title = icon(weapon) + (gun && kind !== 'ambush' ? cards[weapon][0] + '射击' : title);
    if (e.shot) title += ` · 第 ${e.shot} 发`;
    if (landed) {
      detail = e.type === 'damage' ? `命中 · 扣除 ${e.amount} 点生命` : feedback([e], e.target);
    } else {
      detail = { double: '双弹连射', single: '一发子弹', ambush: '不耗弹，手枪失效',
        grenade: '无视盾牌', fist: e.hand ? '右拳' : '左拳', reflect: '拳头击破盾牌，反伤出拳者',
        knife: '挥刀', hook: '抛钩' }[kind];
    }
  }
  return `<em>第 ${e.turn} 回合　/　${subject}</em><h2>${title}</h2>${detail ? '<p>' + detail + '</p>' : ''}`;
}

// 同一时钟驱动动画和电脑等待。暂停期间不累积时间，重开后取消未播完的任务。
export function createClock({ request, cancel, speed }) {
  let job = null;
  let paused = false;
  let id;
  let last;
  function tick(now) {
    if (!job || paused) return;
    const elapsed = last === undefined ? 0 : Math.min(now - last, 80);
    last = now;
    job.time = Math.min(job.duration, job.time + elapsed * speed());
    job.paint(job.time);
    if (job.time < job.duration) id = request(tick);
    else {
      const done = job.done;
      job = null;
      done();
    }
  }
  function stop() {
    cancel(id);
    job = null;
    last = undefined;
  }
  return {
    stop,
    pause(value) {
      if (paused === value) return;
      paused = value;
      last = undefined;
      if (value) cancel(id);
      else if (job) id = request(tick);
    },
    run(duration, paint, done) {
      stop();
      job = { duration, paint, done, time: 0 };
      if (!paused) id = request(tick);
    },
  };
}
