// Crisp bespoke SVG weapon emblems for Arsenal Dock, Hangar Loadout & 1st-Person Cockpit!

const SVGS = {
  spread: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 12h7" stroke="#ffd166" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M11 12l8-6M11 12h9M11 12l8 6" stroke="#fb923c" stroke-width="2.1" stroke-linecap="round"/>
    <circle cx="19" cy="6" r="2" fill="#fff3c4"/><circle cx="20" cy="12" r="2" fill="#fff3c4"/><circle cx="19" cy="18" r="2" fill="#fff3c4"/>
  </svg>`,
  laser: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="9" width="7" height="6" rx="1.2" fill="#a855f7" stroke="#f5d0fe" stroke-width="1.2"/>
    <path d="M9 12h13" stroke="#e879f9" stroke-width="4" stroke-linecap="round" opacity="0.55"/>
    <path d="M9 12h13" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M18 7l4 5-4 5" stroke="#f0abfc" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  missile: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 18L16 8c2-2 4-4 5-5-1 1-3 3-5 5l-10 10z" fill="#f87171"/>
    <path d="M13 5l6 6-3 3-6-6 3-3z" fill="#fca5a5" stroke="#7f1d1d" stroke-width="1"/>
    <path d="M16 4l4-1-1 4z" fill="#ffffff"/>
    <path d="M4 20l3-1-2-2-1 3z" fill="#facc15"/>
    <path d="M8 10L4 11l2 3M14 16l-1 4-3-2" stroke="#ef4444" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  mortar: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="11" cy="14" r="7" fill="#334155" stroke="#facc15" stroke-width="1.6"/>
    <circle cx="9" cy="12" r="2" fill="#94a3b8" opacity="0.7"/>
    <path d="M15 8l3-3" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>
    <path d="M19 2v3M22 5h-3M20.5 3.5l1.5-1.5" stroke="#fb923c" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="19" cy="4.5" r="1.6" fill="#fef08a"/>
  </svg>`,
  flame: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2c2 4 6 6.5 6 11a6 6 0 11-12 0c0-3 1.8-5.2 3.2-6.8-.2 2 .8 3 1.8 3C11 6.5 11.4 4 12 2z" fill="#ff6b35" stroke="#fed7aa" stroke-width="1.2"/>
    <path d="M12 10c1.4 2.2 3 3.4 3 5.5a3 3 0 11-6 0c0-1.8 1.2-3.4 3-5.5z" fill="#fef08a"/>
  </svg>`,
  cryo: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" stroke="#38e8ff" stroke-width="2" stroke-linecap="round"/>
    <path d="M12 5l2.2 2.2M12 5L9.8 7.2M12 19l2.2-2.2M12 19l-2.2-2.2" stroke="#e0f2fe" stroke-width="1.5" stroke-linecap="round"/>
    <circle cx="12" cy="12" r="2.6" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.2"/>
  </svg>`,
  tesla: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M13 2L4.5 13H11l-1 9 9.5-12H13l0-8z" fill="#a78bfa" stroke="#f5f3ff" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M12.5 5l-4.5 7h4l-.5 5.5" stroke="#38e8ff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  mines: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="7" fill="#1e293b" stroke="#4ade80" stroke-width="1.8"/>
    <circle cx="12" cy="12" r="2.8" fill="#ef4444"/>
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" stroke="#86efac" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`
};

export function getWeaponSvg(id, size = 22) {
  const s = SVGS[id] || SVGS.spread;
  return s.replace('<svg ', `<svg width="${size}" height="${size}" style="display:block;flex-shrink:0;" `);
}
