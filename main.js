import * as THREE from './vendor/three.module.js';

const CARD_W = 2.0;
const CARD_H = 3.17;
const CARD_D = 0.06;

const stage = document.querySelector('#stage');
const canvasWrap = document.querySelector('#canvasWrap');
const loading = document.querySelector('#loading');
const loadBar = document.querySelector('#loadBar');
const loadText = document.querySelector('#loadText');
const hint = document.querySelector('#hint');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
canvasWrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
camera.position.set(0, 0, 6.5);

const clock = new THREE.Clock();
const manager = new THREE.LoadingManager();
const textureLoader = new THREE.TextureLoader(manager);

const paths = {
  frontBg: '../素材库/正面/背景层.png',
  frontSubject: '../素材库/正面/主体层.png',
  frontLine: '../素材库/正面/线稿层.png',
  frontText: '../素材库/正面/文字层.png',
  backBg: '../素材库/反面/背景层.png',
  backLine: '../素材库/反面/线稿层.png',
  backText: '../素材库/反面/文字层.png',
  backQr: '../素材库/反面/二维码.png',
  laser: '../素材库/闪光素材/镭射彩虹.png',
  sweep: '../素材库/闪光素材/扫光_对角.png',
  sparkles: '../素材库/闪光素材/星光粒子.png',
  flare: '../素材库/闪光素材/星芒_大.png',
  aura: '../素材库/闪光素材/彩虹光晕.png'
};

const textures = {};

function tex(path, srgb = true) {
  const t = textureLoader.load(`${path}?v=4`);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  return t;
}

Object.entries(paths).forEach(([key, path]) => {
  textures[key] = tex(path);
});

manager.onProgress = (url, loaded, total) => {
  const pct = Math.round((loaded / Math.max(total, 1)) * 100);
  loadBar.style.width = `${pct}%`;
  loadText.textContent = `${pct}%`;
};

manager.onLoad = () => {
  loadBar.style.width = '100%';
  loadText.textContent = '100%';
  window.setTimeout(() => loading.classList.add('is-done'), 320);
};

manager.onError = (url) => {
  loadText.textContent = '素材加载失败';
  loadBar.style.background = '#ff6b6b';
  console.error('素材加载失败:', url);
};

const ambient = new THREE.AmbientLight(0xffffff, 1.4);
scene.add(ambient);

const key = new THREE.DirectionalLight(0xffe3bc, 3.6);
key.position.set(4, 6, 7);
scene.add(key);

const mintFill = new THREE.PointLight(0x8affc1, 24, 24, 2);
mintFill.position.set(-5, -2, 4);
scene.add(mintFill);

const roseRim = new THREE.PointLight(0xff719f, 18, 22, 2);
roseRim.position.set(4, -4, -3);
scene.add(roseRim);

const aura = new THREE.Sprite(new THREE.SpriteMaterial({
  map: textures.aura,
  color: 0xffd9a4,
  transparent: true,
  opacity: 0.14,
  depthWrite: false,
  blending: THREE.AdditiveBlending
}));
aura.scale.set(7.8, 7.8, 1);
aura.position.set(0, 0.1, -1.35);
scene.add(aura);

const card = new THREE.Group();
card.position.y = 0.08;
scene.add(card);

