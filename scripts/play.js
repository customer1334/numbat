import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { createGame, applyAction, legalActions } from '../shared/engine.js';
import { chooseAction } from '../shared/ai.js';
import { CONTROLLERS } from '../shared/config.js';

const effects = {
  knife: '小刀', fist: '拳头', reflect: '盾牌反伤', hook: '钩子', grenade: '手榴弹',
  ambush: '暗枪', single: '单弹射击', double: '双弹射击',
};
const side = ['左', '右'];
const name = seat => `玩家 ${seat + 1}`;
function describe(game, action) {
  const { type, hand, target, targetHand } = action;
  const label = name(target);
  switch (type) {
    case 'touch': {
      const a = game.players[action.actor].hands[hand].value;
      const b = game.players[target].hands[targetHand].value;
      return `${side[hand]}手 ${a} 碰 ${label} ${side[targetHand]}手 ${b}`;
    }
    case 'target': return `${effects[game.prompt.effect]}攻击 ${label}`;
    case 'ambush': return `${side[hand]}手对 ${label} 发动暗枪`;
    case 'skip': return '保留暗枪';
  }
}

function printEvent(e) {
  const actor = name(e.actor);
  const target = name(e.target);
  const effect = effects[e.effect] + (e.shot ? `第 ${e.shot} 发` : '');
  switch (e.type) {
    case 'turn': console.log(`\n第 ${e.turn} 回合 · ${actor}`); break;
    case 'add': console.log(`${actor} ${side[e.hand]}手由 ${e.before} 加 ${e.operand} 变为 ${e.value}${e.refreshed ? '，能力已刷新' : ''}${e.autoShot ? '，自动射击，弹药已用尽' : ''}`); break;
    case 'heal': console.log(`${actor} 回复 ${e.amount}，剩余 ${e.hp} 点生命`); break;
    case 'damage': console.log(`${actor} 用${effect}命中 ${target}，扣除 ${e.amount}，剩余 ${e.hp} 点生命`); break;
    case 'block': console.log(`${target} 的盾牌挡住了${effect}`); break;
    case 'destroy': console.log(`钩子摧毁了 ${target} 的 ${e.shields.length} 面盾牌`); break;
    case 'eliminated': console.log(`${target} 淘汰`); break;
    case 'win': console.log(`\n${actor} 获胜！`); break;
  }
}

function board(game) {
  for (const p of game.players) {
    const cards = p.hands.map(h => h.value + (h.abilityUsed ? '*' : '')).join(', ');
    console.log(`  ${p.name}   ${p.hp ? p.hp + '/' + p.maxHp : '淘汰'}   [${cards}]`);
  }
}

const types = process.argv.slice(2);
if (!types.length) types.push('human', 'normal');
if (types.some(t => !CONTROLLERS.includes(t)) || types.length < 2 || types.length > 4) {
  console.error('请按顺时针提供 2～4 个座位，类型可选 human、easy、normal、hard');
  process.exitCode = 1;
} else {
  let game = createGame({ seats: types.map(controller => ({ controller })) });
  const io = createInterface({ input: stdin, output: stdout });
  console.log('NUMBAT　* 表示能力已用。输入 q 退出。');
  let printed = 0;
  try {
    while (true) {
      game.log.slice(printed).forEach(printEvent);
      printed = game.log.length;
      board(game);
      if (!game.prompt) break;
      const { actor } = game.prompt;
      let action;
      if (types[actor] === 'human') {
        const actions = legalActions(game);
        actions.forEach((a, i) => console.log(`  ${i + 1}. ${describe(game, a)}`));
        const input = (await io.question(`${name(actor)} 请选择 > `)).trim();
        if (input === 'q') break;
        action = actions[Number(input) - 1];
        if (!action) continue;
      } else {
        action = chooseAction(game);
        console.log(`${name(actor)} · ${describe(game, action)}`);
      }
      game = applyAction(game, action);
    }
  } finally {
    io.close();
  }
}
