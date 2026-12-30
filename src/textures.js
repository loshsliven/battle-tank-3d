// Procedural canvas textures for Defense Budget (zero external assets)

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function createTextures() {
  return {
    brick: makeBrickTexture(),
    steel: makeSteelTexture(),
    tread: makeTreadTexture(),
    ground_fortress: makeGroundTexture('#4e5b47', '#434f3d', '#5c6b53', 0.14),
    ground_desert: makeGroundTexture('#b58b58', '#9f7748', '#c89f69', 0.18),
    ground_arctic: makeGroundTexture('#2c3a4f', '#222f42', '#3d516c', 0.12),
    ground_volcano: makeGroundTexture('#3a302d', '#2e2523', '#4c3e3a', 0.16),
    ground_jungle: makeGroundTexture('#375134', '#2d442b', '#446340', 0.16),
    ground_citadel: makeGroundTexture('#363b47', '#2b303a', '#454c5b', 0.1),
    ice: makeIceTexture(),
    water: makeWaterTexture(),
    boost: makeBoostTexture(),
    repair: makeRepairTexture(),
    slabSide: makeSlabSideTexture(),
    crateIcons: makeCrateIcons(),
    weaponIcons: makeWeaponIcons(),
    glow: makeGlowTexture()
  };
}

function makeBrickTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  // Mortar base
  ctx.fillStyle = '#c8bfb0';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 4;
  const cols = 2;
  const rh = 256 / rows;
  const cw = 256 / cols;
  const mortar = 8;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * cw + offset + mortar * 0.5;
      const y = r * rh + mortar * 0.5;
      const w = cw - mortar;
      const h = rh - mortar;

      const shade = hash2(col + 10, r + 3);
      const R = Math.floor(178 + shade * 42);
      const G = Math.floor(72 + shade * 28);
      const B = Math.floor(42 + shade * 20);

      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, `rgb(${R + 18},${G + 14},${B + 10})`);
      grad.addColorStop(0.6, `rgb(${R},${G},${B})`);
      grad.addColorStop(1, `rgb(${R - 26},${G - 18},${B - 14})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Subtle bevel highlight & shadow
      ctx.strokeStyle = 'rgba(255, 220, 185, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

      // Surface speckle
      for (let i = 0; i < 38; i++) {
        const px = x + Math.random() * w;
        const py = y + Math.random() * h;
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,240,220,0.1)' : 'rgba(40,12,6,0.16)';
        ctx.fillRect(px, py, 3, 2);
      }
    }
  }
  return c;
}

function makeSteelTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#c6d1dc');
  grad.addColorStop(0.45, '#8c9aa8');
  grad.addColorStop(0.55, '#a8b6c4');
  grad.addColorStop(1, '#687584');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Brushed horizontal streaks
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, y, 256, 1.5);
  }

  // Beveled inner steel plate
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.strokeStyle = 'rgba(30,38,48,0.65)';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 216, 216);

  // Subtle cross panel seam
  ctx.fillStyle = 'rgba(20,28,38,0.28)';
  ctx.fillRect(126, 22, 4, 212);
  ctx.fillRect(22, 126, 212, 4);

  // Corner rivets
  const rivets = [
    [34, 34], [222, 34], [34, 222], [222, 222],
    [128, 34], [128, 222], [34, 128], [222, 128]
  ];
  for (const [rx, ry] of rivets) {
    const rg = ctx.createRadialGradient(rx - 3, ry - 3, 2, rx, ry, 10);
    rg.addColorStop(0, '#eef4f8');
    rg.addColorStop(0.55, '#647180');
    rg.addColorStop(1, '#2a333d');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(rx, ry, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function makeTreadTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = '#3c424d';
    ctx.fillRect(6, y + 2, 116, 10);
    ctx.fillStyle = '#181b20';
    ctx.fillRect(0, y + 12, 128, 4);
    ctx.fillStyle = '#555e6d';
    ctx.fillRect(14, y + 4, 36, 4);
    ctx.fillRect(78, y + 4, 36, 4);
  }
  return c;
}

function makeGroundTexture(base, dark, light, gridAlpha) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle organic patches
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 3 + Math.random() * 14;
    ctx.fillStyle = Math.random() > 0.5 ? light : dark;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Fine tactical stone tile border
  ctx.strokeStyle = `rgba(255,255,255,${gridAlpha * 0.45})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 254);

  ctx.strokeStyle = `rgba(0,0,0,${gridAlpha * 1.1})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(128, 0); ctx.lineTo(128, 256);
  ctx.moveTo(0, 128); ctx.lineTo(256, 128);
  ctx.stroke();

  // Tiny pebbles/grain
  for (let i = 0; i < 360; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return c;
}

function makeIceTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#bfefff');
  grad.addColorStop(0.5, '#8ad9f5');
  grad.addColorStop(1, '#68b8de');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal glossy specular streaks
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(76, 0); ctx.lineTo(0, 76); ctx.lineTo(0, 20);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(130, 0); ctx.lineTo(170, 0); ctx.lineTo(0, 170); ctx.lineTo(0, 130);
  ctx.fill();

  // Crisp ice fracture lines
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(40, 40); ctx.lineTo(118, 95); ctx.lineTo(154, 172); ctx.lineTo(222, 200);
  ctx.moveTo(118, 95); ctx.lineTo(185, 62);
  ctx.moveTo(154, 172); ctx.lineTo(84, 214);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 250);
  return c;
}

function makeWaterTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#0f5fa8');
  grad.addColorStop(0.5, '#1782cc');
  grad.addColorStop(1, '#0c4f8f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Seamless caustic ribbons
  ctx.strokeStyle = 'rgba(175, 238, 255, 0.35)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 16; i++) {
    const cx = hash2(i, 1.3) * 256;
    const cy = hash2(i, 7.9) * 256;
    const rx = 20 + hash2(i, 2.7) * 32;
    const ry = 10 + hash2(i, 4.1) * 18;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, hash2(i, 9.2) * Math.PI, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  for (let y = 24; y < 256; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(64, y - 14, 192, y + 14, 256, y);
    ctx.stroke();
  }
  return c;
}

function makeBoostTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#182436';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#38e8ff';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);

  for (let y = 22; y < 120; y += 34) {
    ctx.strokeStyle = y < 50 ? '#aef8ff' : '#22d3ee';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(26, y + 20);
    ctx.lineTo(64, y);
    ctx.lineTo(102, y + 20);
    ctx.stroke();
  }
  return c;
}

function makeRepairTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#162922';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(48, 22, 32, 84);
  ctx.fillRect(22, 48, 84, 32);
  ctx.strokeStyle = '#bbf7d0';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 22, 32, 84);
  return c;
}

function makeSlabSideTexture() {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#5a6270');
  g.addColorStop(0.25, '#3b4250');
  g.addColorStop(1, '#1d222c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);

  // Subtle hazard stripe trim on top edge
  for (let x = -32; x < 288; x += 32) {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 16, 0); ctx.lineTo(x + 6, 16); ctx.lineTo(x - 10, 16);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 16, 256, 4);
  return c;
}

function makeCrateIcons() {
  // Returns a map of powerupId -> canvas texture
  const defs = {
    health:  { bg: '#0c2e1c', rim: '#4ade80', sym: '✚', col: '#86efac' },
    armor:   { bg: '#0b263d', rim: '#38bdf8', sym: '🛡', col: '#bae6fd' },
    mystery: { bg: '#261142', rim: '#ffd166', sym: '?', col: '#fde047' },
    star:    { bg: '#2b1e08', rim: '#ffd166', sym: '★', col: '#ffe082' },
    shield:  { bg: '#0c2736', rim: '#38e8ff', sym: '🛡', col: '#a5f3fc' },
    freeze:  { bg: '#10243f', rim: '#60a5fa', sym: '❄', col: '#dbeafe' },
    fortress:{ bg: '#26292f', rim: '#cbd5e1', sym: '⛨', col: '#f8fafc' },
    nuke:    { bg: '#3b1111', rim: '#ff5252', sym: '✸', col: '#ff8a80' },
    life:    { bg: '#0e2e1d', rim: '#4ade80', sym: '✚', col: '#86efac' },
    triple:  { bg: '#341e09', rim: '#fb923c', sym: '⫶', col: '#fed7aa' },
    laser:   { bg: '#2a0f3b', rim: '#e879f9', sym: '⚡', col: '#f5d0fe' },
    missile: { bg: '#381919', rim: '#f87171', sym: '▲', col: '#fecaca' },
    turbo:   { bg: '#331c06', rim: '#facc15', sym: '»', col: '#fef08a' },
    drone:   { bg: '#0a2b2b', rim: '#2dd4bf', sym: '◈', col: '#99f6e4' },
    hover:   { bg: '#181e3f', rim: '#818cf8', sym: '≈', col: '#c7d2fe' }
  };

  const out = {};
  for (const [k, d] of Object.entries(defs)) {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = d.bg;
    ctx.fillRect(0, 0, 128, 128);

    const rg = ctx.createRadialGradient(64, 64, 10, 64, 64, 70);
    rg.addColorStop(0, d.rim + '55');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = d.rim;
    ctx.lineWidth = 10;
    ctx.strokeRect(7, 7, 114, 114);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 96, 96);

    ctx.fillStyle = d.col;
    ctx.font = 'bold 62px "Segoe UI Symbol", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = d.rim;
    ctx.shadowBlur = 14;
    ctx.fillText(d.sym, 64, 68);
    out[k] = c;
  }
  return out;
}

function makeWeaponIcons() {
  const defs = {
    spread:  { bg: '#2b1608', rim: '#fb923c', sym: '🔱' },
    laser:   { bg: '#270d38', rim: '#e879f9', sym: '⚡' },
    missile: { bg: '#331114', rim: '#f87171', sym: '🚀' },
    mortar:  { bg: '#2e2208', rim: '#facc15', sym: '💣' },
    flame:   { bg: '#331407', rim: '#ff6b35', sym: '🔥' },
    cryo:    { bg: '#092638', rim: '#38e8ff', sym: '❄' },
    tesla:   { bg: '#1d123b', rim: '#a78bfa', sym: '🌩' },
    mines:   { bg: '#0c2b1a', rim: '#4ade80', sym: '◎' }
  };
  const out = {};
  for (const [k, d] of Object.entries(defs)) {
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = d.bg;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = d.rim;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 116, 116);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.sym, 64, 66);
    out[k] = c;
  }
  return out;
}

function makeGlowTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}