function roundedRectShape(w, h, radius) {
  const x = -w / 2;
  const y = -h / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + w - radius, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + radius);
  shape.lineTo(x + w, y + h - radius);
  shape.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  shape.lineTo(x + radius, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

const bodyGeo = new THREE.ExtrudeGeometry(roundedRectShape(CARD_W + 0.035, CARD_H + 0.035, 0.055), {
  depth: CARD_D,
  bevelEnabled: true,
  bevelSegments: 4,
  steps: 1,
  bevelSize: 0.012,
  bevelThickness: 0.012,
  curveSegments: 18
});
bodyGeo.translate(0, 0, -CARD_D / 2);

const bodyMat = new THREE.MeshPhysicalMaterial({
  color: 0x11151c,
  metalness: 0.92,
  roughness: 0.19,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  emissive: 0x070c0a,
  emissiveIntensity: 0.5
});
const body = new THREE.Mesh(bodyGeo, bodyMat);
card.add(body);

const edge = new THREE.LineSegments(
  new THREE.EdgesGeometry(bodyGeo, 24),
  new THREE.LineBasicMaterial({ color: 0xe6c47a, transparent: true, opacity: 0.24, depthWrite: false })
);
edge.renderOrder = 20;
card.add(edge);

const vert = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const frag = `
  precision highp float;
  uniform sampler2D uMap;
  uniform sampler2D uHoloMap;
  uniform vec2 uTilt;
  uniform vec2 uScroll;
  uniform float uDepth;
  uniform float uStrength;
  uniform float uHolo;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uFlipX;
  uniform float uGlow;
  uniform float uTwinkle;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    if (uFlipX > 0.5) uv.x = 1.0 - uv.x;

    vec2 puv = uv + uTilt * uDepth * uStrength + uScroll;
    if (puv.x < 0.0 || puv.x > 1.0 || puv.y < 0.0 || puv.y > 1.0) discard;

    vec4 tex = texture2D(uMap, puv);
    if (tex.a < 0.004) discard;

    vec2 huv = uv * vec2(1.28, 0.92) + vec2(uTime * 0.012, 0.0) + uTilt * 0.18;
    vec3 holo = texture2D(uHoloMap, fract(huv)).rgb;
    float mask = smoothstep(0.012, 0.44, tex.a);

    vec3 col = tex.rgb;
    col = mix(col, col * (0.42 + 1.22 * holo), uHolo * mask);

    vec3 normal = normalize(vec3(vUv - 0.5, 0.88));
    vec3 lightDir = normalize(vec3(uTilt * 2.2, 1.0));
    float sheen = pow(max(0.0, dot(normal, lightDir)), 10.0);
    col += holo * sheen * uGlow * mask;

    float tw = 1.0;
    if (uTwinkle > 0.5) {
      tw = 0.70 + 0.30 * sin(uTime * 3.4 + vUv.y * 34.0 + vUv.x * 21.0);
    }

    gl_FragColor = vec4(col, tex.a * uOpacity * tw);
  }
`;

const layerMaterials = [];

function layerMaterial(map, opts = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uHoloMap: { value: textures.laser },
      uTilt: { value: new THREE.Vector2() },
      uScroll: { value: new THREE.Vector2(opts.scrollX || 0, opts.scrollY || 0) },
      uDepth: { value: opts.depth ?? 0 },
      uStrength: { value: 1 },
      uHolo: { value: opts.holo ?? 0.2 },
      uOpacity: { value: opts.opacity ?? 1 },
      uTime: { value: 0 },
      uFlipX: { value: opts.flip ? 1 : 0 },
      uGlow: { value: opts.glow ?? 0 },
      uTwinkle: { value: opts.twinkle ?? 0 }
    },
    vertexShader: vert,
    fragmentShader: frag,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    toneMapped: false
  });
  mat.userData = {
    baseHolo: opts.holo ?? 0.2,
    baseOpacity: opts.opacity ?? 1,
    kind: opts.kind || 'layer'
  };
  layerMaterials.push(mat);
  return mat;
}

function makePlane(map, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, CARD_H), layerMaterial(map, opts));
  mesh.position.z = opts.z ?? 0;
  mesh.renderOrder = opts.order ?? 0;
  mesh.frustumCulled = false;
  return mesh;
}

const frontGroup = new THREE.Group();
frontGroup.position.z = 0.055;
card.add(frontGroup);

const frontBg = makePlane(textures.frontBg, { z: 0, depth: -0.04, holo: 0.10, glow: 0.05, order: 0, kind: 'bg' });
const frontSubject = makePlane(textures.frontSubject, { z: 0.002, depth: 0.20, holo: 0.30, glow: 0.12, order: 1, kind: 'subject' });
const frontLine = makePlane(textures.frontLine, { z: 0.004, depth: 0.20, holo: 0.72, glow: 0.42, opacity: 0.32, additive: true, twinkle: 0.2, order: 2, kind: 'line' });
const frontText = makePlane(textures.frontText, { z: 0.006, depth: 0, holo: 0.10, glow: 0.05, order: 3, kind: 'text' });
frontGroup.add(frontBg, frontSubject, frontLine, frontText);

const frontFx = new THREE.Group();
frontGroup.add(frontFx);

