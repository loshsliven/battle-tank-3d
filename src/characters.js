// Expressive Characters, Custom SVG Radio Portraits & Reactive Humor for DEFENSE BUDGET

export const CHARACTERS = {
  pip:   { name: 'CMDR. PIP',       role: 'MOTOR POOL ROOKIE', accent: '#ffc857' },
  mags:  { name: 'LT. MAGS',        role: 'CO-OP SPECIALIST',  accent: '#38e8ff' },
  brick: { name: 'COMMANDANT BRICK',role: 'ROGUE SCRAP AI',    accent: '#ff6b57' }
};

// Crisp stylized vector SVG portraits with expressive moods!
export function getPortraitSvg(who = 'pip', mood = 'neutral', bossHex = '#e04f3e') {
  if (who === 'brick') {
    const eyes = mood === 'alarmed'
      ? '<rect x="18" y="25" width="9" height="4" fill="#fff"/><rect x="37" y="25" width="9" height="4" fill="#fff"/>'
      : mood === 'smug'
        ? '<polygon points="18,24 28,28 18,30" fill="#ffe082"/><polygon points="46,24 36,28 46,30" fill="#ffe082"/>'
        : '<rect x="19" y="24" width="8" height="8" rx="1" fill="#ffd166"/><rect x="37" y="24" width="8" height="8" rx="1" fill="#ffd166"/>';
    const mouth = mood === 'alarmed'
      ? '<rect x="22" y="39" width="20" height="7" rx="2" fill="#2b0a08"/><line x1="22" y1="42.5" x2="42" y2="42.5" stroke="#ff9c6e" stroke-width="1.5"/>'
      : '<rect x="20" y="40" width="24" height="4" rx="1" fill="#ffd166"/>';
    return `<svg viewBox="0 0 64 64" width="54" height="54" xmlns="http://www.w3.org/2000/svg">
      <rect width="64" height="64" rx="10" fill="#241010"/>
      <line x1="32" y1="4" x2="32" y2="14" stroke="#ffd166" stroke-width="3"/>
      <circle cx="32" cy="5" r="3.5" fill="#ff4d4f"/>
      <rect x="10" y="13" width="44" height="39" rx="5" fill="#b83b2a" stroke="#ff8a65" stroke-width="2.5"/>
      <rect x="14" y="18" width="36" height="30" rx="3" fill="#1e0d0c"/>
      ${eyes}${mouth}
      <rect x="14" y="54" width="36" height="7" rx="2" fill="#54221b"/>
    </svg>`;
  }

  if (who === 'boss') {
    const visor = mood === 'enraged' ? '#ff3d3d' : '#ffd166';
    return `<svg viewBox="0 0 64 64" width="54" height="54" xmlns="http://www.w3.org/2000/svg">
      <rect width="64" height="64" rx="10" fill="#1c1118"/>
      <polygon points="8,24 18,12 46,12 56,24 52,54 12,54" fill="${bossHex}" stroke="#ffd166" stroke-width="2.2"/>
      <rect x="15" y="24" width="34" height="12" rx="3" fill="#111"/>
      <rect x="18" y="27" width="11" height="5" rx="1" fill="${visor}"/>
      <rect x="35" y="27" width="11" height="5" rx="1" fill="${visor}"/>
      <path d="M20 45 L44 45" stroke="#111" stroke-width="4" stroke-linecap="round"/>
      <path d="M23 45 L26 42 M30 45 L33 42 M37 45 L40 42" stroke="#ffd166" stroke-width="2"/>
      <rect x="27" y="7" width="10" height="7" rx="2" fill="#ffd166"/>
    </svg>`;
  }

  // Pip (P1 — amber helmet & aviator goggles) or Mags (P2 — cyan visor & headset)
  const isMags = who === 'mags';
  const helm = isMags ? '#0284c7' : '#d98218';
  const trim = isMags ? '#38e8ff' : '#ffd166';
  const skin = isMags ? '#f1c29b' : '#f4cca4';

  let eyes = '<circle cx="25" cy="34" r="2.6" fill="#1a120a"/><circle cx="39" cy="34" r="2.6" fill="#1a120a"/>';
  let mouth = '<path d="M26 44 Q32 47 38 44" fill="none" stroke="#3a2010" stroke-width="2.4" stroke-linecap="round"/>';
  let badge = '';

  if (mood === 'smug') {
    eyes = '<path d="M21 34 L29 33" stroke="#1a120a" stroke-width="2.6" stroke-linecap="round"/><path d="M35 33 L43 34" stroke="#1a120a" stroke-width="2.6" stroke-linecap="round"/>';
    mouth = '<path d="M26 44 Q34 49 41 42" fill="none" stroke="#3a2010" stroke-width="2.5" stroke-linecap="round"/>';
    badge = '<text x="46" y="18" font-size="13" fill="#ffd166">★</text>';
  } else if (mood === 'alarmed') {
    eyes = '<circle cx="25" cy="33" r="4" fill="#fff" stroke="#1a120a" stroke-width="1.5"/><circle cx="25" cy="33" r="1.6" fill="#1a120a"/><circle cx="39" cy="33" r="4" fill="#fff" stroke="#1a120a" stroke-width="1.5"/><circle cx="39" cy="33" r="1.6" fill="#1a120a"/>';
    mouth = '<ellipse cx="32" cy="45" rx="5.5" ry="4" fill="#5e1b18"/>';
    badge = '<text x="47" y="20" font-size="15" font-weight="900" fill="#ff5252">!</text>';
  } else if (mood === 'cheering') {
    eyes = '<path d="M21 35 Q25 30 29 35" fill="none" stroke="#1a120a" stroke-width="2.5" stroke-linecap="round"/><path d="M35 35 Q39 30 43 35" fill="none" stroke="#1a120a" stroke-width="2.5" stroke-linecap="round"/>';
    mouth = '<path d="M24 42 Q32 52 40 42 Z" fill="#8c2320" stroke="#3a2010" stroke-width="1.8"/>';
    badge = '<text x="46" y="18" font-size="13" fill="#4ade80">✦</text>';
  }

  return `<svg viewBox="0 0 64 64" width="54" height="54" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="10" fill="${isMags ? '#0c2030' : '#241a0d'}"/>
    <!-- Shoulders -->
    <rect x="12" y="50" width="40" height="14" rx="6" fill="${helm}"/>
    <!-- Face -->
    <rect x="18" y="24" width="28" height="27" rx="10" fill="${skin}"/>
    <!-- Helmet dome -->
    <path d="M13 28 Q13 9 32 9 Q51 9 51 28 L49 30 L15 30 Z" fill="${helm}" stroke="${trim}" stroke-width="2.2"/>
    <!-- Goggles / Visor -->
    <rect x="16" y="17" width="13" height="9" rx="4" fill="#1e293b" stroke="${trim}" stroke-width="2"/>
    <rect x="35" y="17" width="13" height="9" rx="4" fill="#1e293b" stroke="${trim}" stroke-width="2"/>
    <rect x="29" y="20" width="6" height="3" fill="${trim}"/>
    <circle cx="21" cy="20" r="2" fill="rgba(255,255,255,0.45)"/>
    <circle cx="40" cy="20" r="2" fill="rgba(255,255,255,0.45)"/>
    <!-- Radio mic boom -->
    <path d="M46 34 Q46 47 36 47" fill="none" stroke="#94a3b8" stroke-width="2.2"/>
    <circle cx="35" cy="47" r="2.2" fill="#e2e8f0"/>
    ${eyes}${mouth}${badge}
  </svg>`;
}

