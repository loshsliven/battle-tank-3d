// Custom WebGL2 3D Engine with PCF Shadow Mapping, Dynamic Point Lights,
// Rim Lighting, Animated UVs, Transparency Pass & Additive Glow Particles

import { mat4, hexToRgb } from './math.js?v=14';

const SKY_VS = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 vUv;
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.9999, 1.0);
  vUv = POS[gl_VertexID] * 0.5 + 0.5;
}`;

const SKY_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uTopColor;
uniform vec3 uHorizonColor;
uniform vec3 uBottomColor;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
out vec4 fragColor;
void main() {
  float h = clamp(vUv.y, 0.0, 1.0);
  vec3 col = mix(uBottomColor, uHorizonColor, smoothstep(0.0, 0.45, h));
  col = mix(col, uTopColor, smoothstep(0.42, 1.0, h));
  float sunGlow = pow(max(0.0, 1.0 - distance(vUv, vec2(0.5 + uSunDir.x * 0.25, 0.62 + uSunDir.y * 0.25)) * 1.4), 5.0);
  col += uSunColor * sunGlow * 0.42;
  fragColor = vec4(col, 1.0);
}`;

const SHADOW_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
uniform mat4 uLightVP;
uniform mat4 uModel;
void main() {
  gl_Position = uLightVP * uModel * vec4(aPos, 1.0);
}`;

const SHADOW_FS = `#version 300 es
precision highp float;
void main() {}`;

const MAIN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uVP;
uniform mat4 uLightVP;
uniform vec2 uUvScale;
uniform vec2 uUvOffset;

out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUv;
out vec4 vLightSpace;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel) * aNorm);
  vUv = aUv * uUvScale + uUvOffset;
  vLightSpace = uLightVP * wp;
  gl_Position = uVP * wp;
}`;

const MAIN_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUv;
in vec4 vLightSpace;

uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;

uniform vec4 uColor;
uniform vec3 uEmissive;
uniform float uShininess;
uniform float uSpecStrength;
uniform float uRimStrength;
uniform float uUseTex;
uniform float uUnlit;
uniform float uReceiveShadow;
uniform float uShadowEnabled;

uniform sampler2D uTex;
uniform sampler2D uShadowMap;

#define MAX_LIGHTS 8
uniform int uLightCount;
uniform vec4 uLightPosRad[MAX_LIGHTS];
uniform vec4 uLightColInt[MAX_LIGHTS];

out vec4 fragColor;

float calcShadow(vec4 ls, vec3 N, vec3 L) {
  if (uShadowEnabled < 0.5 || uReceiveShadow < 0.5) return 1.0;
  vec3 proj = ls.xyz / ls.w;
  proj = proj * 0.5 + 0.5;
  if (proj.x < 0.0 || proj.x > 1.0 || proj.y < 0.0 || proj.y > 1.0 || proj.z > 1.0) return 1.0;
  float bias = max(0.0022 * (1.0 - max(dot(N, L), 0.0)), 0.0008);
  float shadow = 0.0;
  vec2 texel = vec2(1.0 / 2048.0);
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float d = texture(uShadowMap, proj.xy + vec2(x, y) * texel * 1.15).r;
      shadow += (proj.z - bias > d) ? 0.38 : 1.0;
    }
  }
  return shadow / 9.0;
}

