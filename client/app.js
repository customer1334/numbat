import { createGame, legalActions, applyAction, restartGame } from '../shared/engine.js';
import { chooseAction } from '../shared/ai.js';
import { controls, escape, feedback, eventText, ruleBook, interaction, playerView, promptView } from './presentation.js';
import { avatar, icon, illustration } from './art.js';
import { unlockAudio, toggleSound, play } from './audio.js';

const el = id => document.getElementById(id);
const dialog = el('dialog');
let game = null;
let selection = null;
let ui;
let actions;
let cpuTimer;
let resumeAt = 0;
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
  clearTimeout(cpuTimer);
  game = next;
  selection = null;
  resumeAt = 0;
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
  clearTimeout(cpuTimer);
  el('dialog-title').textContent = title;
  el('content').innerHTML = html;
  dialog.showModal();
  el('content').scrollTop = 0;
}
dialog.onclose = () => scheduleComputer();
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

function scheduleComputer() {
  clearTimeout(cpuTimer);
  if (!game?.prompt || ui.human || dialog.open || document.hidden) return;
  cpuTimer = setTimeout(() => {
    if (!dialog.open && !document.hidden) commit(chooseAction(game));
  }, Math.max(820, resumeAt - performance.now()));
}
document.addEventListener('visibilitychange', scheduleComputer);

function renderMatch(events = []) {
  actions = legalActions(game);
  ui = interaction(game, actions, selection);
  el('field').dataset.count = game.players.length;
  el('seats').innerHTML = game.players.map((p, i) => playerView(game, ui, p, i)).join('');
  el('prompt').innerHTML = promptView(game, ui, actions);
  const last = game.log.findLast(e => e.type !== 'turn');
  el('latest').textContent = last ? eventText(game, last) : '对战开始，' + game.players[game.turn].name + ' 先手';
  game.players.forEach((_, i) => {
    const note = feedback(events, i);
    if (!note) return;
    const seat = el('seats').children[i];
    const message = document.createElement('div');
    message.className = 'feedback';
    message.textContent = note;
    seat.append(message);
    if (events.some(e => e.type === 'damage' && e.target === i)) seat.classList.add('hit');
    setTimeout(() => message.remove(), 1300);
  });
  scheduleComputer();
}

function commit(action) {
  const previous = game;
  game = applyAction(previous, action);
  const events = game.log.slice(previous.log.length);
  const cue = events.findLast(e => !['turn', 'skip', 'eliminated'].includes(e.type));
  play(cue?.type === 'damage' && cue.effect === 'grenade' ? 'grenade' : cue?.type || 'select');
  selection = null;
  resumeAt = performance.now() + (events.some(e => e.type === 'damage') ? 1350 : 1000);
  renderMatch(events);
}

function select(next) {
  play('select');
  selection = next;
  renderMatch();
}

el('seats').onclick = e => {
  const button = e.target.closest('button:enabled');
  if (!button || !ui.human) return;
  const seat = Number(button.closest('.seat').dataset.seat);
  const intent = button.hasAttribute('data-aim') ? ui.targetFor(seat) : ui.handFor(seat, Number(button.dataset.hand));
  if (intent?.type === 'select') {
    select(selection?.hand === intent.hand ? null : { type: 'touch', hand: intent.hand });
  } else if (intent) commit(intent);
};
el('prompt').onclick = e => {
  const button = e.target.closest('[data-command]');
  if (!button) return;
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
