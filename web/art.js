const blocks = (n, x, w, y, h) =>
  Array.from(
    { length: n },
    (_, i) => '<path d="M' + (x + i * w) + ' ' + y + 'v' + h + 'h3v-' + h + 'z"/>'
  ).join('');
const roof = (x, y, n = 3) => `<g transform="translate(${x} ${y})">
 <path d="M0 70V10L12 0h${n * 11 - 6}l10 10v60M0 10h${n * 11 + 16}M0 13h${n * 11 + 16}M0 32h${n * 11 + 16}"/>${blocks(n, 9, 11, 18, 8)}${blocks(n, 9, 11, 36, 9)}
 </g>`;
const spire = (x, y, k = 1) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 100V32h-2v-3h3V17C6 15 8 8 8 2C8 8 10 15 15 17V29H18v3h-2v68M0 29h16M1 17h14M8 3V-4m-2 2h4M0 50h16M0 53h16M5 46V37q3-5 6 0v9zm3-10v9M4 23h8M8 21v5"/></g>`;
export function skyline() {
  return `<svg viewBox="0 0 405 112" class="skyline" aria-hidden="true">
 <circle cx="306" cy="67" r="44" fill="#c6a171"/>
 <g stroke="currentColor" fill="#ffffff" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
 <path d="M0 108h405M46 51h42m-23-4h39m109-19h18m-51-7q3-3 6 2 2-4 6-4m157 12q5-2 8 4 2-5 7-5" fill="none"/>
 <path d="M219 110V66l10-17h69l16 17v44M230 49l14 17h69m-69 0v44m-27-43h29m-19-2v-7m8 7v-7"/>${blocks(7, 251, 8, 72, 17)}
 ${spire(213, 17, 1.08)}${spire(236, 17, 1.08)}
 ${roof(16, 87, 4)}${roof(69, 70, 6)}
 <g transform="translate(134 1)">
 <path d="M0 108V53h-3v-4h2V34h4V26h-4C6 20 9 14 9 6c0 8 3 14 11 20h-5v8h4v15h2v4h-3v55M0 53h18M0 69h18M0 72h18M-1 35h20M-1 46h20M-1 49h20M3 26h12M9 6V1m-2 2h4"/>
 <circle cx="9" cy="60.8" r="5.5"/><path d="M9 57v4l3 2M4 44v-6h10v6m-5-6v6M7 80h4v11H7z"/>
 </g>${roof(89, 82)}${roof(154, 79, 5)}${roof(185, 91, 5)}
 ${roof(253, 93, 4)}${roof(307, 71)}${roof(351, 87, 5)}
 <path d="M36 108V90m-5 8C16 96 24 83 28 82q7-19 15 0c11 8 4 20-7 16m0-14v14m0-7 5-6m-5 8-6-4M328 108V88m-4 11c-8-1-12-10-5-15 0-12 15-12 16 0 9 5 4 16-5 15m-2-9v-6m0 11 6-6" fill="#ffffff"/>
 </g>
 <path d="M0 108h405v5H0Z" fill="#ffffff"/><path d="M0 108h405" stroke="currentColor" stroke-width="1.4"/>
 </svg>`;
}
const icons = {
  money: 'M3 5h18v14H3zM6 9h1m10 6h1M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  down: 'M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5',
  share:
    'M8 10l8-5m-8 9 8 5m5-15a3 3 0 1 1-6 0 3 3 0 1 1 6 0zm0 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0zM9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0z',
  print: 'M6 7V2h12v5M6 17H2V7h20v10h-4M6 14h12v8H6zM17 10h1',
  doc: 'M5 2h10l4 4v16H5zM14 2v5h5m-10 4h6m-6 4h6',
  arrow: 'M9 5l7 7-7 7',
  close: 'M5 5l14 14m0-14L5 19',
  book: 'M2 5q5-2 10 1 5-3 10-1v15q-5-2-10 1-5-3-10-1zm10 1v15',
  info: 'M12 11v5m0-9v.1M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6',
};
export const icon = (k) =>
  '<svg width="18" height="18" stroke="currentColor" viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  icons[k] +
  '"/></svg>';
