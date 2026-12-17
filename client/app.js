import { createGame, legalActions, traceAction, restartGame } from '../shared/engine.js';
import { chooseAction } from '../shared/ai.js';
import { controls, escape, feedback, eventText, ruleBook, interaction, playerView, promptView } from './presentation.js';
import { avatar, icon, illustration } from './art.js';
import { unlockAudio, toggleSound, play } from './audio.js';
import { caption, createClock, scenesFor, thinkTime } from './playback.js';
import { drawScene } from './effects.js';

const el = id => document.getElementById(id);
const dialog = el('dialog');
let game = null;
let selection = null;
let ui;
let actions;
let playing = false;
const clock = createClock({
  request: fn => requestAnimationFrame(fn),
  cancel: id => cancelAnimationFrame(id),
  speed: () => Number(el('pace').value),
});
const roster = ['human', 'normal', 'normal', 'hard'].map(controller => ({ name: '', controller }));
let count = 2;

el('illustration').innerHTML = illustration;
for (const id of ['home', 'restart', 'rules']) {
  el(id).innerHTML = icon(id) + '<span>' + el(id).textContent + '</span>';
  el(id).setAttribute('aria-label', el(id).textContent);
}
el('close').innerHTML = icon('close');
el('start').innerHTML += icon('arrow');
el('start').disabled = false;
el('theme').innerHTML = icon('sun');
el('sound').innerHTML = icon('sound');
el('theme').onclick = () => {
  const light = document.documentElement.classList.toggle('light');
  el('theme').innerHTML = icon(light ? 'moon' : 'sun');
};
el('sound').onclick = () => {
  const enabled = toggleSound();
  el('sound').setAttribute('aria-pressed', String(enabled));
  el('sound').innerHTML = icon(enabled ? 'sound' : 'muted');
  if (enabled) {
    unlockAudio();
    play('select');
  }
};

function updateFirst() {
  const previous = el('first').value;
  el('first').innerHTML = roster.slice(0, count).map(({name}, i) =>
    `<option value="${i}">${escape(name.trim() || '玩家 ' + (i + 1))}</option>`
  ).join('') + '<option value="random">随机先手</option>';
  if (previous && (previous === 'random' || Number(previous) < count)) el('first').value = previous;
}

function renderSetup() {
  el('count').innerHTML = [2, 3, 4].map(n =>
    `<button type="button" aria-pressed="${n === count}" data-count="${n}">${n} 人</button>`).join('');
  el('roster').innerHTML = roster.slice(0, count).map(({ name, controller }, i) => {
    const options = Object.entries(controls).map(([value, text]) =>
      `<option value="${value}" ${controller === value ? 'selected' : ''}>${text}</option>`);
    return `<div class="row">${avatar(i)}
      <input aria-label="玩家 ${i + 1} 名称" placeholder="玩家 ${i + 1}" maxlength="12" value="${escape(name)}" data-index="${i}">
      <select aria-label="玩家 ${i + 1} 操控方式" data-index="${i}">${options.join('')}</select></div>`;
  }).join('');
  updateFirst();
}
el('roster').oninput = e => {
  const seat = roster[e.target.dataset.index];
  if (e.target.matches('input')) {
    seat.name = e.target.value;
    updateFirst();
  } else seat.controller = e.target.value;
};
el('count').onclick = e => {
  const button = e.target.closest('button');
  if (!button) return;
  count = Number(button.dataset.count);
  renderSetup();
  el('count').querySelector('[aria-pressed=true]').focus();
};

function showMatch(next) {
  clock.stop();
  stopPlayback();
  game = next;
  selection = null;
  el('lobby').hidden = !!game;
  for (const id of ['match', 'home', 'restart']) el(id).hidden = !game;
  if (game) {
    play('add');
    renderMatch();
  }
  window.scrollTo(0, 0);
}

el('setup').onsubmit = e => {
  e.preventDefault();
  unlockAudio();
  const first = el('first').value;
  showMatch(createGame({ seats: roster.slice(0, count), first: first === 'random' ? first : Number(first) }));
};

function showDialog(title, html) {
  clock.pause(true);
  el('dialog-title').textContent = title;
  el('content').innerHTML = html;
  dialog.showModal();
  syncPause();
  el('content').scrollTop = 0;
}
function syncPause() {
  const paused = dialog.open || document.hidden;
  clock.pause(paused);
  el('field').classList.toggle('paused', paused);
}
dialog.onclose = syncPause;
document.addEventListener('visibilitychange', syncPause);
el('close').onclick = () => dialog.close();
dialog.onclick = e => {
  if (e.target === dialog) {
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
  }
};
el('rules').onclick = () => showDialog('游戏规则', ruleBook());
el('history').onclick = () => {
  const rows = game.log.map(e => `<li class="event-${e.type}"><small>${e.turn}</small>${escape(eventText(game, e))}</li>`);
  showDialog('战斗记录', `<ol>${rows.join('')}</ol>`);
  el('content').scrollTop = el('content').scrollHeight;
};
function confirmExit(home) {
  const label = home ? '返回开局设置' : '重新开始';
  const change = () => showMatch(home ? null : restartGame(game));
  if (!game.prompt) return change();
  showDialog(label, `<p>当前对局进度将丢失。</p><div class="buttons">
    <button id="back">继续对战</button><button class="primary" id="confirm">${label}</button></div>`);
  el('back').onclick = () => dialog.close();
  el('confirm').onclick = () => {
    dialog.close();
    change();
  };
}
el('home').onclick = () => confirmExit(true);
el('restart').onclick = () => confirmExit(false);

