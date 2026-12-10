const palettes = [
  ['#373858', '#d5bbff', '#a78cf5'], ['#da7658', '#452629', '#ffd8a6'],
  ['#3b6855', '#d6ed79', '#8ad0ac'], ['#f0bc71', '#515753', '#f7e4a9'],
  ['#435e83', '#afdeff', '#7197df'], ['#a34361', '#fee2ef', '#ef99b7'],
  ['#73849a', '#292645', '#d9e9ff'], ['#628081', '#f0f3e9', '#c2d67b'],
  ['#dda67e', '#4d3960', '#ffe1ca'], ['#493f66', '#f5aa7d', '#c7658a'],
  ['#90995c', '#373c27', '#e2ecaf'], ['#cc857e', '#461f34', '#f8bca9'],
];
const skinTones = ['#f2c9ad', '#cd9a77', '#ac6d52', '#794634', '#e0ad90', '#8e5a3d', '#edb483', '#b87861'];
const hairTones = ['#242321', '#514036', '#3e2924', '#814b37', '#291e32', '#b98055', '#272b3d', '#b39586'];
const hairStyles = [
  'M15 34C12 7 50 6 48 32l-8-13c-5 6-15 9-21 9l-2 8z',
  'M15 31C13 19 17 10 26 11c5-7 15-4 17 1 9 0 10 13 5 20l-7-8c-7 2-12 1-15-2l-10 10z',
  'M16 29c-2-18 13-22 16-15 9-10 24 2 16 19l-6-13c-3 3-7 4-10 4-6 0-12 5-16 9z',
  'M15 37C10 14 21 11 33 11c12 0 20 8 17 24l-5 12-4-27c-8 5-18 5-22 10l-1 19z',
  'M15 33c-4-11 3-23 17-22 12 0 18 9 16 20l-4-5c-1-4-5-6-12-6-9 0-14 5-17 13z',
  'M16 34C12 17 22 9 33 9c13 0 18 9 15 26l-6-8-5-10-3 9-7-5-6 8z',
  'M15 32c-4-8-1-15 7-19 3-5 12-6 16-1 10-1 14 9 10 21l-5-10c-3 4-7 3-9 1-4 5-8 7-14 6l-3 5z',
  'M16 34c-1-10 0-20 7-23 5-4 16-2 21 2 6 5 7 14 4 21l-5-12c-7 2-12 2-20-1z',
];

const stickers = [
  '<path d="M18 20l8 5h12l8-5v20l-7 6H25l-7-6z"/><path d="M25 34h2m11 0h2m-10 6 2 1 2-1" fill="none" stroke="#27252b" stroke-width="1.8" stroke-linecap="round"/>',
  '<path d="M18 24h27v12a9 9 0 0 1-9 9h-9a9 9 0 0 1-9-9z"/><path d="M44 27h4a4 4 0 0 1 0 8h-4m-19-14c4-3-2-4 2-7m5 7c4-3-2-4 2-7" fill="none" stroke="#27252b" stroke-width="2.2" stroke-linecap="round"/>',
  '<path d="m32 13 5.7 11.6 12.8 1.9-9.3 9 2.2 12.8L32 42.2l-11.4 6.1 2.2-12.8-9.3-9 12.8-1.9z"/><path d="M26 31h2m8 0h2m-8 7q2 2 4 0" fill="none" stroke="#27252b" stroke-width="1.65" stroke-linecap="round"/>',
  '<rect x="18" y="16" width="28" height="32" rx="7"/><path d="M22 21h20v13H22zm1 20h8m-4-4v8m8-3h2m3-3h2" stroke="#27252b" stroke-width="1.7" fill="none" stroke-linecap="round"/>',
];

export function portrait(seed) {
  const [background, shirt, accent] = palettes[seed % palettes.length];
  const skin = skinTones[(seed >>> 4) % 8];
  const hair = hairTones[(seed >>> 10) % 8];
  const style = hairStyles[(seed >>> 20) % 8];
  const spectacles = (seed >>> 12) % 5 === 0;
  const earring = (seed >>> 7) % 4 === 0;
  const glasses = spectacles ? '<g fill="none" stroke="' + hair + '" stroke-width="1.3"><rect x="19" y="28" width="11" height="7" rx="2"/><rect x="34" y="28" width="11" height="7" rx="2"/><path d="M30 31h4"/></g>' : '';
  const jewelry = earring ? '<circle cx="46" cy="37" r="2" fill="none" stroke="' + accent + '" stroke-width="1.2"/>' : '';
  const offset = (seed % 871) / 69;
  const graphic = (seed >>> 25) % 2 ? '<path transform="translate(0 ' + (offset - 6).toFixed(2) +
    ')" d="M0 45 64 9v24L0 64z" fill="' + accent + '" opacity=".26"/>' :
    '<circle cx="' + (45 + offset).toFixed(2) + '" cy="17" r="20" fill="' + accent + '" opacity=".4"/>';
  const mark = '<svg viewBox="0 0 64 64" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><path fill="' + background +
    '" d="M0 0h64v64H0z"/>' + graphic;
  if ((seed >>> 14) % 5 === 0) {
    const tilt = ((seed >>> 7) % 23) - 11;
    return mark + '<g fill="' + accent + '" transform="rotate(' + tilt + ' 32 32)">' + stickers[(seed >>> 23) % 4] + '</g></svg>';
  }
  return mark + '<path d="M4 64c3-10 8-15 22-18h12c13 3 20 9 22 18" fill="' + shirt +
    '"/><path d="M26 41h12v7c-3 5-9 5-12 0z" fill="' + skin +
    '"/><path d="M17 29c0-10 6-14 15-14s15 4 15 14v4c0 8-7 13-15 13s-15-5-15-13z" fill="' + skin +
    '"/><path fill="' + hair + '" d="' + style + '"/><path d="M24 32h1m14 0h1m-10 7q2 1 4 0" stroke="' + hair +
    '" stroke-width="1.55" stroke-linecap="round" fill="none"/>' + glasses + jewelry + '</svg>';
}

export function bannerStyle(seed) {
  const [background, shirt, accent] = palettes[seed % palettes.length];
  return '--banner-base:' + background + ';--banner-ink:' + shirt + ';--banner-accent:' + accent + ';--banner-angle:' +
    (110 + seed % 76) + 'deg;--banner-glow:' + (50 + ((seed >>> 8) % 45)) + '% ' +
    (25 + ((seed >>> 16) % 45)) + '%;--banner-stripe:' + (11 + ((seed >>> 21) % 17)) + 'px';
}