void main() {
  vec4 base = uColor;
  if (uUseTex > 0.5) {
    vec4 texCol = texture(uTex, vUv);
    base.rgb *= texCol.rgb;
    base.a *= texCol.a;
  }

  vec3 finalCol;
  if (uUnlit > 0.5) {
    finalCol = base.rgb + uEmissive;
  } else {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 L = normalize(uSunDir);

    // Hemisphere ambient
    float hemi = N.y * 0.5 + 0.5;
    vec3 ambient = mix(uGroundColor, uSkyColor, hemi) * base.rgb;

    // Directional sun with soft PCF shadow
    float ndl = max(dot(N, L), 0.0);
    float shadow = calcShadow(vLightSpace, N, L);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), uShininess) * uSpecStrength * ndl;
    vec3 sunLit = (base.rgb * ndl + vec3(spec)) * uSunColor * shadow;

    // Dynamic point lights (explosions, muzzle flash, HQ, power-ups)
    vec3 pointLit = vec3(0.0);
    for (int i = 0; i < MAX_LIGHTS; i++) {
      if (i >= uLightCount) break;
      vec3 lp = uLightPosRad[i].xyz;
      float rad = uLightPosRad[i].w;
      vec3 dvec = lp - vWorldPos;
      float dist = length(dvec);
      if (dist < rad) {
        float att = 1.0 - dist / rad;
        att = att * att * uLightColInt[i].w;
        vec3 pL = dvec / max(dist, 0.001);
        float pNdl = max(dot(N, pL), 0.0);
        vec3 pH = normalize(pL + V);
        float pSpec = pow(max(dot(N, pH), 0.0), max(12.0, uShininess * 0.5)) * uSpecStrength * 0.5;
        pointLit += (base.rgb * pNdl + vec3(pSpec)) * uLightColInt[i].rgb * att;
      }
    }

    // Rim Fresnel for crisp 3D tank readability
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * uRimStrength;
    vec3 rimCol = mix(uSkyColor, uSunColor, 0.35) * rim;

    finalCol = ambient + sunLit + pointLit + rimCol + uEmissive;
  }

  // Atmospheric distance fog (lighter, warmer & more vibrant!)
  float dist = length(vWorldPos - uCamPos);
  float fogF = clamp((dist - uFogNear) / max(0.01, (uFogFar - uFogNear)), 0.0, 1.0);
  finalCol = mix(finalCol, uFogColor, fogF * 0.48);

  // Subtle saturation lift + crisp ACES filmic tone mapping for vivid toy-diorama color!
  float luma = dot(finalCol, vec3(0.2126, 0.7152, 0.0722));
  finalCol = max(vec3(0.0), mix(vec3(luma), finalCol, 1.24));
  finalCol = (finalCol * (2.51 * finalCol + 0.03)) / (finalCol * (2.43 * finalCol + 0.59) + 0.14);
  finalCol = pow(clamp(finalCol, 0.0, 1.0), vec3(0.95));

  fragColor = vec4(finalCol, base.a);
}`;

const PARTICLE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 aCenter;
layout(location = 2) in float aSize;
layout(location = 3) in vec4 aColor;

uniform mat4 uVP;
uniform vec3 uCamRight;
uniform vec3 uCamUp;

out vec2 vUv;
out vec4 vColor;

void main() {
  vec3 world = aCenter + (uCamRight * aCorner.x + uCamUp * aCorner.y) * aSize;
  gl_Position = uVP * vec4(world, 1.0);
  vUv = aCorner * 0.5 + 0.5;
  vColor = aColor;
}`;

