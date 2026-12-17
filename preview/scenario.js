// 单回合样例，从玩家 1 用 9 触碰玩家 3 的 1 后开始。
function grenadeScene() {
  return {
    target: null,
    seats: [
      { hp: 5, hands: [0, 1] },
      { hp: 3, hands: [7, 2] },
      { hp: 5, hands: [5, 1] },
      { hp: 4, hands: [8, 4] }
    ]
  };
}

function resolveGrenade(state, target) {
  const opponent = state.seats[target];
  if (state.target !== null || !target || !opponent?.hp) return state;
  return {
    target,
    seats: state.seats.map((seat, index) => {
      if (index === 0) return { ...seat, spent: [true, true] };
      if (index === target) return { ...seat, hp: Math.max(0, seat.hp - 3) };
      return seat;
    })
  };
}