const frontSweep = makePlane(textures.sweep, { z: 0.008, depth: 0, holo: 0.0, opacity: 0.0, additive: true, order: 6, kind: 'sweep' });
const frontSparkles = makePlane(textures.sparkles, { z: 0.010, depth: 0.08, holo: 0.0, opacity: 0.0, additive: true, twinkle: 1.0, order: 7, kind: 'sparkle' });
frontFx.add(frontSweep, frontSparkles);

const flare = new THREE.Sprite(new THREE.SpriteMaterial({
  map: textures.flare,
  color: 0xffefc9,
  transparent: true,
  opacity: 0.0,
  depthWrite: false,
  blending: THREE.AdditiveBlending
}));
flare.scale.set(0.82, 0.82, 1);
flare.position.set(0.48, 0.72, 0.018);
flare.renderOrder = 9;
frontFx.add(flare);

const backGroup = new THREE.Group();
backGroup.position.z = -0.055;
backGroup.rotation.y = Math.PI;
card.add(backGroup);

const backBg = makePlane(textures.backBg, { z: 0, depth: -0.10, holo: 0.07, glow: 0.03, order: 0, kind: 'bg' });
const backLine = makePlane(textures.backLine, { z: 0.002, depth: 0.18, holo: 0.55, glow: 0.40, opacity: 0.56, additive: true, twinkle: 0.2, order: 1, kind: 'line' });
const backText = makePlane(textures.backText, { z: 0.004, depth: 0, holo: 0.06, glow: 0.04, order: 2, kind: 'text' });
const backQr = makePlane(textures.backQr, { z: 0.006, depth: 0, holo: 0, glow: 0, order: 3, kind: 'text' });
backGroup.add(backBg, backLine, backText, backQr);

const backFx = new THREE.Group();
backGroup.add(backFx);
const backSweep = makePlane(textures.sweep, { z: 0.008, depth: 0, holo: 0, opacity: 0, additive: true, order: 6, kind: 'sweep' });
const backSparkles = makePlane(textures.sparkles, { z: 0.010, depth: 0.06, holo: 0, opacity: 0, additive: true, twinkle: 1.0, order: 7, kind: 'sparkle' });
backFx.add(backSweep, backSparkles);

const state = {
  dragging: false,
  dragX: -0.045,
  dragY: 0,
  hoverX: 0,
  hoverY: 0,
  tiltX: -0.045,
  tiltY: 0,
  flip: 0,
  flipTarget: 0,
  flipped: false,
  auto: false,
  userZoom: 1,
  zoomTarget: 1,
  baseDist: 6.5,
  cardX: -0.08,
  cardY: 0.08,
  intro: 0,
  interacted: false
};

const sliders = {
  depth: 0.62,
  holo: 0.56,
  sweep: 0.58,
  spark: 0.62
};

const pointer = new THREE.Vector2(0.5, 0.5);
const activePointers = new Map();
let pinchStart = 0;
let pinchZoomStart = 1;
let lastDragX = 0;
let lastDragY = 0;

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function dampAngle(current, target, lambda, dt) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function updateCameraDistance() {
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const wide = window.innerWidth > 820;
  const vw = stage.clientWidth;
  const vh = Math.max(stage.clientHeight, 1);
  const safeTop = wide ? 82 : 74;
  const safeBottom = wide ? 112 : 330;
  const usableH = Math.max(280, vh - safeTop - safeBottom);
  const usableW = Math.max(220, vw - (wide ? 360 : 26));
  const fitH = (CARD_H / 2) / Math.tan(fov / 2) * (vh / usableH);
  const fitW = (CARD_W / 2) / (Math.tan(fov / 2) * camera.aspect) * (vw / usableW);
  state.baseDist = Math.max(fitH, fitW) * 1.02;
  state.cardX = wide ? -0.08 : 0;
  state.cardY = wide ? 0.08 : 0.2;
}

function resize() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(h, 1);
  camera.updateProjectionMatrix();
  updateCameraDistance();
}

function hideHint() {
  if (!state.interacted) {
    state.interacted = true;
    hint.classList.add('is-hidden');
  }
}

function setAuto(value) {
  state.auto = value;
  const btn = document.querySelector('#autoBtn');
  btn.setAttribute('aria-pressed', String(value));
}

function flipCard() {
  state.flipped = !state.flipped;
  state.flipTarget = state.flipped ? Math.PI : 0;
  const label = document.querySelector('#flipBtn span');
  label.textContent = state.flipped ? '看正面' : '翻面';
  hideHint();
}

