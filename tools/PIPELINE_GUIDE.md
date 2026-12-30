# DEFENSE BUDGET — Zero-Extra-Cost 3D Pipeline Guide (Google AI Pro + Blender MCP)

Everything in this pipeline costs **$0 extra** beyond your existing **Google AI Pro** subscription!

## What's Already Built For You
- **Nano Banana 3D Reference Sheets** (`assets/art/refs/`):
  - `hero_gold_tank_ref.png` — Golden twin-cannon tank + Tactical Duck (pure white bg)
  - `arctic_boss_ref.png` — *Frost Titan* cryo boss tank (pure white bg)
  - `sniper_tank_ref.png` — Cobalt long-rail sniper tank (pure white bg)
- **Colab GPU Notebook:** `tools/colab_trellis_to_glb.ipynb` (runs **Microsoft TRELLIS**, MIT-licensed, commercial-safe for Steam!)
- **Blender Optimizer / Splitter:** `tools/blender_optimize_split.py`

---

## Step 1 — Generate Sculpted PBR `.glb` Models in Google Colab (Pro GPU)
Your **Google AI Pro** plan includes **200 Colab compute units/month** (plenty for dozens of tanks on **L4 24 GB** or **A100**!).

1. Go to [colab.research.google.com](https://colab.research.google.com) → **Upload notebook** → pick:
   `/home/loshkotel/.gemini/antigravity/scratch/battle-tank-3d/tools/colab_trellis_to_glb.ipynb`
2. Select **Runtime → Change runtime type → `L4 GPU`** *(or `A100 GPU`)*.
3. Run Cells **1 → 5**.
4. In Cell **4**, upload the PNGs from `assets/art/refs/` (`hero_gold_tank_ref.png`, `arctic_boss_ref.png`, `sniper_tank_ref.png`).
5. Cell **5** saves each `.glb` to `MyDrive/defense-budget-models/` **and** downloads it to your PC!

*(Optional automation from terminal/Antigravity once `uv` is installed:)*
```bash
uv tool install google-colab-cli
agy plugin install https://github.com/googlecolab/google-colab-cli
```

---

## Step 2 — Install Free Local Blender + `blender-mcp` (One-Time Setup)
Your machine has **24 CPU cores & 31 GB RAM** — Blender will run great locally!

```bash
# 1. Install Blender & uv (free, open source)
sudo apt update && sudo apt install -y blender
curl -LsSf https://astral.sh/uv/install.sh | sh
```

### Option A: Headless 1-Command Optimization (Fastest)
Optimize, center, ground, orient, decimate to 12,000 tris, and optionally split `Hull` + `Turret`:
```bash
blender --background --python tools/blender_optimize_split.py -- \
  --input ~/Downloads/hero_gold_tank.glb \
  --output assets/models/hero_gold_tank.glb \
  --target-tris 12000 \
  --yaw-deg 0 \
  --split-turret \
  --turret-height-ratio 0.56
```

### Option B: Live `blender-mcp` Inside Antigravity
Add this to `~/.gemini/config/mcp_config.json` (merge if other servers exist):
```json
{
  "mcpServers": {
    "blender": {
      "command": "uvx",
      "args": ["blender-mcp"]
    }
  }
}
```
Then inside Blender: install the `blender-mcp` add-on (`Edit → Preferences → Add-ons`), press **`N`** in the 3D Viewport → **MCP** tab → click **Connect / Start Server**, and restart Antigravity.

---

## Step 3 — Drop Into Game & Monitor
1. Save final `.glb` files to `/home/loshkotel/.gemini/antigravity/scratch/battle-tank-3d/assets/models/`.
2. Open **http://localhost:4173/assets.html** → click **`3D MODELS`** → verify **`LOADED`**.
3. Tell Antigravity **"wire in my new Colab/Blender `.glb` models"** and we'll hook them directly into the Hangar & Boss roster (including independent rotating `Hull` + `Turret` nodes!).
