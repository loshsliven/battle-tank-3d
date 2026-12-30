// Standalone In-Game 17×17 Map Editor (Steam Workshop Prototype)
// Paint tiles, choose Biome Theme & Boss, Save/Load locally, Export/Import JSON, & Play instantly!

import { GRID_SIZE, THEMES, STAGES } from './levels.js?v=39';

const CUSTOM_KEY = 'db3d_custom_map_v1';

const PALETTE = [
  { ch: '.', label: 'Empty',    col: '#3a4638' },
  { ch: 'B', label: 'Brick',    col: '#c85a36' },
  { ch: 'C', label: 'Concrete', col: '#9e958a' },
  { ch: 'S', label: 'Steel',    col: '#7f8ea0' },
  { ch: 'F', label: 'Forest',   col: '#2f8a42' },
  { ch: 'W', label: 'Water',    col: '#1e88e5' },
  { ch: 'H', label: 'Bridge',   col: '#b39570' },
  { ch: 'I', label: 'Ice',      col: '#7cd4f5' },
  { ch: 'X', label: 'Barrel',   col: '#e53935' },
  { ch: '+', label: 'Repair',   col: '#4ade80' },
  { ch: 'D', label: 'Crate',    col: '#d99b26' }
];

export class MapEditor {
  constructor(overlayEl, onPlayCustom) {
    this.el = overlayEl;
    this.onPlayCustom = onPlayCustom;
    this.brush = 'B';
    this.painting = false;
    this.theme = 'fortress';
    this.bossStageIdx = 0;
    this.grid = this._defaultGrid();
    this._loadSaved();
    this._buildUI();
  }

  _defaultGrid() {
    const g = STAGES[0].grid.map(row => row.split(''));
    return g;
  }