export const QUIPS = {
  deploy: [
    { who: 'pip', mood: 'smug', text: 'Eagle statue located. Attempting to look official.' },
    { who: 'pip', mood: 'cheering', text: 'Coffee loaded. Cannon loaded. Let’s spend wisely!' },
    { who: 'mags', mood: 'smug', text: 'Shotgun on the right flank, rookie!' }
  ],
  combo: [
    { who: 'pip', mood: 'smug', text: 'Put that on the quarterly report!' },
    { who: 'pip', mood: 'cheering', text: 'Budget 100% justified!' },
    { who: 'mags', mood: 'smug', text: 'Taxpayer dollars working overtime!' }
  ],
  lowHp: [
    { who: 'pip', mood: 'alarmed', text: 'Duct tape holding... mostly!' },
    { who: 'pip', mood: 'alarmed', text: 'Requesting emergency coffee!' },
    { who: 'pip', mood: 'alarmed', text: 'Remind me to buy Hull Plating!' }
  ],
  hqDanger: [
    { who: 'pip', mood: 'alarmed', text: 'HEY! That’s a heritage monument!' },
    { who: 'pip', mood: 'alarmed', text: 'Protect the golden tax write-off!' },
    { who: 'brick', mood: 'smug', text: 'Nice Eagle statue. Mine now!' }
  ],
  crate: [
    { who: 'pip', mood: 'smug', text: 'Audit complete. Found loose change!' },
    { who: 'pip', mood: 'cheering', text: 'Unclaimed procurement surplus!' }
  ],
  upgrade: [
    { who: 'pip', mood: 'cheering', text: 'Wait till Congress sees this cannon!' },
    { who: 'pip', mood: 'smug', text: 'Definitely street legal. Probably.' }
  ],
  bossIntro: [
    { who: 'boss', mood: 'neutral', text: 'My rims cost more than your whole sector!' },
    { who: 'boss', mood: 'neutral', text: 'Form 1040-BOOM approved!' },
    { who: 'brick', mood: 'smug', text: 'Send out the expensive one!' }
  ],
  bossPhase2: [
    { who: 'boss', mood: 'enraged', text: 'OVERTIME AUTHORIZED!' },
    { who: 'boss', mood: 'enraged', text: 'You scratched the leased paint!' }
  ],
  victory: [
    { who: 'pip', mood: 'cheering', text: 'Invoices stamped! Eagle is safe!' },
    { who: 'mags', mood: 'cheering', text: 'Tell the auditors we kept the receipts!' }
  ]
};

export function pickQuip(eventKey, allowMags = false) {
  const list = QUIPS[eventKey];
  if (!list || list.length === 0) return null;
  const filtered = allowMags ? list : list.filter(q => q.who !== 'mags');
  const pool = filtered.length ? filtered : list;
  return pool[Math.floor(Math.random() * pool.length)];
}
