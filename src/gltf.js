// Zero-dependency WebGL2 GLB (glTF 2.0 binary) loader for CC0 textured 3D meshes.
// Normalizes each mesh so X/Z are centered at 0, bottom rests on Y=0, and largest span = targetSize.

const MAGIC_GLTF = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a; // 'JSON'
const CHUNK_BIN  = 0x004e4942; // 'BIN\0'

const COMP_TYPE_SIZES = {
  5120: 1, // BYTE
  5121: 1, // UNSIGNED_BYTE
  5122: 2, // SHORT
  5123: 2, // UNSIGNED_SHORT
  5125: 4, // UNSIGNED_INT
  5126: 4  // FLOAT
};

const TYPE_COUNTS = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
  MAT2: 4,
  MAT3: 9,
  MAT4: 16
};

function readAccessor(json, binBuffer, accessorIdx) {
  const acc = json.accessors[accessorIdx];
  const bv = json.bufferViews[acc.bufferView];
  const compSize = COMP_TYPE_SIZES[acc.componentType];
  const countPer = TYPE_COUNTS[acc.type];
  const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const stride = bv.byteStride || (compSize * countPer);
  const total = acc.count * countPer;
  const view = new DataView(binBuffer);

  let out;
  if (acc.componentType === 5126) out = new Float32Array(total);
  else if (acc.componentType === 5125) out = new Uint32Array(total);
  else if (acc.componentType === 5123) out = new Uint16Array(total);
  else out = new Uint8Array(total);

  if (stride === compSize * countPer && byteOffset % compSize === 0) {
    if (acc.componentType === 5126) return new Float32Array(binBuffer, byteOffset, total).slice();
    if (acc.componentType === 5125) return new Uint32Array(binBuffer, byteOffset, total).slice();
    if (acc.componentType === 5123) return new Uint16Array(binBuffer, byteOffset, total).slice();
    return new Uint8Array(binBuffer, byteOffset, total).slice();
  }

  let k = 0;
  for (let i = 0; i < acc.count; i++) {
    const base = byteOffset + i * stride;
    for (let c = 0; c < countPer; c++) {
      const p = base + c * compSize;
      if (acc.componentType === 5126) out[k++] = view.getFloat32(p, true);
      else if (acc.componentType === 5125) out[k++] = view.getUint32(p, true);
      else if (acc.componentType === 5123) out[k++] = view.getUint16(p, true);
      else out[k++] = view.getUint8(p);
    }
  }
  return out;
}

function normalizeAndRotate(positions, normals, targetSize, yawRad = 0) {
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const spanX = maxX - minX, spanY = maxY - minY, spanZ = maxZ - minZ;
  const maxSpan = Math.max(spanX, spanY, spanZ, 1e-4);
  const scale = targetSize / maxSpan;
  const cos = Math.cos(yawRad), sin = Math.sin(yawRad);

  for (let i = 0; i < positions.length; i += 3) {
    const px = (positions[i] - cx) * scale;
    const py = (positions[i + 1] - minY) * scale;
    const pz = (positions[i + 2] - cz) * scale;
    positions[i]     = px * cos + pz * sin;
    positions[i + 1] = py;
    positions[i + 2] = -px * sin + pz * cos;
  }
  if (normals) {
    for (let i = 0; i < normals.length; i += 3) {
      const nx = normals[i], nz = normals[i + 2];
      normals[i]     = nx * cos + nz * sin;
      normals[i + 2] = -nx * sin + nz * cos;
    }
  }
}

function computeNormals(positions, indices) {
  const normals = new Float32Array(positions.length);
  const count = indices ? indices.length : positions.length / 3;
  for (let i = 0; i < count; i += 3) {
    const i0 = indices ? indices[i] : i;
    const i1 = indices ? indices[i + 1] : i + 1;
    const i2 = indices ? indices[i + 2] : i + 2;
    const a0 = i0 * 3, a1 = i1 * 3, a2 = i2 * 3;
    const ux = positions[a1] - positions[a0], uy = positions[a1 + 1] - positions[a0 + 1], uz = positions[a1 + 2] - positions[a0 + 2];
    const vx = positions[a2] - positions[a0], vy = positions[a2 + 1] - positions[a0 + 1], vz = positions[a2 + 2] - positions[a0 + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    normals[a0] += nx; normals[a0 + 1] += ny; normals[a0 + 2] += nz;
    normals[a1] += nx; normals[a1 + 1] += ny; normals[a1 + 2] += nz;
    normals[a2] += nx; normals[a2 + 1] += ny; normals[a2 + 2] += nz;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= len; normals[i + 1] /= len; normals[i + 2] /= len;
  }
  return normals;
}

async function decodeEmbeddedTexture(gl, json, binBuffer, texIdx) {
  const texDef = json.textures && json.textures[texIdx];
  if (!texDef || texDef.source === undefined) return null;
  const imgDef = json.images && json.images[texDef.source];
  if (!imgDef || imgDef.bufferView === undefined) return null;
  const bv = json.bufferViews[imgDef.bufferView];
  const slice = binBuffer.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  const blob = new Blob([slice], { type: imgDef.mimeType || 'image/jpeg' });
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'none' });

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  if (bitmap.close) bitmap.close();
  return tex;
}

