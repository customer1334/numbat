# NUMBAT · 数字对战

两只手各持一个数字，碰一碰对方的数字，取和的个位数。用新数字组合枪弹、击破护盾，或在回合结束时发动暗枪。最后一名存活的玩家获胜。

**v0.1.0** 已实现 2～4 人规则引擎、电脑策略和命令行试玩。正式浏览器牌桌安排在 v0.2。已有的 [手榴弹美术预览](preview/index.html) 只演示一个场景。

## 试玩

在项目根目录使用 Node.js 22 运行，无需安装第三方依赖。默认是你对战一名普通电脑。

```sh
npm run play
```

每次输入操作编号并回车，输入 `q` 退出。数字后的 `*` 表示能力已用，仍能参与加法。开局双方都只有子弹，先通过触碰取得其他数字。

按顺时针给出 2～4 个座位可自定义对局。玩家 1 先手。可选 `human`（真人）、`easy`（简单）、`normal`（普通）、`hard`（困难）。

| 场景 | 命令 |
| --- | --- |
| 双人同机 | `npm run play -- human human` |
| 一人对战三台电脑 | `npm run play -- human easy normal hard` |
| 观看电脑对战 | `npm run play -- easy normal hard` |
| 执行自动化测试 | `npm test` |

## 接入引擎

浏览器和 Node.js 可导入同一套 ES 模块。座位和手牌索引都从 0 开始。只在展示时把座位序号加一。

```js
import { createGame, legalActions, applyAction, restartGame } from './shared/engine.js';
import { chooseAction } from './shared/ai.js';

let game = createGame({
  seats: [{ name: '小明' }, { name: '电脑', controller: 'normal' }],
  first: 0, // 也可传 'random'
});
const touch = legalActions(game).find(a =>
  a.type === 'touch' && a.hand === 0 && a.target === 1 && a.targetHand === 0);
game = applyAction(game, touch);
while (game.prompt && game.players[game.prompt.actor].controller !== 'human') {
  game = applyAction(game, chooseAction(game));
}
console.log(game.players, game.prompt, game.log);
game = restartGame(game);
```

- `turn` 是本回合行动者的座位，`prompt.actor` 是现在需要操作的人。暗枪期间可能不同。界面和电脑都应读取后者。
- `prompt.phase` 为 `main` 时可触碰或射击，`target` 时按 `prompt.effect` 选敌，`response` 时可发动暗枪或跳过。强制效果只有一个目标时自动结算。结束后 `prompt` 为 `null`，`winner` 记录胜者座位。
- `legalActions` 提供当前全部合法操作，直接提交所选对象。射击时 `hand` 指枪所在的手。每项操作携带本局步骤号 `step`，非法或过期的操作会抛出 `RangeError`。
- `applyAction` 返回新状态，自动结算到下一次需要选择或对局结束。调用方应将返回状态与历史事件视为只读。可用 `next.log.slice(previous.log.length)` 读取新增事件。对局可以序列化为 JSON，包括待选目标和响应顺序。
- 普通伤害优先消耗左手可用的盾牌。重新开始保留座位配置，随机先手会重新抽取。没有额外的平局判定或回合上限。

## 目录

| 文件 | 用途 |
| --- | --- |
| [shared/config.js](shared/config.js) | 人数、初始生命、伤害、治疗等配置 |
| [shared/engine.js](shared/engine.js) | 创建对局、枚举操作、回合和响应顺序 |
| [shared/rules.js](shared/rules.js) | 数字变化、攻击、消耗、护盾与胜负 |
| [shared/ai.js](shared/ai.js) | 随机操作、即时收益评估和下一次对手行动预判 |
| [scripts/play.js](scripts/play.js) | 命令行试玩 |
| [tests](tests) | 规则边界、电脑策略和固定种子的整局模拟 |

详见[完整规则](game-development-prompt.md)与[开发进度](ROADMAP.md)。
