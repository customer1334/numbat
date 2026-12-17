// 24 单位线图标，卡面武器与像素头像均为项目内矢量素材。
const paths = {
  0: 'M4 13V8a2 2 0 0 1 4 0V5a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v6l-4 6H8l-5-6q-1-3 2-3h6v2H8m0-6v2m4-3v3m4-1v2',
  1: 'M8 17V9q0-4 4-7 4 3 4 7v8ZM8 10h8M8 21h8',
  2: 'M3 17V9l3-6 3 6v8ZM14 17V9l3-6 3 6v8ZM3 21h6m5 0h6',
  3: 'm3 19 7-7 3 3-7 7zm5-9 7 7m-5-5 10-10q1 8-7 13',
  4: 'M21 5a6 6 0 0 1-7 8l-8 8-4-4 8-8a6 6 0 0 1 8-7l-5 5 3 3Z',
  5: 'M12 2 3 5v6q0 7 9 11 9-4 9-11V5ZM8 11l3 3 5-5',
  6: 'M8 2h8v4H8zm1 4v3l-4 4v7q0 2 2 2h10q2 0 2-2v-7l-4-4V6m-3 6v6m-3-3h6',
  7: 'M2 7h16v6H9l-2 6H3l2-6H2ZM18 9h4m-10 4 2 6h3l-2-6M6 7V5h6v2',
  8: 'M2 6h19v5H10l-2 8H3l2-8H2ZM14 11v4H9M6 6v2',
  9: 'M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M12 8v3q7 0 7 5a7 6 0 0 1-14 0v-5l4 4',
  grenade: 'M8 7h8l3 3 1 6-3 5H7l-3-5 1-6ZM9 7V3h7l5 4M6 12h12M5 16h14M10 8l-1 6 1 6M14 8l1 6-1 6',
  home: 'M3 11 12 3l9 8v10h-6v-7H9v7H3Z',
  rules: 'M12 6Q8 3 2 5v15q6-2 10 0 4-2 10 0V5q-6-2-10 1v14',
  sound: 'M3 9h4l5-4v14l-5-4H3zm13-1q4 4 0 8m3-11q7 7 0 14',
  muted: 'M3 9h4l5-4v14l-5-4H3zm13 0 6 6m0-6-6 6',
  moon: 'M20 15A9 9 0 0 1 9 3a9.5 9.5 0 1 0 11 12Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  close: 'M6 6l12 12M6 18 18 6',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  restart: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  history: 'M4 6h16M4 12h16M4 18h10',
  trophy: 'M7 3h10v6q0 6-5 6T7 9ZM7 5H2q0 7 6 7m9-7h5q0 7-6 7m-4 3v5m-5 1h10',
  cross: 'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
};

export function icon(id) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[id]}"/></svg>`;
}

const sprites = [
  'M2 2h2v2H2zm10 0h2v2h-2zM4 4h8v2h2v2h2v4h-2v-2h-2v2H4v-2H2v2H0V8h2V6h2zM4 7v2h2V7zm6 0v2h2V7zM2 12h2v2H2zm10 0h2v2h-2z',
  'M7 1h2v3h4v2h2v7H1V6h2V4h4zM3 7v4h10V7zm2 1h2v2H5zm4 0h2v2H9zM4 13h8v2H4z',
  'M1 2h2v2h2v2h6V4h2V2h2v10h-2v2H3v-2H1zM3 8v2h2v1h2V9H5V8zm10 0h-2v1H9v2h2v-1h2z',
  'M5 1h6v2h2v2h2v6h-2v2h-2v2H9v-2H7v2H5v-2H3v-2H1V5h2V3h2zM3 6v4h4V7H5V6zm10 0h-2v1H9v3h4z',
];
export function avatar(i) {
  return `<span class="avatar team${i}"><svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="${sprites[i]}"/></svg></span>`;
}