const PARTICLE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vColor;
uniform sampler2D uGlow;
out vec4 fragColor;
void main() {
  float a = texture(uGlow, vUv).a;
  fragColor = vec4(vColor.rgb, vColor.a * a);
}`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    console.error('Shader compile error:', log);
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.error('Program link error:', gl.getProgramInfoLog(p));
    gl.deleteProgram(p);
    return null;
  }
  return p;
}

export class Renderer3D {
  constructor(canvas, textureCanvases) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    if (!gl) {
      throw new Error('WebGL2 not supported');
    }
    this.gl = gl;

    this.width = 1;
    this.height = 1;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewMat = mat4.create();
    this.projMat = mat4.create();
    this.vpMat = mat4.create();
    this.lightView = mat4.create();
    this.lightProj = mat4.create();
    this.lightVP = mat4.create();
    this.camPos = [0, 18, 16];
    this.camTarget = [0, 0, 0];
    this.camRight = [1, 0, 0];
    this.camUp = [0, 1, 0];

    this.theme = {
      skyTop: hexToRgb('#1e3a5f'),
      skyHorizon: hexToRgb('#e2a56c'),
      skyBottom: hexToRgb('#2a2d36'),
      sunDir: [0.52, 0.82, 0.42],
      sunColor: [1.0, 0.94, 0.82],
      hemiSky: [0.55, 0.68, 0.85],
      hemiGround: [0.24, 0.2, 0.16],
      fogColor: hexToRgb('#7d7c84'),
      fogNear: 28,
      fogFar: 68
    };

    // Compile shader programs
    this.skyProg = createProgram(gl, SKY_VS, SKY_FS);
    this.shadowProg = createProgram(gl, SHADOW_VS, SHADOW_FS);
    this.mainProg = createProgram(gl, MAIN_VS, MAIN_FS);
    this.partProg = createProgram(gl, PARTICLE_VS, PARTICLE_FS);

    this._cacheUniforms();
    this._initShadowMap();
    this._initParticleBuffers();
    this._initEmptyVao();

    this.textures = {};
    this._uploadAllTextures(textureCanvases);
    this._initSprayTextures();
    this.meshes = new Map();

    // Draw queues
    this.opaqueList = [];
    this.transList = [];
    this.lights = [];
    this.maxParticles = 900;
    this.partPos = new Float32Array(this.maxParticles * 3);
    this.partSize = new Float32Array(this.maxParticles);
    this.partCol = new Float32Array(this.maxParticles * 4);
    this.partCount = 0;

    // Reusable buffers for point lights
    this.lightPosRad = new Float32Array(8 * 4);
    this.lightColInt = new Float32Array(8 * 4);

    // Pooled draw item arrays to avoid GC churn
    this._opaquePool = [];
    this._transPool = [];
    this._opaqueIdx = 0;
    this._transIdx = 0;

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  }

  _cacheUniforms() {
    const gl = this.gl;
    this.uSky = {
      top: gl.getUniformLocation(this.skyProg, 'uTopColor'),
      horizon: gl.getUniformLocation(this.skyProg, 'uHorizonColor'),
      bottom: gl.getUniformLocation(this.skyProg, 'uBottomColor'),
      sunDir: gl.getUniformLocation(this.skyProg, 'uSunDir'),
      sunCol: gl.getUniformLocation(this.skyProg, 'uSunColor')
    };
    this.uShadow = {
      lightVP: gl.getUniformLocation(this.shadowProg, 'uLightVP'),
      model: gl.getUniformLocation(this.shadowProg, 'uModel')
    };
    this.uMain = {
      model: gl.getUniformLocation(this.mainProg, 'uModel'),
      vp: gl.getUniformLocation(this.mainProg, 'uVP'),
      lightVP: gl.getUniformLocation(this.mainProg, 'uLightVP'),
      uvScale: gl.getUniformLocation(this.mainProg, 'uUvScale'),
      uvOffset: gl.getUniformLocation(this.mainProg, 'uUvOffset'),
      camPos: gl.getUniformLocation(this.mainProg, 'uCamPos'),
      sunDir: gl.getUniformLocation(this.mainProg, 'uSunDir'),
      sunColor: gl.getUniformLocation(this.mainProg, 'uSunColor'),
      skyColor: gl.getUniformLocation(this.mainProg, 'uSkyColor'),
      groundColor: gl.getUniformLocation(this.mainProg, 'uGroundColor'),
      fogColor: gl.getUniformLocation(this.mainProg, 'uFogColor'),
      fogNear: gl.getUniformLocation(this.mainProg, 'uFogNear'),
      fogFar: gl.getUniformLocation(this.mainProg, 'uFogFar'),
      color: gl.getUniformLocation(this.mainProg, 'uColor'),
      emissive: gl.getUniformLocation(this.mainProg, 'uEmissive'),
      shininess: gl.getUniformLocation(this.mainProg, 'uShininess'),
      specStrength: gl.getUniformLocation(this.mainProg, 'uSpecStrength'),
      rimStrength: gl.getUniformLocation(this.mainProg, 'uRimStrength'),
      useTex: gl.getUniformLocation(this.mainProg, 'uUseTex'),
      unlit: gl.getUniformLocation(this.mainProg, 'uUnlit'),
      receiveShadow: gl.getUniformLocation(this.mainProg, 'uReceiveShadow'),
      shadowEnabled: gl.getUniformLocation(this.mainProg, 'uShadowEnabled'),
      tex: gl.getUniformLocation(this.mainProg, 'uTex'),
      shadowMap: gl.getUniformLocation(this.mainProg, 'uShadowMap'),
      lightCount: gl.getUniformLocation(this.mainProg, 'uLightCount'),
      lightPosRad: gl.getUniformLocation(this.mainProg, 'uLightPosRad'),
      lightColInt: gl.getUniformLocation(this.mainProg, 'uLightColInt')
    };
    this.uPart = {
      vp: gl.getUniformLocation(this.partProg, 'uVP'),
      camRight: gl.getUniformLocation(this.partProg, 'uCamRight'),
      camUp: gl.getUniformLocation(this.partProg, 'uCamUp'),
      glow: gl.getUniformLocation(this.partProg, 'uGlow')
    };
  }

  _initEmptyVao() {
    this.emptyVao = this.gl.createVertexArray();
  }

  _initShadowMap() {
    const gl = this.gl;
    this.shadowSize = 2048;
    this.shadowEnabled = false;
    try {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);

      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (status === gl.FRAMEBUFFER_COMPLETE) {
        this.shadowTex = tex;
        this.shadowFbo = fbo;
        this.shadowEnabled = true;
      }
    } catch {
      this.shadowEnabled = false;
    }
  }

  _initParticleBuffers() {
    const gl = this.gl;
    this.partVao = gl.createVertexArray();
    gl.bindVertexArray(this.partVao);

    const quad = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]);
    const qBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qBuf);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.pPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, 900 * 3 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);

    this.pSizeBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pSizeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, 900 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(2, 1);

    this.pColBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, 900 * 4 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(3, 1);

    gl.bindVertexArray(null);
  }

  _uploadTexture(canvas, repeat = true) {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }

  _uploadAllTextures(canvases) {
    for (const [k, v] of Object.entries(canvases)) {
      if (k === 'crateIcons') {
        this.textures.crateIcons = {};
        for (const [pk, pc] of Object.entries(v)) {
          this.textures.crateIcons[pk] = this._uploadTexture(pc, false);
        }
      } else if (k === 'weaponIcons') {
        this.textures.weaponIcons = {};
        for (const [wk, wc] of Object.entries(v)) {
          const glTex = this._uploadTexture(wc, false);
          this.textures.weaponIcons[wk] = glTex;
          // Upgrade WebGL texture in-place with our crisp Nano Banana PNG icon once loaded!
          const img = new Image();
          img.onload = () => {
            const gl = this.gl;
            gl.bindTexture(gl.TEXTURE_2D, glTex);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            gl.generateMipmap(gl.TEXTURE_2D);
          };
          img.src = `./assets/icons/weapons/${wk}.png`;
        }
      } else if (k === 'glow') {
        this.textures.glow = this._uploadTexture(v, false);
      } else {
        this.textures[k] = this._uploadTexture(v, true);
      }
    }
  }

  registerMesh(name, data) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const pb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pb);
    gl.bufferData(gl.ARRAY_BUFFER, data.positions instanceof Float32Array ? data.positions : new Float32Array(data.positions), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    const nb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nb);
    gl.bufferData(gl.ARRAY_BUFFER, data.normals instanceof Float32Array ? data.normals : new Float32Array(data.normals), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

    const ub = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ub);
    gl.bufferData(gl.ARRAY_BUFFER, data.uvs instanceof Float32Array ? data.uvs : new Float32Array(data.uvs), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);

    let count = data.positions.length / 3;
    let indexType = null;
    if (data.indices && data.indices.length > 0) {
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      let idxArr;
      if (data.indices instanceof Uint32Array) {
        idxArr = data.indices;
        indexType = gl.UNSIGNED_INT;
      } else if (data.indices instanceof Uint16Array) {
        idxArr = data.indices;
        indexType = gl.UNSIGNED_SHORT;
      } else if (data.indices instanceof Uint8Array) {
        idxArr = data.indices;
        indexType = gl.UNSIGNED_BYTE;
      } else {
        idxArr = new Uint16Array(data.indices);
        indexType = gl.UNSIGNED_SHORT;
      }
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxArr, gl.STATIC_DRAW);
      count = idxArr.length;
    }

    gl.bindVertexArray(null);
    const mesh = { vao, count, indexType, tex: data.tex || null };
    this.meshes.set(name, mesh);
    return mesh;
  }

  _initSprayTextures() {
    const mk = (drawFn) => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#e8ecf0';
      ctx.fillRect(0, 0, 256, 256);
      drawFn(ctx);
      return this._uploadTexture(c, true);
    };
    this.textures.spray_camo = mk((ctx) => {
      const cols = ['#8c9882', '#646e5a', '#b6b89c', '#505648'];
      for (let i = 0; i < 28; i++) {
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath();
        const x = (i * 73) % 256, y = (i * 131) % 256;
        ctx.ellipse(x, y, 28 + (i % 4) * 14, 18 + (i % 3) * 12, i * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 248, 248);
    });
    this.textures.spray_stripes = mk((ctx) => {
      ctx.fillStyle = '#d8dde2';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#2a3038';
      for (let i = -256; i < 512; i += 48) {
        ctx.beginPath();
        ctx.moveTo(i, 0); ctx.lineTo(i + 20, 0);
        ctx.lineTo(i - 108, 256); ctx.lineTo(i - 128, 256);
        ctx.closePath(); ctx.fill();
      }
    });
    this.textures.spray_digital = mk((ctx) => {
      const cols = ['#d8dde6', '#8d99a8', '#525e6e', '#adb9c8'];
      for (let y = 0; y < 256; y += 16) {
        for (let x = 0; x < 256; x += 16) {
          const h = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
          ctx.fillStyle = cols[Math.floor(h * cols.length)];
          ctx.fillRect(x, y, 16, 16);
        }
      }
    });
    this.textures.spray_gilded = mk((ctx) => {
      const g = ctx.createLinearGradient(0, 0, 256, 256);
      g.addColorStop(0, '#fff2b2'); g.addColorStop(0.5, '#e8b63a'); g.addColorStop(1, '#fff0a6');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(130, 82, 12, 0.5)'; ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, 232, 232);
      ctx.strokeRect(24, 24, 208, 208);
      ctx.fillStyle = 'rgba(255, 248, 200, 0.7)';
      for (const [rx, ry] of [[18,18],[238,18],[18,238],[238,238],[128,18],[128,238],[18,128],[238,128]]) {
        ctx.beginPath(); ctx.arc(rx, ry, 5, 0, Math.PI * 2); ctx.fill();
      }
    });
  }

  hasMesh(name) {
    return this.meshes.has(name);
  }

  async preloadRealTextures() {
    const keys = [
      'brick', 'steel', 'concrete',
      'wall_stone', 'wall_sandstone', 'wall_ice',
      'wall_temple', 'wall_obsidian', 'wall_citadel',
      'ground_fortress', 'ground_desert', 'ground_arctic',
      'ground_jungle', 'ground_volcano', 'ground_citadel'
    ];
    let loaded = 0;
    await Promise.all(keys.map(async (k) => {
      try {
        const res = await fetch(`./assets/textures/${k}.png`);
        if (!res.ok) return;
        const blob = await res.blob();
        const bmp = await createImageBitmap(blob);
        const tex = this._uploadTexture(bmp, true);
        if (bmp.close) bmp.close();
        this.textures[k] = tex;
        loaded++;
      } catch {
        // Keep procedural fallback texture silently
      }
    }));
    if (loaded > 0) console.log(`[TEX] Upgraded ${loaded}/${keys.length} textures from assets/textures/.`);
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * this.dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * this.dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.width = w;
    this.height = h;
  }

  setTheme(t) {
    this.theme = {
      skyTop: hexToRgb(t.skyTop),
      skyHorizon: hexToRgb(t.skyHorizon),
      skyBottom: hexToRgb(t.skyBottom),
      sunDir: t.sunDir,
      sunColor: t.sunColor,
      hemiSky: t.hemiSky,
      hemiGround: t.hemiGround,
      fogColor: hexToRgb(t.fogColor),
      fogNear: t.fogNear,
      fogFar: t.fogFar
    };
  }

  setCamera(pos, target, fovDeg = 46, aspectOverride = null) {
    this.camPos = pos;
    this.camTarget = target;
    const aspect = aspectOverride || (this.width / Math.max(1, this.height));
    mat4.perspective(this.projMat, (fovDeg * Math.PI) / 180, aspect, 0.25, 130);
    mat4.lookAt(this.viewMat, pos, target, [0, 1, 0]);
    mat4.multiply(this.vpMat, this.projMat, this.viewMat);

    // Extract camera basis vectors for billboard particles
    this.camRight[0] = this.viewMat[0];
    this.camRight[1] = this.viewMat[4];
    this.camRight[2] = this.viewMat[8];
    this.camUp[0] = this.viewMat[1];
    this.camUp[1] = this.viewMat[5];
    this.camUp[2] = this.viewMat[9];
  }

  beginFrame() {
    this._opaqueIdx = 0;
    this._transIdx = 0;
    this.lights.length = 0;
    this.partCount = 0;
  }

  _getItem(pool, idx) {
    if (idx >= pool.length) {
      pool.push({
        mesh: null,
        mat: mat4.create(),
        color: [1, 1, 1, 1],
        emissive: [0, 0, 0],
        tex: null,
        uvScale: [1, 1],
        uvOffset: [0, 0],
        shininess: 32,
        spec: 0.35,
        rim: 0.22,
        unlit: false,
        castShadow: true,
        receiveShadow: true,
        noCull: false
      });
    }
    return pool[idx];
  }

  drawMesh(meshName, modelMat, opts = {}) {
    const mesh = this.meshes.get(meshName);
    if (!mesh) return;
    const alpha = opts.alpha !== undefined ? opts.alpha : 1;
    const isTrans = alpha < 0.99 || opts.transparent;
    const item = isTrans
      ? this._getItem(this._transPool, this._transIdx++)
      : this._getItem(this._opaquePool, this._opaqueIdx++);

    item.mesh = mesh;
    item.mat.set(modelMat);
    const c = opts.color || [1, 1, 1];
    item.color[0] = c[0]; item.color[1] = c[1]; item.color[2] = c[2]; item.color[3] = alpha;
    const em = opts.emissive || [0, 0, 0];
    item.emissive[0] = em[0]; item.emissive[1] = em[1]; item.emissive[2] = em[2];
    item.tex = opts.tex !== undefined ? opts.tex : (mesh.tex || null);
    const us = opts.uvScale || [1, 1];
    item.uvScale[0] = us[0]; item.uvScale[1] = us[1];
    const uo = opts.uvOffset || [0, 0];
    item.uvOffset[0] = uo[0]; item.uvOffset[1] = uo[1];
    item.shininess = opts.shininess !== undefined ? opts.shininess : 32;
    item.spec = opts.spec !== undefined ? opts.spec : 0.32;
    item.rim = opts.rim !== undefined ? opts.rim : 0.18;
    item.unlit = !!opts.unlit;
    item.castShadow = opts.castShadow !== undefined ? opts.castShadow : !isTrans;
    item.receiveShadow = opts.receiveShadow !== undefined ? opts.receiveShadow : true;
    item.noCull = !!opts.noCull;
  }

  addPointLight(x, y, z, radius, color, intensity = 1.6) {
    if (this.lights.length >= 8) return;
    this.lights.push({ x, y, z, radius, color, intensity });
  }

  addParticle(x, y, z, size, r, g, b, a = 1) {
    if (this.partCount >= this.maxParticles) return;
    const i = this.partCount++;
    const i3 = i * 3;
    const i4 = i * 4;
    this.partPos[i3] = x;
    this.partPos[i3 + 1] = y;
    this.partPos[i3 + 2] = z;
    this.partSize[i] = size;
    this.partCol[i4] = r;
    this.partCol[i4 + 1] = g;
    this.partCol[i4 + 2] = b;
    this.partCol[i4 + 3] = a;
  }

  render(viewport = null, skipShadowPass = false) {
    const gl = this.gl;
    const t = this.theme;
    const sd = t.sunDir;
    const slen = Math.hypot(sd[0], sd[1], sd[2]) || 1;
    const snx = sd[0] / slen, sny = sd[1] / slen, snz = sd[2] / slen;

    // 1. Shadow pass (skip on second split-screen viewport to keep 60fps!)
    if (this.shadowEnabled && !skipShadowPass) {
      gl.disable(gl.SCISSOR_TEST);
      mat4.ortho(this.lightProj, -20.5, 20.5, -14.8, 14.8, 1.0, 62.0);
      mat4.lookAt(this.lightView, [snx * 24, sny * 24, snz * 24], [0, 0, 0], [0, 1, 0]);
      mat4.multiply(this.lightVP, this.lightProj, this.lightView);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.shadowProg);
      gl.uniformMatrix4fv(this.uShadow.lightVP, false, this.lightVP);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.cullFace(gl.BACK);

      for (let i = 0; i < this._opaqueIdx; i++) {
        const it = this._opaquePool[i];
        if (!it.castShadow) continue;
        gl.uniformMatrix4fv(this.uShadow.model, false, it.mat);
        gl.bindVertexArray(it.mesh.vao);
        if (it.mesh.indexType !== null) {
          gl.drawElements(gl.TRIANGLES, it.mesh.count, it.mesh.indexType, 0);
        } else {
          gl.drawArrays(gl.TRIANGLES, 0, it.mesh.count);
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // 2. Main viewport clear & sky gradient (supports Split-Screen scissor rects!)
    if (viewport) {
      gl.enable(gl.SCISSOR_TEST);
      gl.viewport(viewport.x, viewport.y, viewport.w, viewport.h);
      gl.scissor(viewport.x, viewport.y, viewport.w, viewport.h);
    } else {
      gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, this.width, this.height);
    }
    gl.clearColor(t.fogColor[0], t.fogColor[1], t.fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(this.skyProg);
    gl.uniform3fv(this.uSky.top, t.skyTop);
    gl.uniform3fv(this.uSky.horizon, t.skyHorizon);
    gl.uniform3fv(this.uSky.bottom, t.skyBottom);
    gl.uniform3f(this.uSky.sunDir, snx, sny, snz);
    gl.uniform3fv(this.uSky.sunCol, t.sunColor);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3. Opaque geometry pass
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.useProgram(this.mainProg);

    const um = this.uMain;
    gl.uniformMatrix4fv(um.vp, false, this.vpMat);
    gl.uniformMatrix4fv(um.lightVP, false, this.lightVP);
    gl.uniform3fv(um.camPos, this.camPos);
    gl.uniform3f(um.sunDir, snx, sny, snz);
    gl.uniform3fv(um.sunColor, t.sunColor);
    gl.uniform3fv(um.skyColor, t.hemiSky);
    gl.uniform3fv(um.groundColor, t.hemiGround);
    gl.uniform3fv(um.fogColor, t.fogColor);
    gl.uniform1f(um.fogNear, t.fogNear);
    gl.uniform1f(um.fogFar, t.fogFar);
    gl.uniform1f(um.shadowEnabled, this.shadowEnabled ? 1 : 0);

    // Upload point lights
    const lc = this.lights.length;
    gl.uniform1i(um.lightCount, lc);
    for (let i = 0; i < lc; i++) {
      const L = this.lights[i];
      this.lightPosRad[i * 4] = L.x;
      this.lightPosRad[i * 4 + 1] = L.y;
      this.lightPosRad[i * 4 + 2] = L.z;
      this.lightPosRad[i * 4 + 3] = L.radius;
      this.lightColInt[i * 4] = L.color[0];
      this.lightColInt[i * 4 + 1] = L.color[1];
      this.lightColInt[i * 4 + 2] = L.color[2];
      this.lightColInt[i * 4 + 3] = L.intensity;
    }
    gl.uniform4fv(um.lightPosRad, this.lightPosRad);
    gl.uniform4fv(um.lightColInt, this.lightColInt);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowEnabled ? this.shadowTex : this.textures.glow);
    gl.uniform1i(um.shadowMap, 1);
    gl.uniform1i(um.tex, 0);

    const drawItem = (it) => {
      if (it.noCull) gl.disable(gl.CULL_FACE);
      else gl.enable(gl.CULL_FACE);
      gl.uniformMatrix4fv(um.model, false, it.mat);
      gl.uniform4fv(um.color, it.color);
      gl.uniform3fv(um.emissive, it.emissive);
      gl.uniform2fv(um.uvScale, it.uvScale);
      gl.uniform2fv(um.uvOffset, it.uvOffset);
      gl.uniform1f(um.shininess, it.shininess);
      gl.uniform1f(um.specStrength, it.spec);
      gl.uniform1f(um.rimStrength, it.rim);
      gl.uniform1f(um.unlit, it.unlit ? 1 : 0);
      gl.uniform1f(um.receiveShadow, it.receiveShadow ? 1 : 0);
      if (it.tex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, it.tex);
        gl.uniform1f(um.useTex, 1);
      } else {
        gl.uniform1f(um.useTex, 0);
      }
      gl.bindVertexArray(it.mesh.vao);
      if (it.mesh.indexType !== null) {
        gl.drawElements(gl.TRIANGLES, it.mesh.count, it.mesh.indexType, 0);
      } else {
        gl.drawArrays(gl.TRIANGLES, 0, it.mesh.count);
      }
    };

    for (let i = 0; i < this._opaqueIdx; i++) {
      drawItem(this._opaquePool[i]);
    }

    // 4. Transparent geometry pass
    if (this._transIdx > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (let i = 0; i < this._transIdx; i++) {
        drawItem(this._transPool[i]);
      }
    }

    // 5. Additive glow particles
    if (this.partCount > 0) {
      gl.useProgram(this.partProg);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);

      gl.uniformMatrix4fv(this.uPart.vp, false, this.vpMat);
      gl.uniform3fv(this.uPart.camRight, this.camRight);
      gl.uniform3fv(this.uPart.camUp, this.camUp);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.textures.glow);
      gl.uniform1i(this.uPart.glow, 0);

      gl.bindVertexArray(this.partVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pPosBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.partPos.subarray(0, this.partCount * 3));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pSizeBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.partSize.subarray(0, this.partCount));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pColBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.partCol.subarray(0, this.partCount * 4));

      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.partCount);
    }

    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(null);
  }
}
