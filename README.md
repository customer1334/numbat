# NUMBAT · 数字对战

两只手各持一个数字，碰一碰对方的数字，取和的个位数。用新数字组合枪弹、击破护盾，或在回合结束时发动暗枪。最后一名存活的玩家获胜。

**v0.2.4** 支持浏览器本地对战。2～4 个座位可以自由搭配真人和三档电脑。所有真人在同一设备轮流操作，也可以让电脑互相对战。

## 浏览器试玩

已拿到离线版时，直接用浏览器打开 `NUMBAT.html`。从源码生成离线版时，在项目根目录使用 Node.js 22 运行以下命令，无需安装第三方依赖。

```sh
npm run build
```

打开生成的 `dist/NUMBAT.html`，也可以把这一个文件复制到另一台设备。修改源码后重新运行构建即可更新。源文件 [index.html](index.html) 使用 ES 模块，适合在静态网站中访问。根目录及 `client/`、`shared/` 使用相对路径，可放到 GitHub Pages 的项目子目录。历史目录 `preview/` 仅用于查看早期手榴弹演示。

1. 设置人数、名称、操控方式和先手。默认是玩家 1 对战普通电脑。
2. 先选自己的一张数字牌，再点击高亮目标。手里有 `4` 时，两手可以互碰，只更新先选的牌。点“取消选择”或按 Esc 可以撤销尚未提交的选牌。
3. 两手凑齐可用的 `7 + 1`、`7 + 2` 或 `8 + 1` 时自动射击，立即耗弹。双弹连射同一对手，每面盾只能挡一发。需要选敌时点击高亮玩家，只剩一个合法目标会自动选中。手枪普通射击后仍可选择发动暗枪或跳过，打过暗枪的手枪失效。
4. 每次触碰、攻击和连锁效果按顺序演示，动画结束后再交接操作。底栏可切换慢速、标准、快速，同时调整动作和电脑等待时间。标准速度下，电脑在主要行动前等待 1.8 秒，选敌前等待 1.25 秒，响应暗枪前等待 1.45 秒。
5. 点击底部战斗记录浏览已结算的事件。查看规则、查看记录或切到后台时，动画和电脑倒计时一起暂停。系统启用减少动态效果时，仍会逐步显示牌面高亮、文字和结算结果。
6. 胜负确定后可以查看终局牌面、再来一局或返回开局设置。当前版本仅在页面内保留对局，刷新或关闭页面会丢失进度。

**碰 0 刷新**　主动触碰任何 `0` 都会重新获得自己选中的数字。已用的子弹、盾牌、手枪和拳头恢复可用，`3`、`6`、`9` 再次生效。若刷新后凑齐枪弹或手榴弹，会立即触发。被碰的 `0` 保持原状态。

**拳头破盾**　每拳击破一面可用盾牌时，出拳者直接失去 1 点生命，自己的盾牌保留。若出拳者因此淘汰，跳过剩余拳头和触碰。

## 命令行试玩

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
- `prompt.phase` 为 `main` 时可触碰，`target` 时按 `prompt.effect` 选敌，`response` 时可发动暗枪或跳过。强制效果只有一个目标时自动结算。结束后 `prompt` 为 `null`，`winner` 记录胜者座位。
- `legalActions` 提供当前全部合法操作，直接提交所选对象。自动射击选敌时 `prompt.hand` 指枪所在的手，双弹只需选择一次目标，日志中 `shot` 表示第几发。每项操作携带本局步骤号 `step`，非法或过期的操作会抛出 `RangeError`。
- `applyAction` 返回新状态，自动结算到下一次需要选择或对局结束。调用方应将返回状态与历史事件视为只读。可用 `next.log.slice(previous.log.length)` 读取新增事件。对局可以序列化为 JSON，包括待选目标和响应顺序。
- 普通伤害优先消耗左手可用的盾牌。重新开始保留座位配置，随机先手会重新抽取。没有额外的平局判定或回合上限。

## 目录

| 文件 | 用途 |
| --- | --- |
| [index.html](index.html) | 网页入口 |
| [client/app.js](client/app.js) | 开局设置、操作、弹窗和电脑自动行动 |
| [client/presentation.js](client/presentation.js) | 牌面、目标提示和事件说明 |
| [client/playback.js](client/playback.js)、[client/effects.js](client/effects.js) | 动作时序、播放控制、武器轨迹和命中特效 |
| [client/layout.css](client/layout.css) | 手机、平板和桌面布局 |
| [client/arena.css](client/arena.css)、[client/art.js](client/art.js) | 独立主题、动画、矢量图标和插画 |
| [client/audio.js](client/audio.js) | 浏览器合成音效 |
| [scripts/build.js](scripts/build.js) | 生成单文件离线版 |
| [shared/config.js](shared/config.js) | 人数、初始生命、伤害、治疗等配置 |
| [shared/engine.js](shared/engine.js) | 创建对局、枚举操作、回合和响应顺序 |
| [shared/rules.js](shared/rules.js) | 数字变化、攻击、消耗、护盾与胜负 |
| [shared/ai.js](shared/ai.js) | 随机操作、即时收益评估和下一次对手行动预判 |
| [scripts/play.js](scripts/play.js) | 命令行试玩 |
| [tests](tests) | 规则边界、电脑策略和固定种子的整局模拟 |

详见[完整规则](game-development-prompt.md)与[开发进度](ROADMAP.md)。