  _loadSaved() {
    try {
      const raw = localStorage.getItem(CUSTOM_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (Array.isArray(d.grid) && d.grid.length === GRID_SIZE) {
        this.grid = d.grid.map(r => r.split(''));
        if (d.theme && THEMES[d.theme]) this.theme = d.theme;
        if (typeof d.bossStageIdx === 'number') this.bossStageIdx = d.bossStageIdx;
      }
    } catch {
      // ignore invalid saved data
    }
  }

  _exportObj() {
    return {
      name: 'CUSTOM MAP',
      theme: this.theme,
      bossStageIdx: this.bossStageIdx,
      boss: STAGES[this.bossStageIdx % STAGES.length].boss,
      grid: this.grid.map(r => r.join('')),
      enemies: ['scout', 'fast', 'shielder', 'sniper', 'heavy', 'engineer', 'mortar', 'fast', 'heavy', 'shielder']
    };
  }

  _saveLocal(msgEl) {
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(this._exportObj()));
      if (msgEl) msgEl.textContent = 'Saved locally!';
    } catch {
      if (msgEl) msgEl.textContent = 'Save failed.';
    }
  }

  _buildUI() {
    const paletteHtml = PALETTE.map(p =>
      `<button type="button" class="ed-brush${p.ch === this.brush ? ' active' : ''}" data-ch="${p.ch}">
        <span class="ed-swatch" style="background:${p.col}"></span>${p.label}
      </button>`
    ).join('');

    const themeOpts = Object.entries(THEMES).map(([id, t]) =>
      `<option value="${id}"${id === this.theme ? ' selected' : ''}>${t.name}</option>`
    ).join('');

    const bossOpts = STAGES.map((s, idx) =>
      `<option value="${idx}"${idx === this.bossStageIdx ? ' selected' : ''}>${s.boss.name}</option>`
    ).join('');

    this.el.innerHTML = `
      <div class="help-card editor-card">
        <div class="help-header">
          <div>
            <div class="eyebrow left">STEAM WORKSHOP PROTOTYPE</div>
            <h2 class="help-title">17×17 MAP EDITOR</h2>
          </div>
          <button id="ed-close" class="icon-btn close-btn" type="button">✕</button>
        </div>

        <div class="ed-layout">
          <div class="ed-grid-wrap">
            <div id="ed-grid" class="ed-grid"></div>
          </div>

          <div class="ed-sidebar">
            <div class="ed-sec-title">BRUSH PALETTE</div>
            <div id="ed-palette" class="ed-palette">${paletteHtml}</div>

            <div class="ed-sec-title" style="margin-top:10px;">BIOME &amp; BOSS</div>
            <select id="ed-theme" class="opt-select">${themeOpts}</select>
            <select id="ed-boss" class="opt-select" style="margin-top:6px;">${bossOpts}</select>

            <div class="ed-status" id="ed-status">Click or drag to paint tiles.</div>

            <div class="ed-actions">
              <button id="ed-play" class="btn-primary small" type="button">▶ PLAY MAP</button>
              <button id="ed-save" class="btn-secondary small" type="button">💾 SAVE</button>
              <button id="ed-clear" class="btn-ghost small" type="button">CLEAR</button>
              <button id="ed-export" class="btn-ghost small" type="button">EXPORT JSON</button>
              <button id="ed-import" class="btn-ghost small" type="button">IMPORT JSON</button>
              <input id="ed-file" type="file" accept=".json" class="hidden" />
            </div>
          </div>
        </div>
      </div>
    `;

    this.gridEl = this.el.querySelector('#ed-grid');
    this.statusEl = this.el.querySelector('#ed-status');
    this._renderCells();

    window.addEventListener('mouseup', () => { this.painting = false; });

    this.el.querySelector('#ed-close').addEventListener('click', () => this.close());
    this.el.querySelector('#ed-theme').addEventListener('change', (e) => { this.theme = e.target.value; });
    this.el.querySelector('#ed-boss').addEventListener('change', (e) => { this.bossStageIdx = Number(e.target.value); });

    this.el.querySelectorAll('.ed-brush').forEach(btn => {
      btn.addEventListener('click', () => {
        this.brush = btn.dataset.ch;
        this.el.querySelectorAll('.ed-brush').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    this.el.querySelector('#ed-save').addEventListener('click', () => this._saveLocal(this.statusEl));
    this.el.querySelector('#ed-clear').addEventListener('click', () => {
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          this.grid[r][c] = '.';
        }
      }
      this._enforceProtected();
      this._renderCells();
      this.statusEl.textContent = 'Arena cleared (HQ preserved).';
    });

    this.el.querySelector('#ed-play').addEventListener('click', () => {
      this._enforceProtected();
      this._saveLocal(this.statusEl);
      this.close();
      this.onPlayCustom(this._exportObj());
    });

    this.el.querySelector('#ed-export').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(this._exportObj(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'defense-budget-map.json';
      a.click();
      URL.revokeObjectURL(url);
      this.statusEl.textContent = 'Exported JSON!';
    });

    const fileInput = this.el.querySelector('#ed-file');
    this.el.querySelector('#ed-import').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      const f = fileInput.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const obj = JSON.parse(String(rd.result));
          if (!Array.isArray(obj.grid) || obj.grid.length !== GRID_SIZE) throw new Error('Invalid size');
          this.grid = obj.grid.map(row => row.split('').slice(0, GRID_SIZE));
          if (obj.theme && THEMES[obj.theme]) {
            this.theme = obj.theme;
            this.el.querySelector('#ed-theme').value = this.theme;
          }
          this._enforceProtected();
          this._renderCells();
          this.statusEl.textContent = 'Imported custom map!';
        } catch {
          this.statusEl.textContent = 'Invalid JSON map file.';
        }
      };
      rd.readAsText(f);
    });
  }

  _enforceProtected() {
    this.grid[16][8] = 'E';
    this.grid[16][6] = '.';
    this.grid[16][10] = '.';
    this.grid[0][0] = '.';
    this.grid[0][8] = '.';
    this.grid[0][16] = '.';
  }

  _cellColor(ch) {
    if (ch === 'E') return '#ffd166';
    const p = PALETTE.find(x => x.ch === ch);
    return p ? p.col : '#3a4638';
  }

  _renderCells() {
    this._enforceProtected();
    this.gridEl.innerHTML = '';
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const ch = this.grid[r][c];
        const cell = document.createElement('div');
        cell.className = 'ed-cell';
        cell.style.background = this._cellColor(ch);
        if (ch === 'E') cell.textContent = '★';
        else if (ch === 'X') cell.textContent = '!';
        else if (ch === '+') cell.textContent = '+';
        else if (ch === 'D') cell.textContent = '□';
        const paint = () => {
          if ((r === 16 && (c === 8 || c === 6 || c === 10)) || (r === 0 && (c === 0 || c === 8 || c === 16))) return;
          this.grid[r][c] = this.brush;
          cell.style.background = this._cellColor(this.brush);
          cell.textContent = this.brush === 'X' ? '!' : this.brush === '+' ? '+' : this.brush === 'D' ? '□' : '';
        };
        cell.addEventListener('mousedown', (e) => {
          e.preventDefault();
          this.painting = true;
          paint();
        });
        cell.addEventListener('mouseenter', () => {
          if (this.painting) paint();
        });
        this.gridEl.appendChild(cell);
      }
    }
  }

  open() {
    this.el.classList.remove('hidden');
  }

  close() {
    this.painting = false;
    this.el.classList.add('hidden');
  }
}
