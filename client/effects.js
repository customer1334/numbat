// 以牌面实际坐标绘制，横竖屏切换、滚动和缩放后重新定位。
const clamp = n => Math.max(0, Math.min(1, n));
const ink = '#10131c';
const gold = '#ffcf58';
const coral = '#ff805e';
const lime = '#b9f557';
const ice = '#81d9ff';
const white = '#fffdf4';
const pi = Math.PI;

function shape(c, d, fill, stroke = ink, width = 3) {
  const p = new Path2D(d);
  c.fillStyle = fill;
  c.fill(p);
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.stroke(p);
}

function disc(c, x, y, radius, color, border = ink, width = 3) {
  c.beginPath();
  c.arc(x, y, radius, 0, 2 * pi);
  c.fillStyle = color;
  c.fill();
  c.lineWidth = width;
  c.strokeStyle = border;
  c.stroke();
}

function line(c, x, y, endX, endY, color, width) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(endX, endY);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function at(c, point, angle, scale, draw) {
  c.save();
  c.translate(point.x, point.y);
  c.rotate(angle);
  c.scale(scale, scale);
  draw();
  c.restore();
}

function burst(c, t, color, size) {
  if (t < 0 || t >= 1) return;
  c.save();
  c.globalAlpha = 1 - t * t;
  disc(c, 0, 0, size * (0.26 + t * 0.74), 'transparent', color, 6 * (1 - t));
  for (let i = 0; i < 12; i++) {
    c.rotate(pi / 6);
    const r = size * (i % 2 ? 1 : 0.72);
    line(c, r * t, 0, r * (0.5 + 0.65 * t), 0, i % 2 ? white : color, 5 * (1 - t));
  }
  c.restore();
}

function weapon(c, kind, gun, progress) {
  if (kind === 'knife') {
    shape(c, 'M-12 -8L39 -5Q30 8 -12 8Z', white);
    line(c, -5, 4, 16, 2, '#79bade', 3);
    shape(c, 'M-36 -5h23v10h-23Z', coral);
    line(c, -13, -12, -13, 12, ink, 6);
  } else if (kind === 'fist') {
    shape(c, 'M-26 -14h12l7 -9H13q12 0 12 10V9q0 11 -11 11H-7l-7 -5h-12Z', lime);
    for (const y of [-12, -1, 10]) line(c, 9, y, 24, y, ink, 3);
    shape(c, 'M-13 9L-9 -5H1Q7 3 -2 5L-3 13', lime);
    line(c, -17, -12, -17, 13, ink, 3);
  } else if (kind === 'reflect') {
    // 蓝色盾片沿拳头来路弹回。
    line(c, -42, 0, -10, 0, ice, 5);
    shape(c, 'M-24 -18L20 0L-24 18L-12 0Z', ice);
    line(c, -6, -6, 6, 0, white, 3);
  } else if (kind === 'hook') {
    shape(c, 'M-22 -7L4 -7Q36 -6 23 18Q7 35 -4 15L-11 22L-9 1L9 10L3 12Q15 20 16 7Q16 2 1 2H-22Z', ice);
    disc(c, -22, -3, 8, gold);
  } else if (kind === 'grenade') {
    shape(c, 'M-8 -13V-26H9L21 -17M-21 4Q-20 -20 0 -20Q21 -20 21 4Q21 25 0 25Q-21 25 -21 4Z', lime);
    for (const y of [-6, 7]) line(c, -18, y, 18, y, ink, 4);
    for (const x of [-7, 7]) line(c, x, -18, x, 21, ink, 4);
    disc(c, -9, -24, 6, coral);
  } else if (kind === 'heal') {
    shape(c, 'M-9 -28H9V-14L21 -1V23H-21V-1L-9 -14Z', lime);
    line(c, -11, -23, 11, -23, ink, 5);
    line(c, 0, -5, 0, 14, ink, 6);
    line(c, -9, 5, 9, 5, ink, 6);
  } else if (gun) {
    if (gun === 7) {
      shape(c, 'M-36 -9H-20V-14H24V-7H38V2H21V8H8L12 25H1L-5 8H-14L-21 21H-31L-25 3H-36Z', '#b6a5ff');
      line(c, -10, -18, 5, -18, ink, 6);
    } else {
      shape(c, 'M-28 -15H29V2H-3L-9 22H-24L-18 2H-28Z', kind === 'ambush' ? coral : '#c2afff');
      line(c, -1, 10, 9, 10, ink, 4);
      line(c, 9, 10, 9, 2, ink, 4);
    }
    line(c, -14, -8, 14, -8, white, 3);
    if (progress > 0 && progress < 0.3) {
      shape(c, 'M34 -3L56 -17L51 -6L71 -1L52 3L55 13Z', gold, white, 2);
    }
  }
}

function drawImpact(c, scene, t, target, scale) {
  const { kind, event } = scene;
  if (t > 1) return;
  const shield = event.type === 'block' || event.type === 'destroy';
  const color = shield ? ice : kind === 'heal' || kind === 'add' ? lime : coral;
  at(c, target, 0, scale, () => {
    if (kind === 'knife') {
      c.globalAlpha = 1 - t;
      shape(c, 'M-57 46Q30 0 60 -58Q12 3 -57 46Z', white, coral, 4);
    }
    if (kind === 'grenade') {
      c.globalAlpha = 1 - t;
      for (let j = 0; j < 7; j++) {
        c.rotate(pi * 2 / 7);
        disc(c, 26 * t, 0, 14 + t * 20, gold, coral, 6);
      }
    }
    c.globalAlpha = 1;
    burst(c, t, color, kind === 'grenade' ? 118 : 68);
    if (shield) {
      c.globalAlpha = 1 - t * t;
      const gap = event.type === 'destroy' ? t * 27 : 0;
      for (const flip of [-1, 1]) {
        c.save();
        c.scale(flip, 1);
        c.translate(gap, 0);
        shape(c, 'M0 -32L26 -23Q27 16 0 34L-4 7L4 -6Z', ice);
        c.restore();
      }
    }
    if (kind === 'heal') {
      c.globalAlpha = 1 - t;
      for (const x of [-40, 0, 40]) {
        const y = 12 - t * (x ? 52 : 85);
        line(c, x, y - 9, x, y + 9, lime, 6);
        line(c, x - 9, y, x + 9, y, lime, 6);
      }
    }
  });
}