function renderMatch() {
  actions = legalActions(game);
  ui = interaction(game, actions, selection);
  el('field').dataset.count = game.players.length;
  el('seats').innerHTML = game.players.map((p, i) => playerView(game, ui, p, i)).join('');
  el('prompt').innerHTML = promptView(game, ui, actions);
  const last = game.log.findLast(e => e.type !== 'turn');
  el('latest').textContent = last ? eventText(game, last) : '对战开始，' + game.players[game.turn].name + ' 先手';
  if (game.prompt && !ui.human) {
    clock.run(thinkTime[ui.phase], () => {}, () => commit(chooseAction(game)));
  }
}

function stopPlayback() {
  playing = false;
  el('effects').width = 0;
  el('seats').inert = false;
  delete el('field').dataset.scene;
  delete el('field').dataset.stage;
}

function showFrame(scene, landed) {
  const { event: e, kind } = scene;
  const field = el('field');
  field.dataset.scene = kind;
  field.dataset.stage = landed ? 'result' : 'action';
  const pending = landed ? kind === 'add' && e.before !== e.value && [3, 6, 9].includes(e.value)
    : ['knife', 'hook', 'heal'].includes(kind);
  const locked = {
    phase: 'playback', actor: e.actor, pendingHand: pending ? e.hand : undefined,
    handFor: () => null, targetFor: () => null,
  };
  el('seats').innerHTML = game.players.map((p, i) => playerView(game, locked, p, i)).join('');
  el('prompt').innerHTML = caption(scene, landed);
  const seats = el('seats').children;
  if (!landed) {
    const actor = game.players[e.actor].name;
    const target = game.players[e.target]?.name;
    const label = el('prompt').querySelector('h2').textContent;
    el('latest').textContent = kind === 'add'
      ? `${actor} ${e.actor === e.target ? '组合自己的数字' : '触碰 ' + target}`
      : target ? `${actor} 对 ${target} 发动${label}` : `${actor} 使用${label}`;
    const hand = seats[e.actor].querySelectorAll('.card');
    if (e.hand !== undefined) hand[e.hand].classList.add('origin');
    if (['grenade', 'single', 'double'].includes(kind)) hand[1 - e.hand].classList.add('origin');
    if (kind === 'add') seats[e.target].querySelectorAll('.card')[e.targetHand].classList.add('operand');
    else if (e.target !== undefined) seats[e.target].classList.add('recipient');
    return;
  }
  el('latest').textContent = eventText(game, e);
  const seat = kind === 'add' || kind === 'heal' ? e.actor : e.target;
  const note = feedback([e], seat);
  if (!note) return;
  const badge = document.createElement('div');
  badge.className = 'feedback';
  badge.textContent = note;
  seats[seat].classList.add(e.type);
  seats[seat].append(badge);
}

function commit(action) {
  if (playing) return;
  const { next, frames } = traceAction(game, action);
  const scenes = scenesFor(frames);
  selection = null;
  playing = true;
  el('seats').inert = true;
  // 只公开已经播放到的日志与状态，避免下一回合的牌面或胜者提前出现。
  const history = game.log.slice();
  function advance() {
    const scene = scenes.shift();
    el('effects').width = 0;
    if (!scene) {
      stopPlayback();
      game = next;
      renderMatch();
      return;
    }
    const { event, kind, windup, impact, duration } = scene;
    while (next.log[history.length]?.type === 'turn') history.push(next.log[history.length]);
    game = { ...game, log: history, turnNumber: event.turn };
    let launched = false;
    let landed = false;
    if (impact) showFrame(scene, false);
    function paint(time) {
      if (!launched && time >= windup) {
        launched = true;
        if (event.effect && kind !== 'grenade') play(kind);
      }
      if (!landed && time >= impact) {
        landed = true;
        history.push(event);
        game = { ...game, players: scene.players };
        showFrame(scene, true);
        play(kind === 'grenade' ? kind : event.type);
      }
      drawScene(el('effects'), scene, time);
    }
    if (!impact) paint(0);
    clock.run(duration, paint, advance);
  }
  advance();
}

function select(next) {
  play('select');
  selection = next;
  renderMatch();
}

el('seats').onclick = e => {
  const button = e.target.closest('button:enabled');
  if (playing || !button || !ui.human) return;
  const seat = Number(button.closest('.seat').dataset.seat);
  const intent = button.hasAttribute('data-aim') ? ui.targetFor(seat) : ui.handFor(seat, Number(button.dataset.hand));
  if (intent?.type === 'select') {
    select(selection?.hand === intent.hand ? null : { type: 'touch', hand: intent.hand });
  } else if (intent) commit(intent);
};
el('prompt').onclick = e => {
  const button = e.target.closest('[data-command]');
  if (playing || !button) return;
  const [type, hand] = button.dataset.command.split('-');
  if (type === 'rematch') return showMatch(restartGame(game));
  if (type === 'setup') return showMatch(null);
  if (type === 'cancel') return select(null);
  const choices = actions.filter(a => a.type === type && (type === 'skip' || a.hand === Number(hand)));
  if (choices.length === 1) commit(choices[0]);
  else if (choices.length) select({ type, hand: Number(hand) });
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && selection && !dialog.open) select(null);
});
renderSetup();