function resetView() {
  state.dragX = -0.045;
  state.dragY = 0;
  state.hoverX = 0;
  state.hoverY = 0;
  state.zoomed = 1;
  state.userZoom = 1;
  state.zoomTarget = 1;
  state.flipped = false;
  state.flipTarget = 0;
  state.auto = false;
  setAuto(false);
  document.querySelector('#flipBtn span').textContent = '翻面';
}

function bindSlider(id, outId, key) {
  const input = document.querySelector(id);
  const out = document.querySelector(outId);
  const update = () => {
    sliders[key] = Number(input.value) / 100;
    out.textContent = input.value;
  };
  input.addEventListener('input', update);
  update();
}

bindSlider('#depthRange', '#depthOut', 'depth');
bindSlider('#holoRange', '#holoOut', 'holo');
bindSlider('#sweepRange', '#sweepOut', 'sweep');
bindSlider('#sparkRange', '#sparkOut', 'spark');

document.querySelector('#flipBtn').addEventListener('click', flipCard);
document.querySelector('#resetBtn').addEventListener('click', resetView);
document.querySelector('#autoBtn').addEventListener('click', () => setAuto(!state.auto));

renderer.domElement.addEventListener('pointerdown', (event) => {
  renderer.domElement.setPointerCapture(event.pointerId);
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  hideHint();
  if (activePointers.size === 1) {
    state.dragging = true;
    lastDragX = event.clientX;
    lastDragY = event.clientY;
  } else if (activePointers.size === 2) {
    const values = [...activePointers.values()];
    pinchStart = Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y);
    pinchZoomStart = state.zoomTarget;
    state.dragging = false;
  }
});

renderer.domElement.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX / window.innerWidth;
  pointer.y = event.clientY / window.innerHeight;

  if (activePointers.has(event.pointerId)) {
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }

  if (activePointers.size === 2) {
    const values = [...activePointers.values()];
    const dist = Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y);
    if (pinchStart > 0) {
      state.zoomTarget = clamp(pinchZoomStart * (pinchStart / dist), 0.78, 1.55);
    }
    return;
  }

  if (state.dragging) {
    const dx = event.clientX - lastDragX;
    const dy = event.clientY - lastDragY;
    lastDragX = event.clientX;
    lastDragY = event.clientY;
    state.dragY = clamp(state.dragY + dx * 0.0062, -0.82, 0.82);
    state.dragX = clamp(state.dragX + dy * 0.0042, -0.48, 0.48);
    if (state.auto) setAuto(false);
  }
});

function releasePointer(event) {
  activePointers.delete(event.pointerId);
  if (activePointers.size < 2) pinchStart = 0;
  if (activePointers.size === 0) state.dragging = false;
}

renderer.domElement.addEventListener('pointerup', releasePointer);
renderer.domElement.addEventListener('pointercancel', releasePointer);
renderer.domElement.addEventListener('lostpointercapture', releasePointer);
renderer.domElement.addEventListener('dblclick', flipCard);

renderer.domElement.addEventListener('wheel', (event) => {
  event.preventDefault();
  state.zoomTarget = clamp(state.zoomTarget + event.deltaY * 0.0009, 0.78, 1.55);
  hideHint();
}, { passive: false });

window.addEventListener('pointermove', (event) => {
  if (state.dragging || activePointers.size > 0) return;
  pointer.x = event.clientX / window.innerWidth;
  pointer.y = event.clientY / window.innerHeight;
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    flipCard();
  } else if (event.key.toLowerCase() === 'r') {
    resetView();
  }
});

window.addEventListener('resize', resize);
new ResizeObserver(resize).observe(stage);