// 两张叠放的武器卡，使用独立插图以免依赖外部字体或图片。
export const illustration = `<svg viewBox="0 0 530 365" aria-hidden="true">
  <defs>
    <linearGradient id="lime" x2=".9" y2="1"><stop stop-color="#dfff92"/><stop offset="1" stop-color="#a5eb36"/></linearGradient>
    <linearGradient id="lilac" x2="1" y2=".8"><stop stop-color="#d2c4ff"/><stop offset="1" stop-color="#9980f8"/></linearGradient>
    <pattern id="dots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#0b1018" opacity=".32"/></pattern>
    <g id="bullet"><path d="M0 0Q0-28 15-45Q30-28 30 0v43H0zm0 48h30v7H0z"/><path fill="#b5a0ff" d="M0-2h30v5H0zm5-13h4V-6H5zm0 24h4v25H5z"/></g>
    <path id="spark" d="M0-18 3-3 16 0 3 3 0 18-3 3-16 0-3-3Z"/>
  </defs>
  <g fill="none" stroke="currentColor">
    <circle cx="265" cy="184" r="172" stroke-dasharray="2 7" stroke-width="5" opacity=".2"/>
    <ellipse cx="265" cy="191" rx="251" ry="78" transform="rotate(-18 265 191)" opacity=".3"/>
    <path d="M15 197h90m-63 13h65m327-60h59m-43 13h65" opacity=".38"/>
  </g>
  <g class="art-card" transform="translate(291 40) rotate(15)">
    <rect y="6" width="184" height="244" rx="17" fill="#6351a1"/>
    <rect width="184" height="244" rx="17" fill="url(#lilac)" stroke="#e1d9ff" stroke-width="2"/>
    <path d="M0 244 184 0v227q0 17-17 17" fill="url(#dots)"/>
    <g fill="#191632"><text x="164" y="88" text-anchor="end">2</text>
      <g transform="translate(87 142) rotate(10)"><use href="#bullet"/><use href="#bullet" x="38"/></g>
      <path d="M18 220h148v3H18z"/>
    </g>
  </g>
  <g class="art-card" transform="translate(91 75) rotate(-13)">
    <rect y="6" width="201" height="260" rx="18" fill="#6c982c"/>
    <rect width="201" height="260" rx="18" fill="url(#lime)" stroke="#e6ffbb" stroke-width="2"/>
    <path d="M0 242V120L201 25v217q0 18-18 18H18Q0 260 0 242" fill="url(#dots)"/>
    <g fill="#162015"><text x="14" y="99">7</text>
      <path d="M147 23h5l-7 17h-5zm10 0h5l-7 17h-5zm10 0h5l-7 17h-5zm10 0h5l-7 17h-5z"/>
      <g transform="translate(14 130) rotate(-7 89 39)">
        <path d="M0 19h14l25 8h13V13h8V9h11v5h60v-4h8v9h9v7h19v-4h8v19h-8v-4h-19v7h-21v8h-17v-5H94l10 30-20 5-9-34H59L46 77H29l13-37-32-3L5 52H0Z"/>
        <path d="M74 14V4h33v10h-6V9H80v5zm-18 32h4v9h16v4H56z"/>
        <path fill="#bbf556" d="M65 23h32v4H65zm42 0h4v9h-4zm9 0h4v9h-4zm9 0h4v9h-4zM44 31h15v3H44zm41 23h3l6 20h-3z"/>
      </g>
      <path d="M19 230h163v3H19z"/>
    </g>
  </g>
  <g fill="#b9f655"><use href="#spark" x="66" y="76"/><use href="#spark" x="465" y="244"/></g>
  <use href="#spark" x="409" y="40" fill="currentColor" transform="translate(110 12) scale(.7)"/>
  <g transform="translate(355 282)" fill="#15191e" stroke="#edf1fd" stroke-width="2">
    <circle r="28"/><path stroke-width="6" d="M-12 0h24M0-12v24"/>
  </g>
</svg>`;
