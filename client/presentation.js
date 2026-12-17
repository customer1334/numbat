import { icon, avatar } from './art.js';
import { RULES } from '../shared/config.js';

export const controls = { human: '真人', easy: '简单电脑', normal: '普通电脑', hard: '困难电脑' };
export const cards = [
  ['拳头', '每回合开始时攻击一次，每拳造成 1 点伤害。双拳可分开选敌。', '回合开始'],
  ['子弹', '配合冲锋枪或手枪发射，造成 1 点伤害，也可与拳头组成手榴弹。', '弹药可用'],
  ['双弹', '只能用冲锋枪发射，一次造成 2 点伤害。', '弹药可用'],
  ['小刀', '获得时任选一名对手，造成 1 点伤害。', '已结算'],
  ['工具', '可以主动触碰自己的另一只手，也可以触碰对手。', '可自碰'],
  ['盾牌', '自动抵挡一次普通伤害，随后失效。', '护盾可用'],
  ['药酒', '获得时回复 1 点生命，最多 6 点。', '已结算'],
  ['冲锋枪', '发射另一手的子弹或双弹，武器可反复使用。', '可用 1 / 2'],
  ['手枪', '可以发射 1。每回合结束时可打一次暗枪，造成 1 点伤害，不耗弹。暗枪后整把枪失效。', '暗枪可用'],
  ['钩子', '获得时任选一名存活对手，摧毁其全部可用盾牌。若该对手没有可用盾牌，则造成 1 点伤害。', '已结算'],
];
export const effects = { knife: '小刀', fist: '拳头', hook: '钩子', grenade: '手榴弹',
  ambush: '暗枪', single: '单弹射击', double: '双弹射击' };
const effectIcons = { knife: 3, fist: 0, hook: 9, grenade: 'grenade' };
const spent = { 0: '已消耗', 1: '已用尽', 2: '已用尽', 5: '已破盾', 8: '已失效' };
export const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');

export function ruleBook() {
  return `<p>每人以 5 点生命和两个 1 开局。每回合先结算拳头，再选择触碰或射击，最后按顺时针响应暗枪。最后一名存活玩家获胜。</p>
    <p><b>触碰</b>　选自己的一张牌，再选对手的一张牌。两数相加取个位，只改自己的牌。例如 7 碰 6 得到 3，可用小刀攻击任意对手。</p>
    <p><b>射击</b>　枪和弹药必须同时可用。普通射击只消耗弹药。暗枪从当前回合玩家开始询问，每人每轮响应最多开一枪，也可跳过。</p>
    <p><b>能力恢复</b>　已用的数字仍可相加。必须先变成其他数字，再变回来才会恢复。加零不刷新效果。</p>
    <div class="guide grenade">${icon('grenade')}<div><b>0 + 1　手榴弹</b><p>两手同时持有可用的 0 和 1 时必须引爆，对一名对手造成 3 点穿盾伤害。两者同时耗尽，旧 0 不再出拳。</p></div></div>
    ${cards.map(([name, tip], n) => `<div class="guide n${n}">${icon(n)}<div><b>${n}　${name}</b><p>${tip}</p></div></div>`).join('')}`;
}

export function eventText(game, e) {
  const who = game.players[e.actor]?.name;
  const victim = game.players[e.target]?.name;
  const effect = effects[e.effect];
  switch (e.type) {
    case 'turn': return `${who} 的回合`;
    case 'skip': return `${who} 保留暗枪`;
    case 'add': return `${who} ${e.target === e.actor ? '自碰' : '触碰 ' + victim}　${e.before} + ${e.operand} → ${e.value} ${cards[e.value][0]}`;
    case 'damage': return `${who} 用${effect}击中 ${victim}，扣除 ${e.amount} 点生命`;
    case 'heal': return e.amount ? `${who} 用药酒回复 ${e.amount} 点生命` : `${who} 的生命已满`;
    case 'block': return `${victim} 用盾牌挡住了 ${who} 的${effect}`;
    case 'destroy': return `${who} 用钩子摧毁 ${victim} 的 ${e.shields.length} 面盾牌`;
    case 'eliminated': return `${victim} 已淘汰`;
    case 'win': return `${who} 获胜`;
  }
}

export function feedback(events, seat) {
  const phrases = [];
  for (const e of events) {
    if (seat === e.actor && e.type === 'add') phrases.push(`${e.before} + ${e.operand} → ${e.value}`);
    if (seat === e.actor && e.type === 'heal') phrases.push(e.amount ? `药酒 +${e.amount}` : '生命已满');
    if (seat === e.target && e.type === 'damage') phrases.push(`${effects[e.effect]} −${e.amount}`);
    if (seat === e.target && e.type === 'block') phrases.push(`挡住${effects[e.effect]}`);
    if (seat === e.target && e.type === 'destroy') phrases.push(`破盾 ×${e.shields.length}`);
  }
  return phrases.join(' · ');
}

// 由引擎列出的操作决定交互。UI 只保留尚未提交的选牌或瞄准状态。
export function interaction(game, actions, selection) {
  const prompt = game.prompt;
  const human = prompt && game.players[prompt.actor].controller === 'human';
  const phase = prompt?.phase;
  const actor = prompt?.actor;
  const targetMode = phase === 'target' || ['shoot', 'ambush'].includes(selection?.type);
  const touches = actions.filter(a => a.type === 'touch');
  const options = human ? actions.filter(a => phase === 'target' ||
    (a.type === selection?.type && a.hand === selection?.hand)) : [];
  return {
    human, phase, actor, selection,
    targetFor(seat) {
      return targetMode && options.find(a => a.target === seat);
    },
    handFor(seat, hand) {
      if (!human || phase !== 'main' || targetMode) return;
      const match = options.find(a => a.target === seat && a.targetHand === hand);
      if (match) return match;
      if (seat === actor && touches.some(a => a.hand === hand)) {
        return { type: 'select', hand };
      }
    },
  };
}