function updateScene(dt, time) {
  const hoverTargetX = (pointer.y - 0.5) * -0.10;
  const hoverTargetY = (pointer.x - 0.5) * 0.16;

  if (!state.dragging) {
    state.hoverX = damp(state.hoverX, hoverTargetX, 2.8, dt);
    state.hoverY = damp(state.hoverY, hoverTargetY, 3.2, dt);
  } else {
    state.hoverX = damp(state.hoverX, 0, 4, dt);
    state.hoverY = damp(state.hoverY, 0, 4, dt);
  }

  if (state.auto && !state.dragging) {
    state.dragY = Math.sin(time * 0.55) * 0.20;
    state.dragX = Math.sin(time * 0.42) * 0.10 - 0.045;
  }

  state.tiltX = damp(state.tiltX, state.dragX + state.hoverX, 6.3, dt);
  state.tiltY = damp(state.tiltY, state.dragY + state.hoverY, 7.2, dt);
  state.flip = dampAngle(state.flip, state.flipTarget, 4.4, dt);
  state.intro = Math.min(1, state.intro + dt * 0.8);

  const easeIntro = 1 - Math.pow(1 - state.intro, 3);
  card.scale.setScalar(0.9 + 0.1 * easeIntro);
  card.position.x = damp(card.position.x, state.cardX, 5, dt);
  card.position.y = state.cardY + Math.sin(time * 0.8) * 0.014 + (1 - easeIntro) * -0.3;
  card.rotation.x = state.tiltX + Math.sin(time * 0.7) * 0.005;
  card.rotation.y = state.flip + state.tiltY + Math.sin(time * 0.5) * 0.006;

  state.zoomTarget = clamp(state.zoomTarget, 0.78, 1.55);
  const targetZ = state.baseDist * state.zoomTarget;
  camera.position.z = damp(camera.position.z, targetZ, 7, dt);
  camera.position.x = damp(camera.position.x, state.hoverY * 0.45, 3, dt);
  camera.position.y = damp(camera.position.y, -state.hoverX * 0.25, 3, dt);
  camera.lookAt(0, 0.03, 0);

  const tilt = new THREE.Vector2(state.tiltY * 0.58, -state.tiltX * 0.58);
  const holoFactor = 0.35 + sliders.holo * 1.15;
  const depthFactor = 0.25 + sliders.depth * 1.55;
  const sweepOpacity = 0.12 + sliders.sweep * 0.52;
  const sparkOpacity = 0.10 + sliders.spark * 0.58;
  const sweepScroll = ((time * 0.17) % 1.65) - 0.58;

  for (const mat of layerMaterials) {
    const u = mat.uniforms;
    u.uTime.value = time;
    u.uStrength.value = depthFactor;
    u.uHolo.value = mat.userData.baseHolo * holoFactor;
    if (mat.userData.kind === 'sweep') {
      u.uScroll.value.set(sweepScroll, 0);
      u.uOpacity.value = mat.userData.baseOpacity > 0 ? sweepOpacity : 0;
    } else if (mat.userData.kind === 'sparkle') {
      u.uScroll.value.set(Math.sin(time * 0.045) * 0.012, -time * 0.0035);
      u.uOpacity.value = sparkOpacity;
    }
  }

  for (const mat of frontGroup.children) {
    if (mat.isMesh) mat.material.uniforms.uTilt.value.copy(tilt);
  }
  for (const mat of backGroup.children) {
    if (mat.isMesh) mat.material.uniforms.uTilt.value.set(-tilt.x, -tilt.y);
  }

  frontSweep.material.uniforms.uOpacity.value = sweepOpacity;
  frontSparkles.material.uniforms.uOpacity.value = sparkOpacity;
  frontLine.material.uniforms.uOpacity.value = 0.34 + 0.10 * Math.sin(time * 2.2);
  backSweep.material.uniforms.uOpacity.value = sweepOpacity * 0.62;
  backSparkles.material.uniforms.uOpacity.value = sparkOpacity * 0.46;
  backLine.material.uniforms.uOpacity.value = 0.42 + 0.10 * Math.sin(time * 2.0 + 0.8);

  const frontVisible = Math.cos(state.flip) > -0.06;
  const backVisible = Math.cos(state.flip) < 0.06;
  frontFx.visible = frontVisible;
  backFx.visible = backVisible;

  flare.position.x = Math.sin(time * 0.36) * 0.54;
  flare.position.y = 0.38 + Math.cos(time * 0.29) * 0.84;
  flare.material.opacity = frontVisible ? 0.28 + 0.32 * Math.max(0, Math.sin(time * 1.7)) : 0;
  const flareScale = 0.62 + 0.26 * (0.5 + 0.5 * Math.sin(time * 2.3));
  flare.scale.set(flareScale, flareScale, 1);

  aura.material.opacity = 0.10 + 0.06 * Math.sin(time * 0.7);
  aura.rotation.z = Math.sin(time * 0.1) * 0.1;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  updateScene(dt, clock.elapsedTime);
  renderer.render(scene, camera);
}

resize();
animate();