export async function loadGLBIntoRenderer(renderer, meshName, url, opts = {}) {
  const targetSize = opts.targetSize ?? 1.1;
  const yawRad = opts.yawRad ?? 0;
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    const buf = await res.arrayBuffer();
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== MAGIC_GLTF) return false;
    const version = dv.getUint32(4, true);
    if (version !== 2) return false;

    let offset = 12;
    let json = null;
    let binBuffer = null;
    while (offset < buf.byteLength) {
      const chunkLen = dv.getUint32(offset, true);
      const chunkType = dv.getUint32(offset + 4, true);
      const chunkStart = offset + 8;
      if (chunkType === CHUNK_JSON) {
        const text = new TextDecoder().decode(new Uint8Array(buf, chunkStart, chunkLen));
        json = JSON.parse(text);
      } else if (chunkType === CHUNK_BIN) {
        binBuffer = buf.slice(chunkStart, chunkStart + chunkLen);
      }
      offset = chunkStart + chunkLen;
    }
    if (!json || !binBuffer || !json.meshes || !json.meshes.length) return false;

    const prim = json.meshes[0].primitives[0];
    if (!prim || prim.attributes.POSITION === undefined) return false;

    const positions = readAccessor(json, binBuffer, prim.attributes.POSITION);
    let indices = null;
    if (prim.indices !== undefined) {
      indices = readAccessor(json, binBuffer, prim.indices);
    }
    let normals = prim.attributes.NORMAL !== undefined
      ? readAccessor(json, binBuffer, prim.attributes.NORMAL)
      : computeNormals(positions, indices);
    const uvs = prim.attributes.TEXCOORD_0 !== undefined
      ? readAccessor(json, binBuffer, prim.attributes.TEXCOORD_0)
      : new Float32Array((positions.length / 3) * 2);

    if (!opts.preservePivot) {
      normalizeAndRotate(positions, normals, targetSize, yawRad);
    }

    let tex = null;
    if (prim.material !== undefined && json.materials && json.materials[prim.material]) {
      const pbr = json.materials[prim.material].pbrMetallicRoughness;
      if (pbr && pbr.baseColorTexture && pbr.baseColorTexture.index !== undefined) {
        tex = await decodeEmbeddedTexture(renderer.gl, json, binBuffer, pbr.baseColorTexture.index);
      }
    }

    renderer.registerMesh(meshName, { positions, normals, uvs, indices, tex });
    return true;
  } catch (err) {
    console.warn(`GLB load failed (${meshName}):`, err);
    return false;
  }
}

// Preload all free CC0 sculpted .glb models + 19 Blender modular tank parts in background
export function preloadCC0Models(renderer, onReady) {
  const specs = [
    ['glb_cartoon_tank', './assets/models/cartoon_tank.glb',    { targetSize: 1.08, yawRad: 0 }],
    ['glb_ww_tank',      './assets/models/ww_tank.glb',         { targetSize: 1.15, yawRad: 0 }],
    ['glb_lowpoly_tank', './assets/models/lowpoly_tank.glb',    { targetSize: 1.18, yawRad: 0 }],
    ['glb_hover_tank',   './assets/models/hover_tank.glb',      { targetSize: 1.16, yawRad: 0 }],
    ['glb_spider_boss',  './assets/models/spider_boss.glb',     { targetSize: 1.95, yawRad: 0 }],
    ['glb_eagle_hq',     './assets/models/golden_eagle.glb',    { targetSize: 1.18, yawRad: Math.PI }],
    ['glb_duck_topper',  './assets/models/rubber_duck.glb',     { targetSize: 0.28, yawRad: 0 }],
    ['glb_red_barrel',   './assets/models/red_barrel.glb',      { targetSize: 0.68, yawRad: 0 }],
    ['glb_wooden_crate', './assets/models/wooden_crate.glb',    { targetSize: 0.68, yawRad: 0 }],
    ['glb_scifi_crate',  './assets/models/scifi_crate.glb',     { targetSize: 0.68, yawRad: 0 }],
    ['glb_bunker',       './assets/models/concrete_bunker.glb', { targetSize: 3.0,  yawRad: 0 }],
    ['glb_cactus',       './assets/models/cartoon_cactus.glb',  { targetSize: 1.6,  yawRad: 0 }],
    ['glb_turret',       './assets/models/laser_turret.glb',    { targetSize: 1.9,  yawRad: 0 }],
    ['glb_robot_boss',   './assets/models/battle_robot.glb',    { targetSize: 2.05, yawRad: 0 }]
  ];
  const modular = [
    'hull_surplus', 'hull_wedge', 'hull_heavy', 'hull_royal',
    'tracks_std', 'tracks_wide', 'tracks_fast', 'tracks_spiked',
    'armor_sandbags', 'armor_era', 'armor_skirts',
    'turret_std', 'turret_scout', 'turret_siege', 'turret_royal',
    'barrel_single', 'barrel_long', 'barrel_mortar', 'barrel_twin',
    'enemy_scout', 'enemy_mortar', 'enemy_engineer', 'enemy_convoy', 'enemy_sniper', 'enemy_shielder'
  ];
  for (const m of modular) {
    specs.push([`mod_${m}`, `./assets/models/modular/${m}.glb`, { preservePivot: true }]);
  }
  let loaded = 0;
  Promise.all(specs.map(async ([name, url, opts]) => {
    const ok = await loadGLBIntoRenderer(renderer, name, url, opts);
    if (ok) loaded++;
  })).then(() => {
    if (loaded > 0) console.log(`[GLB] Loaded ${loaded}/${specs.length} 3D models (CC0 + Blender modular kit).`);
    if (onReady) onReady(loaded);
  });
}
