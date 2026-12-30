// Procedural 3D Geometry Builders for Defense Budget

function makeBuilder() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  function pushVert(x, y, z, nx, ny, nz, u, v) {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    uvs.push(u, v);
    return idx;
  }

  function addQuad(a, b, c, d, nx, ny, nz, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const i0 = pushVert(a[0], a[1], a[2], nx, ny, nz, u0, v0);
    const i1 = pushVert(b[0], b[1], b[2], nx, ny, nz, u1, v0);
    const i2 = pushVert(c[0], c[1], c[2], nx, ny, nz, u1, v1);
    const i3 = pushVert(d[0], d[1], d[2], nx, ny, nz, u0, v1);
    indices.push(i0, i1, i2, i0, i2, i3);
  }

  function addBox(cx, cy, cz, w, h, d, uvScaleX = 1, uvScaleY = 1) {
    const hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
    // +Z front
    addQuad([cx - hw, cy - hh, cz + hd], [cx + hw, cy - hh, cz + hd], [cx + hw, cy + hh, cz + hd], [cx - hw, cy + hh, cz + hd], 0, 0, 1, 0, 0, uvScaleX, uvScaleY);
    // -Z back
    addQuad([cx + hw, cy - hh, cz - hd], [cx - hw, cy - hh, cz - hd], [cx - hw, cy + hh, cz - hd], [cx + hw, cy + hh, cz - hd], 0, 0, -1, 0, 0, uvScaleX, uvScaleY);
    // +X right
    addQuad([cx + hw, cy - hh, cz + hd], [cx + hw, cy - hh, cz - hd], [cx + hw, cy + hh, cz - hd], [cx + hw, cy + hh, cz + hd], 1, 0, 0, 0, 0, uvScaleX, uvScaleY);
    // -X left
    addQuad([cx - hw, cy - hh, cz - hd], [cx - hw, cy - hh, cz + hd], [cx - hw, cy + hh, cz + hd], [cx - hw, cy + hh, cz - hd], -1, 0, 0, 0, 0, uvScaleX, uvScaleY);
    // +Y top
    addQuad([cx - hw, cy + hh, cz + hd], [cx + hw, cy + hh, cz + hd], [cx + hw, cy + hh, cz - hd], [cx - hw, cy + hh, cz - hd], 0, 1, 0, 0, 0, uvScaleX, uvScaleY);
    // -Y bottom
    addQuad([cx - hw, cy - hh, cz - hd], [cx + hw, cy - hh, cz - hd], [cx + hw, cy - hh, cz + hd], [cx - hw, cy - hh, cz + hd], 0, -1, 0, 0, 0, uvScaleX, uvScaleY);
  }

  function addCylinder(cx, cy, cz, rTop, rBot, h, segs = 14, axis = 'y') {
    const hh = h * 0.5;
    const baseIdx = positions.length / 3;
    const slope = (rBot - rTop) / h;

    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const u = i / segs;

      const addPt = (r, yy, v) => {
        const nl = Math.hypot(ca, slope, sa) || 1;
        if (axis === 'y') {
          pushVert(cx + ca * r, cy + yy, cz + sa * r, ca / nl, slope / nl, sa / nl, u, v);
        } else if (axis === 'x') {
          pushVert(cx + yy, cy + ca * r, cz + sa * r, slope / nl, ca / nl, sa / nl, u, v);
        } else {
          // aligned along Z
          pushVert(cx + ca * r, cy + sa * r, cz + yy, ca / nl, sa / nl, slope / nl, u, v);
        }
      };
      addPt(rBot, -hh, 0);
      addPt(rTop, hh, 1);
    }
    for (let i = 0; i < segs; i++) {
      const i0 = baseIdx + i * 2;
      if (axis === 'y') {
        indices.push(i0, i0 + 3, i0 + 2, i0, i0 + 1, i0 + 3);
      } else {
        indices.push(i0, i0 + 2, i0 + 3, i0, i0 + 3, i0 + 1);
      }
    }
    // Caps
    const addCap = (r, yy, dir) => {
      if (r <= 0.001) return;
      const cIdx = axis === 'y'
        ? pushVert(cx, cy + yy, cz, 0, dir, 0, 0.5, 0.5)
        : axis === 'x'
          ? pushVert(cx + yy, cy, cz, dir, 0, 0, 0.5, 0.5)
          : pushVert(cx, cy, cz + yy, 0, 0, dir, 0.5, 0.5);
      const ringStart = positions.length / 3;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        if (axis === 'y') {
          pushVert(cx + ca * r, cy + yy, cz + sa * r, 0, dir, 0, ca * 0.5 + 0.5, sa * 0.5 + 0.5);
        } else if (axis === 'x') {
          pushVert(cx + yy, cy + ca * r, cz + sa * r, dir, 0, 0, ca * 0.5 + 0.5, sa * 0.5 + 0.5);
        } else {
          pushVert(cx + ca * r, cy + sa * r, cz + yy, 0, 0, dir, ca * 0.5 + 0.5, sa * 0.5 + 0.5);
        }
      }
      for (let i = 0; i < segs; i++) {
        if ((axis === 'y' && dir > 0) || (axis === 'x' && dir < 0) || (axis === 'z' && dir > 0)) {
          indices.push(cIdx, ringStart + i + 1, ringStart + i);
        } else {
          indices.push(cIdx, ringStart + i, ringStart + i + 1);
        }
      }
    };
    addCap(rTop, hh, 1);
    addCap(rBot, -hh, -1);
  }

  function addSphere(cx, cy, cz, r, latSeg = 10, lonSeg = 16, yScale = 1, hemi = false) {
    const start = positions.length / 3;
    const maxTheta = hemi ? Math.PI * 0.5 : Math.PI;
    for (let lat = 0; lat <= latSeg; lat++) {
      const th = (lat / latSeg) * maxTheta;
      const st = Math.sin(th), ct = Math.cos(th);
      for (let lon = 0; lon <= lonSeg; lon++) {
        const ph = (lon / lonSeg) * Math.PI * 2;
        const sp = Math.sin(ph), cp = Math.cos(ph);
        const nx = st * cp, ny = ct, nz = st * sp;
        pushVert(cx + nx * r, cy + ny * r * yScale, cz + nz * r, nx, ny / yScale, nz, lon / lonSeg, lat / latSeg);
      }
    }
    const stride = lonSeg + 1;
    for (let lat = 0; lat < latSeg; lat++) {
      for (let lon = 0; lon < lonSeg; lon++) {
        const a = start + lat * stride + lon;
        const b = a + stride;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }

  function addTorus(cx, cy, cz, majorR, minorR, majorSeg = 24, minorSeg = 10, axis = 'y') {
    const start = positions.length / 3;
    for (let i = 0; i <= majorSeg; i++) {
      const u = (i / majorSeg) * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= minorSeg; j++) {
        const v = (j / minorSeg) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const rr = majorR + minorR * cv;
        let x = rr * cu, y = minorR * sv, z = rr * su;
        let nx = cv * cu, ny = sv, nz = cv * su;
        if (axis === 'z') {
          const ty = y; y = z; z = ty;
          const tny = ny; ny = nz; nz = tny;
        }
        pushVert(cx + x, cy + y, cz + z, nx, ny, nz, i / majorSeg, j / minorSeg);
      }
    }
    const stride = minorSeg + 1;
    for (let i = 0; i < majorSeg; i++) {
      for (let j = 0; j < minorSeg; j++) {
        const a = start + i * stride + j;
        const b = a + stride;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }

  return { positions, normals, uvs, indices, addBox, addCylinder, addSphere, addTorus, addQuad };
}

export function registerAllModels(renderer) {
  // Unit cube
  {
    const b = makeBuilder();
    b.addBox(0, 0, 0, 1, 1, 1);
    renderer.registerMesh('box', b);
  }

  // Flat plane (XZ facing +Y)
  {
    const b = makeBuilder();
    b.addQuad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], 0, 1, 0, 0, 0, 1, 1);
    renderer.registerMesh('plane', b);
  }

  // Sloped 3D Ramp Wedge (unit 1×1 tile, rises y=0 at +Z South -> y=1 at -Z North!)
  {
    const b = makeBuilder();
    const nLen = Math.hypot(0, 1, 1);
    // Sloped top surface (facing +Y/+Z)
    b.addQuad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5], 0, 1 / nLen, 1 / nLen, 0, 0, 1, 1);
    // Back vertical cliff (-Z)
    b.addQuad([0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5], 0, 0, -1, 0, 0, 1, 1);
    // Right triangular side (+X) — degenerate quad keeps zero extra helper needed
    b.addQuad([0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 0, 0.5], 1, 0, 0, 0, 0, 1, 1);
    // Left triangular side (-X)
    b.addQuad([-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 0, 0.5], [-0.5, 1, -0.5], -1, 0, 0, 0, 0, 1, 1);
    // Bottom face (-Y)
    b.addQuad([-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], 0, -1, 0, 0, 0, 1, 1);
    renderer.registerMesh('rampWedge', b);
  }

  // Ground battlefield slab top (29 × 17 full-screen widescreen arena!)
  {
    const b = makeBuilder();
    b.addQuad([-14.5, 0, 8.5], [14.5, 0, 8.5], [14.5, 0, -8.5], [-14.5, 0, -8.5], 0, 1, 0, 0, 0, 29, 17);
    renderer.registerMesh('arenaFloor', b);
  }

  // Raised beveled pedestal slab sides (29 × 17 + border)
  {
    const b = makeBuilder();
    b.addBox(0, -0.46, 0, 29.8, 0.9, 17.8, 12, 1);
    renderer.registerMesh('arenaSlab', b);
  }

  // Beveled brick sub-block (0.5 × 0.72 × 0.5)
  {
    const b = makeBuilder();
    b.addBox(0, 0.35, 0, 0.495, 0.7, 0.495);
    b.addBox(0, 0.72, 0, 0.465, 0.05, 0.465);
    renderer.registerMesh('brickSub', b);
  }

  // Steel reinforced sub-block (0.5 × 0.8 × 0.5)
  {
    const b = makeBuilder();
    b.addBox(0, 0.39, 0, 0.498, 0.78, 0.498);
    b.addBox(0, 0.80, 0, 0.44, 0.05, 0.44);
    renderer.registerMesh('steelSub', b);
  }

  // Detailed Armored Tank Hull (sloped glacis, bow MG, tow hooks, fenders, fuel drums, twin exhausts!)
  {
    const b = makeBuilder();
    b.addBox(0, 0.27, 0, 0.56, 0.25, 0.78);
    b.addBox(0, 0.42, -0.02, 0.48, 0.1, 0.62);
    // Sloped front glacis armor plate + driver visor + bow MG stub
    b.addBox(0, 0.25, 0.41, 0.52, 0.18, 0.11);
    b.addBox(0.08, 0.36, 0.39, 0.14, 0.05, 0.06);
    b.addCylinder(-0.14, 0.30, 0.49, 0.018, 0.022, 0.14, 6, 'z');
    // Front twin tow hooks
    b.addBox(-0.18, 0.17, 0.46, 0.05, 0.05, 0.06);
    b.addBox(0.18, 0.17, 0.46, 0.05, 0.05, 0.06);
    // Rear engine deck + louvers + twin exhaust stacks + side fuel drum
    b.addBox(0, 0.45, -0.25, 0.4, 0.08, 0.22);
    b.addCylinder(-0.19, 0.54, -0.35, 0.032, 0.036, 0.26, 8, 'y');
    b.addCylinder(0.19, 0.54, -0.35, 0.032, 0.036, 0.26, 8, 'y');
    b.addCylinder(0, 0.36, -0.44, 0.07, 0.07, 0.38, 10, 'x');
    // Side fender armor skirts + stowage pouches
    b.addBox(-0.34, 0.34, 0, 0.15, 0.08, 0.88);
    b.addBox(0.34, 0.34, 0, 0.15, 0.08, 0.88);
    b.addBox(-0.35, 0.42, -0.14, 0.1, 0.08, 0.22);
    b.addBox(0.35, 0.42, -0.14, 0.1, 0.08, 0.22);
    renderer.registerMesh('tankHull', b);
  }

  // Heavy / Juggernaut Wide Brawler Hull (reinforced ERA plates + quad exhaust!)
  {
    const b = makeBuilder();
    b.addBox(0, 0.3, 0, 0.66, 0.3, 0.86);
    b.addBox(0, 0.48, -0.02, 0.56, 0.12, 0.68);
    b.addBox(0, 0.26, 0.47, 0.64, 0.2, 0.13);
    b.addBox(-0.16, 0.27, 0.54, 0.18, 0.1, 0.05);
    b.addBox(0.16, 0.27, 0.54, 0.18, 0.1, 0.05);
    b.addBox(-0.39, 0.36, 0, 0.19, 0.11, 0.94);
    b.addBox(0.39, 0.36, 0, 0.19, 0.11, 0.94);
    b.addCylinder(-0.22, 0.58, -0.38, 0.036, 0.04, 0.28, 8, 'y');
    b.addCylinder(0.22, 0.58, -0.38, 0.036, 0.04, 0.28, 8, 'y');
    b.addCylinder(0, 0.38, -0.47, 0.08, 0.08, 0.46, 10, 'x');
    renderer.registerMesh('tankHullHeavy', b);
  }

  // Fast Interceptor Wedge Hull (aero fins + twin thrusters)
  {
    const b = makeBuilder();
    b.addBox(0, 0.24, 0, 0.5, 0.2, 0.84);
    b.addBox(0, 0.35, -0.08, 0.38, 0.1, 0.54);
    b.addBox(0, 0.19, 0.45, 0.44, 0.1, 0.16);
    b.addBox(-0.2, 0.36, -0.34, 0.1, 0.15, 0.2);
    b.addBox(0.2, 0.36, -0.34, 0.1, 0.15, 0.2);
    b.addCylinder(-0.14, 0.25, -0.45, 0.055, 0.065, 0.14, 8, 'z');
    b.addCylinder(0.14, 0.25, -0.45, 0.055, 0.065, 0.14, 8, 'z');
    renderer.registerMesh('tankHullFast', b);
  }

  // Royal Gilded Fortress Hull (Nano Banana-inspired over-budget side sponsons + stacks!)
  {
    const b = makeBuilder();
    b.addBox(0, 0.29, 0, 0.62, 0.28, 0.84);
    b.addBox(0, 0.46, 0, 0.52, 0.12, 0.66);
    b.addBox(0, 0.26, 0.45, 0.58, 0.2, 0.12);
    b.addCylinder(-0.12, 0.33, 0.54, 0.02, 0.025, 0.18, 6, 'z');
    b.addBox(-0.39, 0.34, 0.02, 0.18, 0.18, 0.86);
    b.addBox(0.39, 0.34, 0.02, 0.18, 0.18, 0.86);
    // Side mini sponson cannons!
    b.addCylinder(-0.46, 0.33, 0.26, 0.025, 0.03, 0.24, 6, 'z');
    b.addCylinder(0.46, 0.33, 0.26, 0.025, 0.03, 0.24, 6, 'z');
    b.addCylinder(-0.22, 0.60, -0.34, 0.038, 0.045, 0.34, 8, 'y');
    b.addCylinder(0.22, 0.60, -0.34, 0.038, 0.045, 0.34, 8, 'y');
    b.addCylinder(0, 0.42, -0.46, 0.085, 0.085, 0.44, 10, 'x');
    renderer.registerMesh('tankHullRoyal', b);
  }

  // Tank Track Pod (textured with scrolling treads)
  {
    const b = makeBuilder();
    b.addBox(-0.34, 0.16, 0, 0.16, 0.28, 0.88, 1, 2);
    b.addBox(0.34, 0.16, 0, 0.16, 0.28, 0.88, 1, 2);
    renderer.registerMesh('tankTracks', b);
  }

  // Tank Track Wheels (subtle side bogie cylinders rolling along X axis)
  {
    const b = makeBuilder();
    for (let z = -0.3; z <= 0.31; z += 0.3) {
      b.addCylinder(-0.34, 0.12, z, 0.11, 0.11, 0.19, 10, 'x');
      b.addCylinder(0.34, 0.12, z, 0.11, 0.11, 0.19, 10, 'x');
    }
    renderer.registerMesh('tankWheels', b);
  }

  // Detailed Armored Turret (cheek armor, rear bustle rack, commander cupola, antenna!)
  {
    const b = makeBuilder();
    b.addBox(0, 0.54, -0.02, 0.44, 0.19, 0.48);
    b.addBox(0, 0.65, -0.04, 0.32, 0.08, 0.34);
    // Bustle storage rack & side cheek armor ribs
    b.addBox(0, 0.54, -0.31, 0.36, 0.14, 0.12);
    b.addBox(-0.24, 0.54, -0.02, 0.05, 0.13, 0.32);
    b.addBox(0.24, 0.54, -0.02, 0.05, 0.13, 0.32);
    // Commander cupola ring + periscope cap
    b.addCylinder(0.08, 0.70, -0.07, 0.095, 0.105, 0.06, 12, 'y');
    b.addBox(-0.08, 0.70, 0.08, 0.08, 0.045, 0.06);
    // Reinforced mantlet shield front
    b.addBox(0, 0.54, 0.24, 0.30, 0.17, 0.09);
    // Antenna whip
    b.addCylinder(-0.16, 0.86, -0.19, 0.012, 0.018, 0.38, 6, 'y');
    renderer.registerMesh('tankTurret', b);
  }

  // Cannon Barrel (single + muzzle brake, extends along +Z)
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.54, 0.48, 0.046, 0.056, 0.5, 10, 'z');
    b.addCylinder(0, 0.54, 0.74, 0.068, 0.062, 0.1, 10, 'z');
    renderer.registerMesh('tankBarrel', b);
  }

  // Twin Cannon Barrel (for Star Lv2+ or Boss!)
  {
    const b = makeBuilder();
    b.addCylinder(-0.085, 0.54, 0.5, 0.04, 0.048, 0.54, 10, 'z');
    b.addCylinder(0.085, 0.54, 0.5, 0.04, 0.048, 0.54, 10, 'z');
    b.addCylinder(-0.085, 0.54, 0.77, 0.056, 0.052, 0.09, 10, 'z');
    b.addCylinder(0.085, 0.54, 0.77, 0.056, 0.052, 0.09, 10, 'z');
    renderer.registerMesh('tankBarrelTwin', b);
  }

  // Sniper Elongated Rail Barrel
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.54, 0.62, 0.036, 0.052, 0.78, 10, 'z');
    b.addBox(0, 0.54, 0.46, 0.11, 0.09, 0.34);
    renderer.registerMesh('tankBarrelLong', b);
  }

  // Mortar Stubby Heavy Tube
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.62, 0.28, 0.11, 0.13, 0.38, 12, 'z');
    renderer.registerMesh('tankBarrelMortar', b);
  }

  // Eagle HQ Monument (iconic stepped pedestal + armored wings + crest)
  {
    const b = makeBuilder();
    // Stepped pedestal
    b.addBox(0, 0.09, 0, 0.94, 0.18, 0.94);
    b.addBox(0, 0.24, 0, 0.72, 0.14, 0.72);
    // Eagle torso
    b.addBox(0, 0.54, 0, 0.28, 0.46, 0.26);
    // Sculpted head crest
    b.addBox(0, 0.84, 0.04, 0.22, 0.18, 0.22);
    b.addBox(0, 0.84, 0.18, 0.1, 0.08, 0.14); // beak
    // Outstretched stepped armored wings
    b.addBox(-0.28, 0.6, -0.02, 0.28, 0.26, 0.14);
    b.addBox(0.28, 0.6, -0.02, 0.28, 0.26, 0.14);
    b.addBox(-0.42, 0.72, -0.02, 0.14, 0.22, 0.12);
    b.addBox(0.42, 0.72, -0.02, 0.14, 0.22, 0.12);
    // Tail feathers
    b.addBox(0, 0.35, -0.14, 0.34, 0.12, 0.12);
    renderer.registerMesh('eagleHQ', b);
  }

  // Forest canopy bush cluster (layered lush 3D spheres/cones)
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.16, 0, 0.07, 0.1, 0.32, 7, 'y');
    b.addSphere(0, 0.62, 0, 0.36, 7, 10, 0.85);
    b.addSphere(-0.24, 0.48, 0.18, 0.26, 6, 9, 0.82);
    b.addSphere(0.22, 0.52, -0.16, 0.28, 6, 9, 0.84);
    b.addSphere(0.18, 0.44, 0.24, 0.22, 6, 8, 0.8);
    b.addSphere(-0.2, 0.46, -0.22, 0.23, 6, 8, 0.8);
    renderer.registerMesh('forest', b);
  }

  // Explosive Fuel Barrel
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.34, 0, 0.27, 0.27, 0.68, 16, 'y');
    b.addTorus(0, 0.18, 0, 0.27, 0.03, 16, 6, 'y');
    b.addTorus(0, 0.5, 0, 0.27, 0.03, 16, 6, 'y');
    b.addCylinder(0, 0.69, 0, 0.06, 0.06, 0.06, 10, 'y');
    renderer.registerMesh('barrel', b);
  }

  // Sphere (shells, glows, explosions)
  {
    const b = makeBuilder();
    b.addSphere(0, 0, 0, 0.5, 10, 14, 1);
    renderer.registerMesh('sphere', b);
  }

  // Energy Shield Dome
  {
    const b = makeBuilder();
    b.addSphere(0, 0, 0, 0.72, 12, 18, 0.92, true);
    renderer.registerMesh('shieldDome', b);
  }

  // Torus ring (portals, shockwaves, power-up halos, target rings)
  {
    const b = makeBuilder();
    b.addTorus(0, 0, 0, 0.5, 0.06, 26, 8, 'y');
    renderer.registerMesh('ring', b);
  }

  // Thin vertical beacon cylinder (power-up light shaft)
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.5, 0, 0.38, 0.18, 1.0, 14, 'y');
    renderer.registerMesh('beacon', b);
  }

  // Power-up Crate
  {
    const b = makeBuilder();
    b.addBox(0, 0, 0, 0.58, 0.58, 0.58);
    renderer.registerMesh('crate', b);
  }

  // Hovering Wingman Drone
  {
    const b = makeBuilder();
    b.addCylinder(0, 0, 0, 0.22, 0.14, 0.16, 10, 'y');
    b.addTorus(0, 0, 0, 0.27, 0.04, 14, 6, 'y');
    b.addCylinder(0, 0.04, 0.2, 0.04, 0.045, 0.24, 8, 'z');
    renderer.registerMesh('drone', b);
  }

  // Corner Floodlight Tower (diorama atmosphere)
  {
    const b = makeBuilder();
    b.addBox(0, 0.12, 0, 0.65, 0.24, 0.65);
    b.addCylinder(0, 1.2, 0, 0.09, 0.14, 2.2, 8, 'y');
    b.addBox(0, 2.32, 0.12, 0.54, 0.24, 0.3);
    renderer.registerMesh('tower', b);
  }

  // Laser beam cylinder aligned along Z (unit length 1)
  {
    const b = makeBuilder();
    b.addCylinder(0, 0, 0.5, 0.12, 0.12, 1.0, 10, 'z');
    renderer.registerMesh('beam', b);
  }

  // Rocket / Missile
  {
    const b = makeBuilder();
    b.addCylinder(0, 0, 0, 0.08, 0.08, 0.42, 8, 'z');
    b.addCylinder(0, 0, 0.28, 0.01, 0.08, 0.18, 8, 'z');
    b.addBox(0, 0, -0.18, 0.28, 0.03, 0.12);
    b.addBox(0, 0, -0.18, 0.03, 0.28, 0.12);
    renderer.registerMesh('missile', b);
  }

  // ===== Visual Tank Upgrade Kits (Lv2, Lv3, Lv4) =====
  // Lv2: Reinforced side skirts + twin rear exhaust stacks + front dozer bumper
  {
    const b = makeBuilder();
    b.addBox(-0.41, 0.28, 0.0, 0.08, 0.16, 0.84);
    b.addBox(0.41, 0.28, 0.0, 0.08, 0.16, 0.84);
    b.addBox(0, 0.2, 0.47, 0.64, 0.14, 0.08);
    b.addCylinder(-0.18, 0.48, -0.36, 0.045, 0.05, 0.22, 8, 'y');
    b.addCylinder(0.18, 0.48, -0.36, 0.045, 0.05, 0.22, 8, 'y');
    renderer.registerMesh('upgradeLv2', b);
  }

  // Lv3: Turret reactive cheek armor + glowing shoulder vents + cupola radar
  {
    const b = makeBuilder();
    b.addBox(-0.27, 0.56, -0.02, 0.14, 0.2, 0.44);
    b.addBox(0.27, 0.56, -0.02, 0.14, 0.2, 0.44);
    b.addBox(0, 0.69, -0.14, 0.26, 0.08, 0.22);
    // Front angled glacis reactive plates
    b.addBox(-0.16, 0.44, 0.26, 0.18, 0.06, 0.14);
    b.addBox(0.16, 0.44, 0.26, 0.18, 0.06, 0.14);
    renderer.registerMesh('upgradeLv3', b);
  }

  // Lv4: Titan Apex glowing energy core + shoulder rocket/shield wing pods
  {
    const b = makeBuilder();
    b.addBox(-0.34, 0.62, -0.18, 0.18, 0.18, 0.34);
    b.addBox(0.34, 0.62, -0.18, 0.18, 0.18, 0.34);
    // Swept rear stabilizing fins
    b.addBox(-0.42, 0.52, -0.32, 0.12, 0.24, 0.22);
    b.addBox(0.42, 0.52, -0.32, 0.12, 0.24, 0.22);
    // Glowing dorsal crest spine
    b.addBox(0, 0.74, -0.02, 0.12, 0.08, 0.38);
    renderer.registerMesh('upgradeLv4', b);
  }

  // Glowing side core strips (for Lv3/Lv4 visual punch)
  {
    const b = makeBuilder();
    b.addBox(-0.455, 0.31, 0, 0.03, 0.07, 0.62);
    b.addBox(0.455, 0.31, 0, 0.03, 0.07, 0.62);
    b.addBox(0, 0.75, -0.02, 0.06, 0.06, 0.28);
    renderer.registerMesh('upgradeGlow', b);
  }

  // ===== New Terrain, Weapons & Boss Silhouette Models =====
  // Proximity Landmine
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.05, 0, 0.22, 0.27, 0.1, 12, 'y');
    b.addCylinder(0, 0.12, 0, 0.07, 0.09, 0.06, 8, 'y');
    renderer.registerMesh('mine', b);
  }

  // Cracked Concrete sub-block (0.5 × 0.76 × 0.5)
  {
    const b = makeBuilder();
    b.addBox(0, 0.37, 0, 0.496, 0.74, 0.496);
    b.addBox(0, 0.76, 0, 0.45, 0.05, 0.45);
    renderer.registerMesh('concreteSub', b);
  }

  // Wooden/Stone Bridge tile (low deck across water)
  {
    const b = makeBuilder();
    b.addBox(0, 0.05, 0, 0.98, 0.1, 0.96);
    b.addBox(-0.44, 0.15, 0, 0.1, 0.12, 0.96);
    b.addBox(0.44, 0.15, 0, 0.1, 0.12, 0.96);
    renderer.registerMesh('bridge', b);
  }

  // Directional Energy Shield Slab (for Shieldbearer enemy)
  {
    const b = makeBuilder();
    b.addBox(0, 0.42, 0.62, 0.96, 0.72, 0.08);
    renderer.registerMesh('frontShield', b);
  }

  // Boss Silhouette Kit A: Crystal Spikes (Frost Titan / Glacier Warden)
  {
    const b = makeBuilder();
    b.addCylinder(-0.34, 0.85, -0.18, 0.01, 0.14, 0.52, 6, 'y');
    b.addCylinder(0.34, 0.85, -0.18, 0.01, 0.14, 0.52, 6, 'y');
    b.addCylinder(0, 0.95, -0.26, 0.01, 0.16, 0.64, 6, 'y');
    b.addBox(-0.48, 0.42, 0, 0.16, 0.38, 0.88);
    b.addBox(0.48, 0.42, 0, 0.16, 0.38, 0.88);
    renderer.registerMesh('bossSpikes', b);
  }

  // Boss Silhouette Kit B: Tesla Coil Tower (Tesla Archon)
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.96, -0.12, 0.08, 0.12, 0.68, 10, 'y');
    b.addTorus(0, 0.92, -0.12, 0.24, 0.04, 16, 6, 'y');
    b.addTorus(0, 1.12, -0.12, 0.18, 0.035, 16, 6, 'y');
    b.addSphere(0, 1.32, -0.12, 0.14, 8, 12);
    renderer.registerMesh('bossCoil', b);
  }

  // Boss Silhouette Kit C: Wide Wings & Heavy Mortar Rack (Hydra / Scorpion / Overlord / Omega)
  {
    const b = makeBuilder();
    b.addBox(-0.56, 0.62, -0.12, 0.36, 0.18, 0.52);
    b.addBox(0.56, 0.62, -0.12, 0.36, 0.18, 0.52);
    b.addCylinder(-0.56, 0.72, 0.22, 0.08, 0.1, 0.32, 8, 'z');
    b.addCylinder(0.56, 0.72, 0.22, 0.08, 0.1, 0.32, 8, 'z');
    b.addBox(0, 0.78, -0.22, 0.36, 0.24, 0.3);
    renderer.registerMesh('bossWings', b);
  }

  // Boss Silhouette Kit D: Sweeping Twin Shoulder Cannons (Iron Crusher / Sand Viper)
  {
    const b = makeBuilder();
    b.addBox(-0.48, 0.6, 0.06, 0.2, 0.22, 0.44);
    b.addBox(0.48, 0.6, 0.06, 0.2, 0.22, 0.44);
    b.addCylinder(-0.48, 0.6, 0.46, 0.06, 0.07, 0.44, 8, 'z');
    b.addCylinder(0.48, 0.6, 0.46, 0.06, 0.07, 0.44, 8, 'z');
    renderer.registerMesh('bossShoulders', b);
  }

  // Scorched Crater disc
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.014, 0, 0.44, 0.48, 0.03, 12, 'y');
    renderer.registerMesh('crater', b);
  }

  // ===== Garage Toppers, Yard Props, Salvage & Biome Diorama Surroundings =====
  // Silly Topper: Victory Pennant Flag
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.96, -0.04, 0.018, 0.022, 0.56, 6, 'y');
    b.addBox(0.18, 1.14, -0.04, 0.34, 0.18, 0.04);
    renderer.registerMesh('topperFlag', b);
  }

  // Silly Topper: Tactical Rubber Duck!
  {
    const b = makeBuilder();
    b.addSphere(0, 0.82, -0.02, 0.16, 7, 10, 0.85);
    b.addSphere(0, 0.99, 0.07, 0.11, 7, 10, 0.95);
    b.addBox(0, 0.97, 0.19, 0.09, 0.045, 0.1);
    renderer.registerMesh('topperDuck', b);
  }

  // Silly Topper: Spinning Hazard Siren Beacon
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.74, -0.02, 0.11, 0.13, 0.08, 10, 'y');
    b.addCylinder(0, 0.84, -0.02, 0.09, 0.1, 0.14, 10, 'y');
    renderer.registerMesh('topperBeacon', b);
  }

  // Silly Topper: Golden Apex Crown
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.76, -0.02, 0.18, 0.16, 0.14, 8, 'y');
    b.addBox(-0.14, 0.88, -0.02, 0.06, 0.12, 0.06);
    b.addBox(0.14, 0.88, -0.02, 0.06, 0.12, 0.06);
    b.addBox(0, 0.89, 0.12, 0.06, 0.14, 0.06);
    b.addBox(0, 0.89, -0.16, 0.06, 0.14, 0.06);
    renderer.registerMesh('topperCrown', b);
  }

  // Silly Topper: Tactical Coffee Mug!
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.82, -0.02, 0.11, 0.11, 0.22, 10, 'y');
    b.addBox(0.12, 0.82, -0.02, 0.06, 0.12, 0.04);
    renderer.registerMesh('topperMug', b);
  }

  // Silly Topper: Spinning Radar Dish!
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.79, -0.02, 0.03, 0.04, 0.16, 6, 'y');
    b.addBox(0, 0.9, -0.02, 0.26, 0.14, 0.05);
    b.addCylinder(0, 0.9, 0.06, 0.02, 0.02, 0.1, 6, 'z');
    renderer.registerMesh('topperRadar', b);
  }

  // Destructible Yard Supply Crate (drops Scrap Bolts!)
  {
    const b = makeBuilder();
    b.addBox(0, 0.28, 0, 0.62, 0.56, 0.62);
    b.addBox(0, 0.58, 0, 0.5, 0.05, 0.5);
    renderer.registerMesh('propCrate', b);
  }

  // Outer Biome Diorama Rock Mesa / Cliff Pillar
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.8, 0, 1.3, 1.9, 1.6, 7, 'y');
    b.addCylinder(0.4, 2.0, -0.2, 0.7, 1.1, 1.2, 6, 'y');
    renderer.registerMesh('dioramaRock', b);
  }

  // Outer Biome Stylized Pine Tree
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.4, 0, 0.1, 0.14, 0.8, 6, 'y');
    b.addCylinder(0, 1.2, 0, 0.02, 0.7, 1.1, 7, 'y');
    b.addCylinder(0, 1.85, 0, 0.01, 0.52, 0.95, 7, 'y');
    renderer.registerMesh('pineOuter', b);
  }

  // Vast surrounding Biome Ground Plane (eliminates all empty/gray void!)
  {
    const b = makeBuilder();
    b.addQuad([-72, -0.88, 72], [72, -0.88, 72], [72, -0.88, -72], [-72, -0.88, -72], 0, 1, 0, 0, 0, 36, 36);
    renderer.registerMesh('outerGround', b);
  }

  // Volcanic Glowing Lava Moat / Industrial Trench framing the 29×17 slab
  {
    const b = makeBuilder();
    b.addBox(0, -0.82, -10.5, 37, 0.08, 3.6);
    b.addBox(0, -0.82, 10.5, 37, 0.08, 3.6);
    b.addBox(-16.5, -0.82, 0, 3.6, 0.08, 24);
    b.addBox(16.5, -0.82, 0, 3.6, 0.08, 24);
    renderer.registerMesh('outerMoat', b);
  }

  // ===== DISTINCT BOSS PHASE 1 MILITARY UNITS & PHASE 2 TRANSFORMING ROBOTS =====
  // Unit 1: Self-Propelled Heavy Artillery Howitzer (tracked chassis, rear spades, huge angled siege cannon)
  {
    const b = makeBuilder();
    b.addBox(-0.46, 0.18, 0, 0.22, 0.30, 1.18);
    b.addBox(0.46, 0.18, 0, 0.22, 0.30, 1.18);
    b.addBox(0, 0.32, -0.02, 0.82, 0.30, 1.08);
    b.addBox(0, 0.62, -0.22, 0.68, 0.36, 0.58); // rear casemate
    b.addBox(-0.32, 0.18, -0.62, 0.18, 0.24, 0.14); // left stabilizer spade
    b.addBox(0.32, 0.18, -0.62, 0.18, 0.24, 0.14);  // right stabilizer spade
    b.addCylinder(0, 0.72, 0.42, 0.08, 0.10, 1.05, 10, 'z'); // huge howitzer barrel
    b.addCylinder(0, 0.72, 0.96, 0.12, 0.12, 0.14, 10, 'z'); // muzzle brake
    b.addCylinder(-0.24, 0.88, -0.32, 0.04, 0.04, 0.22, 8, 'y'); // comms mast
    renderer.registerMesh('bossUnitArtillery', b);
  }

  // Unit 2: Armored MLRS Rocket Launcher Truck (6x6 wheels, armored cab, angled 12-tube rocket pod)
  {
    const b = makeBuilder();
    for (const wz of [-0.42, 0.0, 0.42]) {
      b.addCylinder(-0.44, 0.16, wz, 0.16, 0.16, 0.16, 10, 'x');
      b.addCylinder(0.44, 0.16, wz, 0.16, 0.16, 0.16, 10, 'x');
    }
    b.addBox(0, 0.28, 0, 0.74, 0.20, 1.24); // truck bed frame
    b.addBox(0, 0.50, 0.36, 0.66, 0.30, 0.42); // forward armored cab
    b.addBox(0, 0.62, -0.22, 0.64, 0.38, 0.66); // multi-tube rocket pod housing
    for (const rx of [-0.20, 0, 0.20]) {
      for (const ry of [0.54, 0.70]) {
        b.addCylinder(rx, ry, 0.12, 0.055, 0.055, 0.22, 8, 'z');
      }
    }
    renderer.registerMesh('bossUnitMlrs', b);
  }

  // Unit 3: Armored Military Assault Gunship (hover fuselage, stub missile wings, tail boom)
  {
    const b = makeBuilder();
    b.addBox(0, 0.92, 0.10, 0.46, 0.36, 1.15); // main fuselage
    b.addBox(0, 0.88, 0.76, 0.34, 0.24, 0.32); // cockpit nose
    b.addCylinder(0, 0.72, 0.86, 0.04, 0.05, 0.36, 8, 'z'); // chin autocannon
    b.addBox(0, 0.96, -0.78, 0.14, 0.18, 0.72); // tail boom
    b.addBox(0, 1.12, -1.08, 0.08, 0.36, 0.22); // tail fin
    b.addBox(-0.66, 0.88, 0.04, 0.86, 0.08, 0.32); // left stub wing
    b.addBox(0.66, 0.88, 0.04, 0.86, 0.08, 0.32);  // right stub wing
    b.addCylinder(-0.82, 0.78, 0.14, 0.10, 0.10, 0.40, 8, 'z'); // left rocket pod
    b.addCylinder(0.82, 0.78, 0.14, 0.10, 0.10, 0.40, 8, 'z');  // right rocket pod
    b.addCylinder(0, 1.18, 0.05, 0.07, 0.09, 0.20, 8, 'y'); // rotor mast
    renderer.registerMesh('bossUnitGunship', b);
  }

  // Spinning Gunship Rotor Blades
  {
    const b = makeBuilder();
    b.addBox(0, 0, 0, 1.95, 0.03, 0.11);
    b.addBox(0, 0, 0, 0.11, 0.03, 1.95);
    renderer.registerMesh('gunshipRotor', b);
  }

  // Unit 4: Mobile Rail-Tank Destroyer / Cryo SAM Carrier (sleek wedge hull, twin rail accelerators)
  {
    const b = makeBuilder();
    b.addBox(-0.42, 0.18, 0, 0.20, 0.28, 1.14);
    b.addBox(0.42, 0.18, 0, 0.20, 0.28, 1.14);
    b.addBox(0, 0.30, 0, 0.76, 0.26, 1.06);
    b.addBox(0, 0.52, -0.06, 0.54, 0.22, 0.68); // turret housing
    b.addBox(-0.14, 0.56, 0.52, 0.09, 0.12, 0.92); // left rail barrel
    b.addBox(0.14, 0.56, 0.52, 0.09, 0.12, 0.92);  // right rail barrel
    b.addCylinder(0, 0.64, -0.46, 0.16, 0.18, 0.32, 8, 'y'); // cryo capacitor drum
    renderer.registerMesh('bossUnitRail', b);
  }

  // Unit 5: 8x8 Electronic Warfare Command Radar Rig (massive armored van, dish, twin tesla pylons)
  {
    const b = makeBuilder();
    for (const wz of [-0.46, -0.15, 0.15, 0.46]) {
      b.addCylinder(-0.46, 0.16, wz, 0.15, 0.15, 0.15, 8, 'x');
      b.addCylinder(0.46, 0.16, wz, 0.15, 0.15, 0.15, 8, 'x');
    }
    b.addBox(0, 0.42, 0, 0.84, 0.44, 1.24); // armored command hull
    b.addCylinder(-0.34, 0.82, -0.34, 0.07, 0.09, 0.48, 8, 'y'); // left EW pylon
    b.addCylinder(0.34, 0.82, -0.34, 0.07, 0.09, 0.48, 8, 'y');  // right EW pylon
    b.addSphere(-0.34, 1.08, -0.34, 0.11, 6, 10);
    b.addSphere(0.34, 1.08, -0.34, 0.11, 6, 10);
    b.addCylinder(0, 0.78, 0.16, 0.06, 0.08, 0.30, 8, 'y'); // radar mast
    b.addBox(0, 0.96, 0.16, 0.56, 0.24, 0.07); // radar array
    renderer.registerMesh('bossUnitCommand', b);
  }

  // ===== PHASE 2 TRANSFORMED COMBAT ROBOTS =====
  // Robot 1: Siege Titan Mech (heavy bipedal dreadnought, broad shoulders, twin arm siege cannons)
  {
    const b = makeBuilder();
    b.addBox(-0.30, 0.28, 0, 0.24, 0.56, 0.32); // left leg
    b.addBox(0.30, 0.28, 0, 0.24, 0.56, 0.32);  // right leg
    b.addBox(0, 0.78, 0, 0.82, 0.56, 0.54);     // massive armored torso
    b.addBox(0, 1.14, 0.04, 0.34, 0.22, 0.32);  // armored head
    b.addBox(-0.58, 0.86, 0.08, 0.30, 0.34, 0.42); // left shoulder pauldron
    b.addBox(0.58, 0.86, 0.08, 0.30, 0.34, 0.42);  // right shoulder pauldron
    b.addCylinder(-0.58, 0.62, 0.38, 0.09, 0.10, 0.66, 8, 'z'); // left arm siege cannon
    b.addCylinder(0.58, 0.62, 0.38, 0.09, 0.10, 0.66, 8, 'z');  // right arm siege cannon
    b.addBox(-0.34, 1.16, -0.14, 0.22, 0.24, 0.28); // left missile pod
    b.addBox(0.34, 1.16, -0.14, 0.22, 0.24, 0.28);  // right missile pod
    renderer.registerMesh('bossMechTitan', b);
  }

  // Robot 2: Scorpion Arachnid Mech (6-legged spider walker + arching stinger tail & twin claws)
  {
    const b = makeBuilder();
    b.addBox(0, 0.46, 0, 0.72, 0.32, 0.84); // central carapace
    for (const lz of [-0.30, 0.0, 0.30]) {
      b.addBox(-0.56, 0.28, lz, 0.46, 0.10, 0.12);
      b.addBox(0.56, 0.28, lz, 0.46, 0.10, 0.12);
      b.addBox(-0.76, 0.14, lz, 0.10, 0.28, 0.10);
      b.addBox(0.76, 0.14, lz, 0.10, 0.28, 0.10);
    }
    b.addBox(-0.42, 0.46, 0.56, 0.20, 0.16, 0.42); // left pincer blaster
    b.addBox(0.42, 0.46, 0.56, 0.20, 0.16, 0.42);  // right pincer blaster
    b.addBox(0, 0.82, -0.42, 0.18, 0.56, 0.18);    // vertical tail stalk
    b.addBox(0, 1.10, -0.14, 0.18, 0.16, 0.62);    // forward arching tail
    b.addCylinder(0, 1.06, 0.26, 0.03, 0.09, 0.36, 8, 'z'); // venomous plasma stinger
    renderer.registerMesh('bossMechScorpion', b);
  }

  // Robot 3: Aerial Valkyrie Combat Mech (hovering winged jet-robot with plasma thrusters & twin blasters)
  {
    const b = makeBuilder();
    b.addBox(0, 0.76, 0, 0.50, 0.56, 0.38);     // sleek torso
    b.addBox(0, 1.14, 0.04, 0.28, 0.22, 0.28);  // visor helm
    b.addBox(-0.18, 0.36, -0.06, 0.16, 0.42, 0.20); // left thruster leg
    b.addBox(0.18, 0.36, -0.06, 0.16, 0.42, 0.20);  // right thruster leg
    b.addBox(-0.78, 0.92, -0.18, 0.96, 0.08, 0.42); // left swept aero wing
    b.addBox(0.78, 0.92, -0.18, 0.96, 0.08, 0.42);  // right swept aero wing
    b.addCylinder(-0.46, 0.70, 0.36, 0.06, 0.07, 0.62, 8, 'z'); // left arm blaster
    b.addCylinder(0.46, 0.70, 0.36, 0.06, 0.07, 0.62, 8, 'z');  // right arm blaster
    renderer.registerMesh('bossMechValkyrie', b);
  }

  // Robot 4: Glacial / Rail-Blade Striker Mech (tall samurai-silhouette mech with shoulder fins & rail-lance)
  {
    const b = makeBuilder();
    b.addBox(-0.24, 0.32, 0, 0.18, 0.64, 0.26); // left leg
    b.addBox(0.24, 0.32, 0, 0.18, 0.64, 0.26);  // right leg
    b.addBox(0, 0.84, 0, 0.60, 0.50, 0.40);     // chest armor
    b.addBox(0, 1.20, 0, 0.28, 0.24, 0.28);     // horned helmet
    b.addBox(0, 1.34, 0.10, 0.46, 0.07, 0.06);  // samurai crest
    b.addBox(-0.48, 0.98, 0, 0.28, 0.36, 0.34); // left shoulder armor
    b.addBox(0.48, 0.98, 0, 0.28, 0.36, 0.34);  // right shoulder armor
    b.addBox(0.50, 0.72, 0.54, 0.10, 0.14, 1.12); // long right rail-lance
    b.addBox(-0.46, 0.72, 0.22, 0.14, 0.34, 0.32); // left buckler shield
    renderer.registerMesh('bossMechSamurai', b);
  }

  // Robot 5: Omega Overlord Colossus (floating armored emperor with crown halo & quad weapon pods)
  {
    const b = makeBuilder();
    b.addCylinder(0, 0.38, 0, 0.38, 0.58, 0.52, 8, 'y'); // hover thruster skirt
    b.addBox(0, 0.88, 0, 0.86, 0.56, 0.58);              // imperial torso
    b.addSphere(0, 0.88, 0.26, 0.18, 8, 12);             // glowing chest reactor
    b.addBox(0, 1.28, 0, 0.36, 0.28, 0.34);              // overlord head
    b.addTorus(0, 1.48, -0.06, 0.42, 0.05, 16, 6, 'y');  // floating omega halo
    b.addCylinder(-0.62, 0.82, 0.36, 0.08, 0.10, 0.74, 8, 'z'); // lower left cannon
    b.addCylinder(0.62, 0.82, 0.36, 0.08, 0.10, 0.74, 8, 'z');  // lower right cannon
    b.addCylinder(-0.54, 1.18, 0.22, 0.07, 0.08, 0.58, 8, 'z'); // upper left pod
    b.addCylinder(0.54, 1.18, 0.22, 0.07, 0.08, 0.58, 8, 'z');  // upper right pod
    renderer.registerMesh('bossMechOmega', b);
  }

  // Desert Cactus / Volcanic Pillar / Glacial Ice Spire
  {
    const b = makeBuilder();
    b.addCylinder(0, 1.1, 0, 0.05, 0.85, 2.8, 6, 'y');
    b.addCylinder(0.45, 0.75, 0.35, 0.04, 0.5, 1.9, 5, 'y');
    b.addCylinder(-0.4, 0.6, -0.3, 0.04, 0.42, 1.6, 5, 'y');
    renderer.registerMesh('biomeSpire', b);
  }

  // Industrial Factory Smokestack / Outer Citadel Buttress
  {
    const b = makeBuilder();
    b.addBox(0, 1.0, 0, 2.0, 2.0, 2.0);
    b.addCylinder(-0.5, 3.1, 0, 0.32, 0.42, 2.4, 8, 'y');
    b.addCylinder(0.5, 2.8, 0.3, 0.28, 0.36, 1.8, 8, 'y');
    renderer.registerMesh('factoryOuter', b);
  }
}