function handCard(game, ui, seat, h, i) {
  const n = h.value;
  const [label, tip, status] = cards[n];
  const used = h.abilityUsed;
  const selected = seat === ui.actor && ui.selection?.hand === i;
  const intent = ui.handFor(seat, i);
  const target = intent?.type === 'touch';
  const aiming = ui.targetFor(seat);
  const pending = seat === ui.actor && ui.phase === 'target' &&
    (game.prompt.effect === 'grenade' || game.prompt.hand === i);
  const state = used ? spent[n] : pending ? '等待选敌' :
    ui.phase === 'playback' && ui.pendingHand === i && seat === ui.actor ? '发动中' : status;
  const action = target ? '触碰' : selected ? '已选' : state;
  const tag = aiming ? 'div' : 'button';
  const help = `${game.players[seat].name} ${i ? '右手' : '左手'} ${n} ${label}，${state}。${tip}`;
  return `<${tag} class="card n${n} ${selected ? 'chosen' : ''} ${target ? 'touchable' : ''} ${used ? 'spent' : ''}"
    data-hand="${i}" ${!aiming && !intent ? 'disabled' : ''} title="${escape(help)}" aria-label="${escape(help)}">
    <span class="digit">${n}</span>
    <span class="card-text">${icon(n)}<b>${label}</b></span>
    <small>${action}</small>
  </${tag}>`;
}

export function playerView(game, ui, p, i) {
  const active = ui.actor === i;
  const aim = ui.targetFor(i);
  const state = !p.hp ? '已淘汰' : game.winner === i ? '胜者' : aim ? '攻击目标' :
    active ? (ui.phase === 'response' ? '响应中' : '行动中') : '';
  const bars = Array.from({ length: p.maxHp }, (_, k) => `<i class="${k < p.hp ? 'filled' : ''}"></i>`).join('');
  return `<section class="seat team${i} ${active ? 'active' : ''} ${!p.hp ? 'out' : ''} ${aim ? 'aim' : ''}" data-seat="${i}">
    <div class="identity">${avatar(i)}
      <div class="details"><div class="name"><b>${escape(p.name)}</b><span>${state || controls[p.controller]}</span><small>${p.hp}/${p.maxHp}</small></div>
      <div class="health">${bars}</div></div>
    </div>
    <div class="pair">${p.hands.map((h, index) => handCard(game, ui, i, h, index)).join('')}</div>
    ${aim ? `<button class="aim-button" data-aim="${i}" aria-label="攻击 ${escape(p.name)}">${icon('cross')}</button>` : ''}
  </section>`;
}

export function promptView(game, ui, actions) {
  const { actor, human, phase, selection } = ui;
  const button = (id, text, primary = false) =>
    `<button data-command="${id}" class="${primary ? 'primary' : ''}">${text}</button>`;
  const turn = `第 ${game.turnNumber} 回合`;
  if (!game.prompt) {
    return `<em>${icon('trophy')} 对战结束</em><h2>${escape(game.players[game.winner].name)} 获胜</h2>
      <div class="buttons">${button('rematch', '再来一局', true)}${button('setup', '换人')}</div>`;
  }
  const player = escape(game.players[actor].name);
  let title = '选择自己的数字';
  let hint = '再触碰对手的数字，加和取个位';
  let controls = '';
  if (phase === 'target') {
    const effect = game.prompt.effect;
    title = icon(effectIcons[effect]) + effects[effect] + ' · 选择对手';
    hint = effect === 'hook' ? '摧毁全部盾牌，无盾则造成 1 点伤害' :
      effect === 'grenade' ? '3 点穿盾伤害，消耗拳头和子弹' : '造成 1 点伤害';
  } else if (selection?.type === 'shoot' || selection?.type === 'ambush') {
    title = selection.type === 'shoot' ? '射击 · 选择对手' : '暗枪 · 选择对手';
    hint = '点击高亮的玩家';
  } else if (phase === 'response') {
    title = '是否发动暗枪？';
    hint = '造成 1 点伤害，此后手枪失效';
    const guns = new Set(actions.filter(a => a.type === 'ambush').map(a => a.hand));
    for (const hand of guns) {
      controls += button('ambush-' + hand, guns.size === 2 ? (hand ? '右手' : '左手') : '发动暗枪', true);
    }
    controls += button('skip', '跳过');
  } else if (selection) {
    const h = game.players[actor].hands[selection.hand];
    title = '选择触碰目标';
    hint = h.value === 4 ? '工具也可以触碰自己的另一只手' : `已选 ${h.value} · ${cards[h.value][0]}`;
  }
  if (phase === 'main' && (!selection || selection.type === 'touch')) {
    const shot = actions.find(a => a.type === 'shoot');
    if (shot) {
      const ammo = game.players[actor].hands[1 - shot.hand].value;
      controls += button('shoot-' + shot.hand, icon('cross') + '射击 · ' + RULES.damage[ammo === 1 ? 'single' : 'double'] + ' 点', true);
      if (!selection) hint = '或用枪和子弹射击';
    }
  }
  if (selection) controls += button('cancel', '取消选择');
  if (!human) {
    title = phase === 'response' ? '正在考虑暗枪' : phase === 'target' ? '正在选择目标' : '正在思考';
    hint = controls = '';
  }
  return `<em>${turn}　/　${player}</em><h2>${title}</h2>
    ${hint ? `<p>${hint}</p>` : ''}${controls ? `<div class="buttons">${controls}</div>` : ''}`;
}