export function drawScene(canvas, scene, time) {
  const { event: e, kind, players, impact, travel, windup } = scene;
  const c = canvas.getContext('2d');
  if (!c || !travel) return;
  const bounds = canvas.getBoundingClientRect();
  const density = Math.min(2, window.devicePixelRatio);
  const width = Math.round(bounds.width * density);
  const height = Math.round(bounds.height * density);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  c.setTransform(density, 0, 0, density, 0, 0);
  c.clearRect(0, 0, bounds.width, bounds.height);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const center = (seat, hand) => {
    const panel = canvas.parentElement.querySelector(`[data-seat="${seat}"]`);
    const node = hand === undefined ? panel.querySelector('.pair') : panel.querySelector(`[data-hand="${hand}"]`);
    const rect = node.getBoundingClientRect();
    return { x: rect.left - bounds.left + rect.width / 2, y: rect.top - bounds.top + rect.height / 2 };
  };
  const add = kind === 'add';
  const from = add ? center(e.target, e.targetHand) : center(e.actor, e.hand);
  const to = add || kind === 'heal' ? center(e.actor, e.hand) : center(e.target, e.shields?.[0] ?? e.targetHand);
  const scale = bounds.width < 600 ? 0.7 : 1;
  c.lineCap = c.lineJoin = 'round';
  if (time >= impact) {
    drawImpact(c, scene, (time - impact) / 460, to, scale);
    return;
  }
  const p = clamp((time - windup) / travel);
  const gun = ['ambush', 'single', 'double'].includes(kind) ? players[e.actor].hands[e.hand].value : null;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const angle = Math.atan2(dy, dx);
  // 弧线绕过中央文字。手榴弹的抛物线比其他武器高。
  const lift = gun || ['hook', 'fist', 'reflect'].includes(kind) ? 0 : kind === 'grenade' ? 1.15 : 0.85;
  const vertical = Math.abs(dy) > Math.abs(dx);
  const bendX = vertical ? Math.min(210, bounds.width * 0.4, Math.abs(dy) * 0.64) *
    (from.x + to.x > bounds.width ? -1 : 1) : 0;
  const bendY = vertical ? 0 : Math.min(122, Math.abs(dx) * 0.36) * (from.y + to.y < bounds.height * 0.38 ? 1 : -1);
  const point = t => ({
    x: from.x + dx * t + bendX * 4 * t * (1 - t) * lift,
    y: from.y + dy * t + bendY * 4 * t * (1 - t) * lift,
  });
  const tone = add || kind === 'heal' ? lime : gun ? gold : kind === 'reflect' ? ice : coral;
  const tangent = t => Math.atan2(dy + bendY * 4 * (1 - 2 * t) * lift, dx + bendX * 4 * (1 - 2 * t) * lift);
  if (kind !== 'heal') {
    c.save();
    c.globalAlpha = 0.55;
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.quadraticCurveTo(from.x + dx / 2 + bendX * 2 * lift, from.y + dy / 2 + bendY * 2 * lift, to.x, to.y);
    c.setLineDash([5, 9]);
    c.strokeStyle = tone;
    c.lineWidth = 2;
    c.stroke();
    c.restore();
  }
  const zoom = scale * (0.78 + 0.22 * clamp(time / 180));
  if (gun) {
    const recoil = Math.sin(clamp(p * 4) * pi) * 9;
    disc(c, from.x, from.y, 44 * zoom, ink, kind === 'ambush' ? coral : gold, 2);
    at(c, from, tangent(0), zoom, () => {
      c.scale(1, Math.cos(tangent(0)) < 0 ? -1 : 1);
      c.translate(-recoil, 0);
      weapon(c, kind, gun, p);
    });
    if (p > 0) {
      at(c, point(p), tangent(p), scale, () => {
        line(c, -44, 0, -4, 0, '#ffb03699', 7);
        shape(c, 'M-13 -6H4Q20 0 4 6H-13Z', gold);
        line(c, -7, 0, 6, 0, white, 3);
      });
    }
    return;
  }
  if (kind === 'hook') {
    const head = point(p);
    line(c, from.x, from.y, head.x, head.y, ink, 5);
    line(c, from.x, from.y, head.x, head.y, ice, 2);
  }
  const rotation = { knife: tangent(p) + pi / 4 * (1 - p), fist: angle, reflect: angle, hook: angle,
    grenade: p * 2 * pi, heal: -p * 0.45 }[kind] || 0;
  at(c, point(p), rotation, zoom, () => {
    if (!add && p < 0.18) {
      c.save();
      c.globalAlpha = 1 - p / 0.18;
      disc(c, 0, 0, 39, ink, tone, 2);
      c.restore();
    }
    if (add) {
      disc(c, 0, 0, 26, lime);
      c.fillStyle = ink;
      c.font = 'bold 26px Arial';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('+' + e.operand, 0, 1);
    } else weapon(c, kind);
  });
}
