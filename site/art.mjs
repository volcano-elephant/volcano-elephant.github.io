// The drawings: Bobby the elephant and his volcano.
export const bobby = `
<g class="ears">
<g class="ear l"><path fill="#7f93e6" d="M842 92C800 20 690 8 662 78c-22 58 6 132 62 146 50 12 100-20 116-62z"/><path fill="#ff9fbe" d="M830 108c-34-52-112-60-132-10-16 42 4 92 42 102 38 8 74-16 88-48z"/></g>
<g class="ear r"><path fill="#7f93e6" d="M958 92c42-72 152-84 180-14 22 58-6 132-62 146-50 12-100-20-116-62z"/><path fill="#ff9fbe" d="M970 108c34-52 112-60 132-10 16 42-4 92-42 102-38 8-74-16-88-48z"/></g>
</g>
<path fill="#9db0ff" d="M900 28c62 0 94 46 94 104 0 74-30 150-94 150s-94-76-94-150c0-58 32-104 94-104z"/>
<path fill="none" stroke="#7f93e6" stroke-width="7" stroke-linecap="round" d="M878 48q22-12 44 0M884 66q16-8 32 0"/>
<path fill="#fff" d="M846 194q-32 30-20 66 32-8 44-52z"/>
<g class="eyes" fill="#2d1238"><ellipse cx="857" cy="124" rx="12" ry="15"/><ellipse cx="943" cy="124" rx="12" ry="15"/><circle cx="861" cy="118" r="4.500" fill="#fff"/><circle cx="947" cy="118" r="4.500" fill="#fff"/></g>
<g class="trunk" fill="none" stroke-linecap="round">
<path stroke="#7f93e6" stroke-width="66" d="M900 176c2 74 112 82 124 0 7-52 0-104 34-146"/>
<path stroke="#9db0ff" stroke-width="62" d="M900 160v16"/>
<path stroke="#9db0ff" stroke-width="52" d="M900 176c2 74 112 82 124 0 7-52 0-104 34-146"/>
<path stroke="#7f93e6" stroke-width="6" d="M884 212q14 10 30-6M922 244q4-18 18-24M976 246q-6-18-16-24M1002 200q16 6 32 4M1006 160q18 4 32 2M1010 118q16 6 32 6M1020 78q16 10 30 12"/>
<ellipse cx="1069" cy="16" rx="27" ry="15" transform="rotate(38 1069 16)" fill="#7f93e6"/><ellipse cx="1069" cy="16" rx="17" ry="8" transform="rotate(38 1069 16)" fill="#2d1238"/>
</g>`;
const feet = x => `<path fill="#9db0ff" stroke="#7f93e6" stroke-width="7" d="M${x} 262q0-40 36-40t36 40v22q0 14-14 14h-44q-14 0-14-14z"/><path fill="#fff" d="M${x + 7} 298a10 11 0 0 1 18 0zM${x + 27} 298a10 11 0 0 1 18 0zM${x + 47} 298a10 11 0 0 1 18 0z"/>`;
export const volcano = `
<svg class="volcano" viewBox="0 0 1800 640" width="1800" height="640" aria-hidden="true" focusable="false">
<ellipse cx="900" cy="252" rx="207" ry="40" fill="#c92c12"/>
<g class="bobby">${bobby}</g>
<path fill="#2d1238" d="M0 641C330 600 560 470 690 256q26 18 52 4 30 22 62 8 40 18 84 4 44 18 88 0 32 16 62-4 32 12 72-12C1240 470 1470 600 1800 641z"/>
<path fill="#ff4d2e" d="M690 256q26 18 52 4 30 22 62 8 40 18 84 4 44 18 88 0 32 16 62-4 32 12 72-12l24 40c-4 30-34 26-36 0-2-18-24-16-24 4v78c0 28-38 28-38 0v-44c0-20-28-20-28 0v14c0 24-36 24-36 0v-22c0-22-32-22-32 0v170c0 36-52 36-52 0V356c0-26-34-26-34 0v84c0 28-42 28-42 0V340c0-20-26-20-26 0v26c0 26-38 26-38 0v-40c0-22-26-20-34 0-10 26-40 18-34-8z"/>
${feet(770)}${feet(958)}
</svg>`;
export const mug = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h2a3 3 0 0 1 0 6h-2M8 3v2.500M12 3v2.500"/></svg>`;
