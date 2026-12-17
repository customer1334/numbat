const labels = { 0: "拳头", 1: "子弹", 2: "双弹", 4: "工具", 5: "护盾", 7: "冲锋枪", 8: "手枪" };
const icon = id => `<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#icon-${id}"/></svg>`;
const find = id => document.getElementById(id);
let state = grenadeScene();

function render() {
  const { seats, target } = state;
  const choosing = target === null;
  const result = choosing ? '' : seats[target].hp ? '命中' : '淘汰';
  find('seats').innerHTML = seats.map(({hands, hp, spent}, i) => {
    const pick = i > 0 && choosing;
    const status = !i ? '当前行动' : pick ? '选择目标' : !hp ? '已淘汰' : target === i ? '−3 HP' : '';
    const elem = pick ? 'button' : 'div';
    const cards = hands.map((n, j) => {
      const name = labels[n];
      const used = spent?.[j];
      return `<span class="hand n${n} ${used ? 'spent' : ''}">
        ${icon(n)}<strong>${n}</strong><span>${name}${used ? ' · 已用' : ''}</span></span>`;
    }).join('');
    return `<${elem} class="seat p${i} ${target === i ? 'hit' : ''}" data-index="${i}">
      <span class="player"><b>玩家 ${i+1}</b><em>${status}</em><small>${hp} / 6</small></span>
      <span class="hp">${Array.from({length:6},(_,k)=>`<i class="${k<hp?'filled':''}"></i>`).join('')}</span>
      <span class="pair">${cards}</span></${elem}>`;
  }).join('');
  find('event').innerHTML = `
    <b>玩家 1　/　组合触发</b>
    ${icon('grenade')}
    <h1>${choosing ? '手榴弹' : result+'玩家 '+(target+1)}</h1>
    <p>${choosing ? '选择一名对手' : '拳头和子弹均已消耗'}</p>
    ${choosing ? '<strong>3 点伤害　/　无视护盾</strong>' : '<button id="again">再试一次</button>'}`;
  find('log').textContent = choosing
    ? '玩家 1 用 9 触碰玩家 3 的 1，得到 0，触发手榴弹。'
    : `玩家 ${target+1} 受到 3 点伤害。${target===2?'护盾仍可用。':!seats[target].hp?'该玩家已淘汰，仍有 3 人存活。':''}玩家 1 的 0 和 1 仍可用于加法。`;
}
function restart() { state = grenadeScene(); render(); }
find('reset').onclick = restart;
find('event').onclick = e => { if (e.target.id === 'again') restart(); };
find('seats').onclick = e => {
  const seat = e.target.closest('button');
  if (!seat) return;
  state = resolveGrenade(state, Number(seat.dataset.index));
  render();
  find('again').focus({preventScroll: true});
};
find('theme').onclick = e => {
  const light = document.documentElement.classList.toggle('light');
  e.target.setAttribute('aria-pressed', light);
};
render();
