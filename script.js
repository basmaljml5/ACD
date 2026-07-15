const viewer = document.querySelector("#viewer");
const powerToggle = document.querySelector("#powerToggle");
const doorToggle = document.querySelector("#doorToggle");
const labelsToggle = document.querySelector("#labelsToggle");
const resetCamera = document.querySelector("#resetCamera");
const powerState = document.querySelector("#powerState");
const augerSpeed = document.querySelector("#augerSpeed");
const coolingState = document.querySelector("#coolingState");
const h1Temp = document.querySelector("#h1Temp");
const h2Temp = document.querySelector("#h2Temp");
const h3Temp = document.querySelector("#h3Temp");

let isPoweredOn = false;
let isControlDoorOpen = false;
let isVfdCoverOpen = false;
let labelsVisible = true;

const heaterTemps = [24, 24, 24];
const heaterTargets = [180, 195, 210];
let isMelting = false;
let isRunning = false;
let isEmergency = false;
let screwSpeed = 0;

const clickable = [];
const labels = [];
const animatedParts = {
  auger: [],
  fans: [],
  spool: [],
  motor: [],
  heaters: [],
  barrels: [],
  lights: [],
  displays: [],
  smoke: null,
};

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(45, viewer.clientWidth / viewer.clientHeight, 0.1, 100);
const defaultCameraPosition = new THREE.Vector3(7.9, 4.9, 8.7);
camera.position.copy(defaultCameraPosition);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(viewer.clientWidth, viewer.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewer.appendChild(renderer.domElement);

const pmremGenerator = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.background = new THREE.Color(0x222222);
const envMat = new THREE.MeshBasicMaterial({ color: 0xddeeff });
const lightPanel = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), envMat);
lightPanel.position.set(3, 8, 3); lightPanel.rotation.x = Math.PI / 2;
envScene.add(lightPanel);
const lightPanel2 = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), envMat);
lightPanel2.position.set(-3, 6, -3); lightPanel2.rotation.y = Math.PI / 2;
envScene.add(lightPanel2);
scene.environment = pmremGenerator.fromScene(envScene).texture;
pmremGenerator.dispose();

const labelRenderer = new THREE.CSS2DRenderer();
labelRenderer.setSize(viewer.clientWidth, viewer.clientHeight);
labelRenderer.domElement.style.position = "absolute";
labelRenderer.domElement.style.inset = "0";
labelRenderer.domElement.style.pointerEvents = "none";
viewer.appendChild(labelRenderer.domElement);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.set(0.25, 1.45, 0);
controls.minDistance = 1.5;
controls.maxDistance = 25;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const clock = new THREE.Clock();

// ========== AUDIO SYSTEM ==========
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

const _v3 = new THREE.Vector3();

const sfx = {
  motor: null,
  fan: null,
  motorGain: null,
  fanGain: null,
  motorBase: 0,
  fanBase: 0,
  motorPos: new THREE.Vector3(-3.07, 0.94, 0),
  fanPos: new THREE.Vector3(0.8, 0.05, 0),
  doorPos: new THREE.Vector3(0, 0, 0.605),
  maxDist: 5.0,
};

function createNoiseBuffer(duration) {
  var sr = audioCtx.sampleRate;
  var len = sr * duration;
  var buf = audioCtx.createBuffer(1, len, sr);
  var data = buf.getChannelData(0);
  for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function initMotorSound() {
  var osc1 = audioCtx.createOscillator();
  var osc2 = audioCtx.createOscillator();
  var gain = audioCtx.createGain();
  osc1.type = "sawtooth"; osc1.frequency.value = 80;
  osc2.type = "square"; osc2.frequency.value = 120;
  var lfo = audioCtx.createOscillator();
  lfo.type = "sine"; lfo.frequency.value = 6;
  var lfoGain = audioCtx.createGain();
  lfoGain.gain.value = 8;
  lfo.connect(lfoGain); lfoGain.connect(osc1.frequency);
  var filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass"; filter.frequency.value = 400; filter.Q.value = 2;
  osc1.connect(filter); osc2.connect(filter);
  filter.connect(gain); gain.connect(audioCtx.destination);
  gain.gain.value = 0;
  osc1.start(); osc2.start(); lfo.start();
  sfx.motor = { osc1: osc1, osc2: osc2, lfo: lfo, filter: filter };
  sfx.motorGain = gain;
}

function initFanSound() {
  var noise = audioCtx.createBufferSource();
  noise.buffer = createNoiseBuffer(2);
  noise.loop = true;
  var filter = audioCtx.createBiquadFilter();
  filter.type = "bandpass"; filter.frequency.value = 800; filter.Q.value = 0.5;
  var gain = audioCtx.createGain();
  noise.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination);
  gain.gain.value = 0;
  noise.start();
  sfx.fan = { noise: noise, filter: filter };
  sfx.fanGain = gain;
}

function playDoorSound() {
  if (audioCtx.state === "suspended") audioCtx.resume();
  var doorDist = camera.position.distanceTo(sfx.doorPos);
  var doorAtten = Math.max(0.15, 1 - doorDist / sfx.maxDist);
  var t = audioCtx.currentTime;
  var osc = audioCtx.createOscillator();
  var gain = audioCtx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(300, t);
  osc.frequency.exponentialRampToValueAtTime(80, t + 0.08);
  gain.gain.setValueAtTime(0.4 * doorAtten, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.start(); osc.stop(t + 0.15);

  var thud = audioCtx.createOscillator();
  var thudGain = audioCtx.createGain();
  thud.type = "sine";
  thud.frequency.setValueAtTime(100, t + 0.05);
  thud.frequency.exponentialRampToValueAtTime(40, t + 0.2);
  thudGain.gain.setValueAtTime(0.3 * doorAtten, t + 0.05);
  thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  thud.connect(thudGain); thudGain.connect(audioCtx.destination);
  thud.start(t + 0.05); thud.stop(t + 0.25);
}

function playPowerOnSound() {
  if (audioCtx.state === "suspended") audioCtx.resume();
  var t = audioCtx.currentTime;
  var click = audioCtx.createOscillator();
  var clickG = audioCtx.createGain();
  click.type = "square"; click.frequency.value = 1200;
  clickG.gain.setValueAtTime(0.15, t);
  clickG.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
  click.connect(clickG); clickG.connect(audioCtx.destination);
  click.start(t); click.stop(t + 0.02);

  var beep = audioCtx.createOscillator();
  var beepG = audioCtx.createGain();
  beep.type = "sine";
  beep.frequency.setValueAtTime(600, t + 0.05);
  beep.frequency.exponentialRampToValueAtTime(900, t + 0.2);
  beepG.gain.setValueAtTime(0.18, t + 0.05);
  beepG.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  beep.connect(beepG); beepG.connect(audioCtx.destination);
  beep.start(t + 0.05); beep.stop(t + 0.25);

  var relay = audioCtx.createOscillator();
  var relayG = audioCtx.createGain();
  relay.type = "sine"; relay.frequency.value = 120;
  relayG.gain.setValueAtTime(0.2, t + 0.3);
  relayG.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
  relay.connect(relayG); relayG.connect(audioCtx.destination);
  relay.start(t + 0.3); relay.stop(t + 0.4);
}

function setMotorVolume(vol) {
  if (!sfx.motorGain) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  sfx.motorBase = vol;
}

function setFanVolume(vol) {
  if (!sfx.fanGain) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  sfx.fanBase = vol;
}

function applySpatialAudio() {
  if (!sfx.motorGain || !sfx.fanGain) return;
  var camPos = camera.position;

  var mDist = camPos.distanceTo(sfx.motorPos);
  var mAtten = Math.max(0.08, 1 - mDist / sfx.maxDist);
  var mVol = sfx.motorBase * mAtten;
  sfx.motorGain.gain.linearRampToValueAtTime(mVol, audioCtx.currentTime + 0.05);
  if (sfx.motor) {
    sfx.motor.osc1.frequency.linearRampToValueAtTime(60 + mVol * 80, audioCtx.currentTime + 0.05);
    sfx.motor.osc2.frequency.linearRampToValueAtTime(90 + mVol * 100, audioCtx.currentTime + 0.05);
    sfx.motor.filter.frequency.linearRampToValueAtTime(200 + mVol * 600, audioCtx.currentTime + 0.05);
  }

  var fDist = camPos.distanceTo(sfx.fanPos);
  var fAtten = Math.max(0.08, 1 - fDist / sfx.maxDist);
  var fVol = sfx.fanBase * fAtten;
  sfx.fanGain.gain.linearRampToValueAtTime(fVol, audioCtx.currentTime + 0.05);
}

initMotorSound();
initFanSound();

// Resume audio context on first user interaction
document.addEventListener("click", function resumeAudio() {
  if (audioCtx.state === "suspended") audioCtx.resume();
  document.removeEventListener("click", resumeAudio);
}, { once: true });

const materials = {
  white: new THREE.MeshStandardMaterial({ color: 0xddddd4, roughness: 0.66, metalness: 0.04 }),
  green: new THREE.MeshStandardMaterial({ color: 0x35d94f, roughness: 0.28, metalness: 0.2 }),
  darkGreen: new THREE.MeshStandardMaterial({ color: 0x14a83b, roughness: 0.34, metalness: 0.18 }),
  metal: new THREE.MeshStandardMaterial({ color: 0xaeb6ae, roughness: 0.34, metalness: 0.64 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x333835, roughness: 0.42, metalness: 0.58 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x171a18, roughness: 0.7, metalness: 0.08 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xffaa21, roughness: 0.34, metalness: 0.14 }),
  orange: new THREE.MeshStandardMaterial({ color: 0xff4400, emissive: 0x441100, roughness: 0.3, metalness: 0.1 }),
  red: new THREE.MeshStandardMaterial({ color: 0xf02b26, roughness: 0.36, metalness: 0.08 }),
  greenLight: new THREE.MeshStandardMaterial({ color: 0x00ff44, emissive: 0x003300, roughness: 0.26 }),
  redLight: new THREE.MeshStandardMaterial({ color: 0xff2d2a, emissive: 0x2b0303, roughness: 0.28 }),
  blackGlass: new THREE.MeshStandardMaterial({ color: 0x050706, emissive: 0x050706, roughness: 0.2, metalness: 0.2 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x1597ff, roughness: 0.36, metalness: 0.16 }),
  copper: new THREE.MeshStandardMaterial({ color: 0xe48732, roughness: 0.28, metalness: 0.58 }),
  cage: new THREE.MeshBasicMaterial({ color: 0x596460, transparent: true, opacity: 0.5, wireframe: true }),
  glass: new THREE.MeshPhysicalMaterial({
    color: 0xc9e3e7,
    roughness: 0.08,
    transmission: 0.55,
    transparent: true,
    opacity: 0.32,
  }),
};

function box(size, position, material, parent = scene, castShadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(radiusTop, radiusBottom, height, position, material, parent = scene, radialSegments = 36) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function roundedButton(x, y, colorMat, parent, name) {
  const base = cylinder(0.135, 0.135, 0.06, [x, y, 0.09], materials.darkMetal, parent, 32);
  base.rotation.x = Math.PI / 2; base.castShadow = false;
  const cap = cylinder(0.105, 0.105, 0.065, [x, y, 0.15], colorMat, parent, 32);
  cap.rotation.x = Math.PI / 2;
  cap.userData.action = name;
  clickable.push(cap);
  return cap;
}

function createLabel(text, position, parent = scene) {
  const div = document.createElement("div");
  div.className = "label";
  div.textContent = text;
  const label = new THREE.CSS2DObject(div);
  label.position.set(...position);
  parent.add(label);
  labels.push(div);
  return label;
}

function addTextPlane(text, position, size, color, parent, align = "center", fontSize) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.font = "700 " + (fontSize || 74) + "px Segoe UI, Arial";
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, align === "center" ? 512 : 24, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function addRibbedMotor(parent) {
  const group = new THREE.Group();
  group.position.set(-3.25, 0.25, 0);
  parent.add(group);

  const motorGreen = materials.green;
  const motorDark = materials.darkGreen;
  const screwMat = new THREE.MeshStandardMaterial({ color: 0xd7d9d4, roughness: 0.3, metalness: 0.75 });

  const gearbox = box([0.9, 0.78, 0.92], [0.18, 0.26, 0], motorGreen, group);
  box([0.62, 0.06, 0.72], [0.18, 0.69, 0], motorDark, group);
  box([0.78, 0.1, 0.12], [0.18, -0.18, 0.46], motorGreen, group);
  box([0.78, 0.1, 0.12], [0.18, -0.18, -0.46], motorGreen, group);

  const lowerFins = [-0.22, -0.06, 0.1, 0.26, 0.42];
  lowerFins.forEach((x) => box([0.055, 0.54, 0.12], [x, 0.05, -0.53], motorDark, group));

  const frontFlange = cylinder(0.35, 0.35, 0.12, [0.68, 0.32, 0], motorGreen, group, 48);
  frontFlange.rotation.z = Math.PI / 2;
  const bearing = cylinder(0.22, 0.22, 0.08, [0.75, 0.32, 0], materials.darkMetal, group, 48);
  bearing.rotation.z = Math.PI / 2;
  const shaft = cylinder(0.105, 0.105, 0.86, [1.16, 0.32, 0], materials.metal, group, 36);
  shaft.rotation.z = Math.PI / 2;
  const shaftTip = cylinder(0.125, 0.095, 0.08, [1.62, 0.32, 0], materials.metal, group, 36);
  shaftTip.rotation.z = Math.PI / 2;

  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    const bolt = cylinder(0.035, 0.035, 0.035, [0.76, 0.32 + Math.cos(angle) * 0.27, Math.sin(angle) * 0.27], screwMat, group, 16);
    bolt.rotation.z = Math.PI / 2;
  }

  const motorBody = cylinder(0.47, 0.47, 1.15, [0, 1.22, 0], motorGreen, group, 64);
  const bottomRing = cylinder(0.5, 0.5, 0.12, [0, 0.62, 0], motorGreen, group, 64);
  const topCap = cylinder(0.62, 0.62, 0.34, [0, 1.98, 0], motorGreen, group, 64);
  const topDome = cylinder(0.56, 0.62, 0.18, [0, 2.24, 0], motorGreen, group, 64);

  for (let i = 0; i < 22; i += 1) {
    const angle = (i / 22) * Math.PI * 2;
    const x = Math.cos(angle) * 0.49;
    const z = Math.sin(angle) * 0.49;
    const fin = box([0.045, 1.08, 0.13], [x, 1.22, z], motorDark, group);
    fin.rotation.y = -angle;
  }

  const grilleBase = cylinder(0.43, 0.43, 0.025, [0, 2.42, 0], motorDark, group, 56);
  const grilleRing = cylinder(0.48, 0.48, 0.035, [0, 2.445, 0], motorGreen, group, 56);
  const centerBoss = cylinder(0.15, 0.15, 0.07, [0, 2.49, 0], motorGreen, group, 40);
  const centerHole = cylinder(0.065, 0.065, 0.075, [0, 2.535, 0], materials.rubber, group, 32);
  animatedParts.motor.push(grilleBase);

  for (let i = -4; i <= 4; i += 1) {
    const barA = box([0.62, 0.018, 0.025], [i * 0.09, 2.51, 0], screwMat, group);
    barA.rotation.y = Math.PI / 4;
    const barB = box([0.62, 0.018, 0.025], [i * 0.09, 2.515, 0], screwMat, group);
    barB.rotation.y = -Math.PI / 4;
  }

  const terminalBox = box([0.48, 0.55, 0.58], [-0.54, 1.07, 0.42], motorGreen, group);
  box([0.42, 0.42, 0.04], [-0.55, 1.07, 0.73], motorDark, group);
  const cableGland = cylinder(0.08, 0.08, 0.025, [-0.55, 1.05, 0.765], motorDark, group, 28);
  cableGland.rotation.x = Math.PI / 2;
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.55, 1.05, 0.79),
    new THREE.Vector3(-0.88, 0.88, 0.72),
    new THREE.Vector3(-1.15, 0.58, 0.38),
  ]);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 22, 0.018, 8, false), materials.rubber);
  cable.castShadow = true;
  group.add(cable);

  const screwPositions = [
    [-0.78, 1.31, 0.75],
    [-0.32, 1.31, 0.75],
    [-0.78, 0.83, 0.75],
    [-0.32, 0.83, 0.75],
    [-0.22, 1.78, 0.47],
    [0.39, 1.42, -0.43],
  ];
  screwPositions.forEach((position) => {
    const screw = cylinder(0.035, 0.035, 0.026, position, screwMat, group, 16);
    screw.rotation.x = Math.PI / 2;
  });

  box([0.22, 0.18, 0.22], [-0.32, -0.23, 0.34], motorGreen, group);
  box([0.22, 0.18, 0.22], [0.62, -0.23, 0.34], motorGreen, group);
  box([0.22, 0.18, 0.22], [-0.32, -0.23, -0.34], motorGreen, group);
  box([0.22, 0.18, 0.22], [0.62, -0.23, -0.34], motorGreen, group);
  return group;
}



/**
 * Creates a MAXGE SGC1-D0910W magnetic contactor.
 * @param {THREE.Group} parent - Parent group to attach to
 * @param {Object} opts - { x, y, z } position
 * @returns {Object} { blueCore } for animation
 */
function createMaxgeContactor(parent, opts) {
  var cx = opts.x, cy = opts.y, cz = opts.z;

  var S = 0.01;
  var cW = 45 * S, cH = 75 * S, cD = 82 * S;

  var g = new THREE.Group();
  g.position.set(cx, cy, cz);
  parent.add(g);

  // Materials
  var bodyMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.6, metalness: 0.05 }); // Ivory white
  var greyMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.05 });
  var metalMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.3, metalness: 0.8 });
  var darkBlueMat = new THREE.MeshStandardMaterial({ color: 0x112255, roughness: 0.3 }); // Indicator window
  var whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }); // Plunger
  var fRedMat = new THREE.MeshStandardMaterial({ color: 0xcc0000, roughness: 0.6 }); // Red ferrule
  var fBlkMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 }); // Black ferrule
  var wRedMat = new THREE.MeshStandardMaterial({ color: 0xaa0000, roughness: 0.5 }); // Red wire
  var wBlkMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 }); // Black wire
  var darkMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4 });

  function b(dims, pos, mat, grp) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(dims[0], dims[1], dims[2]), mat);
    m.position.set(pos[0], pos[1], pos[2]); (grp || g).add(m); return m;
  }
  function cyl(rT, rB, h, pos, mat, seg) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, h, seg || 12), mat);
    m.position.set(pos[0], pos[1], pos[2]); g.add(m); return m;
  }

  // 1. BACK BASE (Mounts to DIN rail)
  b([cW, cH, 5*S], [0, 0, -cD/2 + 2.5*S], bodyMat);

  // 2. MAIN CENTER BLOCK
  b([cW, 50*S, 50*S], [0, 0, -cD/2 + 30*S], bodyMat);

  // 3. TERMINAL BLOCKS (Top & Bottom)
  b([cW, 12.5*S, 20*S], [0, 31.25*S, -cD/2 + 15*S], bodyMat); // Top floor
  b([cW, 12.5*S, 20*S], [0, -31.25*S, -cD/2 + 15*S], bodyMat); // Bottom floor

  var finW = 1.5 * S;
  var finXs = [-21.75*S, -13.5*S, -4.5*S, 4.5*S, 13.5*S, 21.75*S]; 
  var slotCols = [-18, -9, 0, 9, 18]; 
  
  finXs.forEach(function(fx) {
    b([finW, 12.5*S, 30*S], [fx, 31.25*S, -cD/2 + 40*S], bodyMat); // Top fin
    b([finW, 12.5*S, 30*S], [fx, -31.25*S, -cD/2 + 40*S], bodyMat); // Bottom fin
  });

  // 4. FRONT FACE BLOCK
  b([cW, 45*S, 27*S], [0, 0, -cD/2 + 68.5*S], bodyMat);

  // 5. MAXGE FACEPLATE DETAILS
  b([35*S, 25*S, 2*S], [0, 2*S, 42*S], bodyMat); // Raised central area

  var wW = 20*S, wH = 8*S;
  b([wW, wH, 0.1*S], [0, 6*S, 42.1*S], darkBlueMat); // Window cutout
  
  var plunger = b([3*S, wH - 1*S, 1*S], [0, 6*S, 42.5*S], whiteMat); // Plunger
  plunger.castShadow = true;

  for (var i = 0; i < 8; i++) {
    cyl(0.7*S, 0.7*S, 0.5*S, [-10.5*S + i*3*S, 14*S, 43*S], greyMat, 8).rotation.x = Math.PI/2;
  }

  // Canvas Labels
  var maxgeC = document.createElement("canvas"); maxgeC.width = 120; maxgeC.height = 40;
  var mcx = maxgeC.getContext("2d");
  mcx.fillStyle = "#E48B00"; mcx.font = "bold 34px Arial"; mcx.textAlign = "center"; mcx.textBaseline = "middle";
  mcx.fillText("MAXGE", 60, 20);
  var maxgeMesh = new THREE.Mesh(new THREE.PlaneGeometry(16*S, 5.3*S), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(maxgeC), transparent: true }));
  maxgeMesh.position.set(0, -2*S, 43.01*S);
  g.add(maxgeMesh);

  var sideC = document.createElement("canvas"); sideC.width = 200; sideC.height = 30;
  var scx = sideC.getContext("2d");
  scx.fillStyle = "#888888"; scx.font = "bold 22px Arial"; scx.textAlign = "center"; scx.textBaseline = "middle";
  scx.fillText("SGC1-D0910W", 100, 15);
  var sideMesh = new THREE.Mesh(new THREE.PlaneGeometry(26*S, 4*S), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sideC), transparent: true }));
  sideMesh.rotation.z = Math.PI/2;
  sideMesh.position.set(-19*S, 2*S, 41.01*S);
  g.add(sideMesh);

  var topLblC = document.createElement("canvas"); topLblC.width = 450; topLblC.height = 30;
  var tcx = topLblC.getContext("2d");
  tcx.fillStyle = "#555555"; tcx.font = "bold 22px Arial"; tcx.textAlign = "center"; tcx.textBaseline = "middle";
  ["A1", "1/L1", "3/L2", "5/L3", "A2"].forEach(function(lbl, i) { tcx.fillText(lbl, 45 + i*90, 15); });
  var topLblMesh = new THREE.Mesh(new THREE.PlaneGeometry(45*S, 3*S), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(topLblC), transparent: true }));
  topLblMesh.position.set(0, 18*S, 41.01*S);
  g.add(topLblMesh);

  var botLblC = document.createElement("canvas"); botLblC.width = 450; botLblC.height = 30;
  var bcx = botLblC.getContext("2d");
  bcx.fillStyle = "#555555"; bcx.font = "bold 22px Arial"; bcx.textAlign = "center"; bcx.textBaseline = "middle";
  ["A2", "2/T1", "4/T2", "6/T3", "14 NO"].forEach(function(lbl, i) { bcx.fillText(lbl, 45 + i*90, 15); });
  var botLblMesh = new THREE.Mesh(new THREE.PlaneGeometry(45*S, 3*S), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(botLblC), transparent: true }));
  botLblMesh.position.set(0, -18*S, 41.01*S);
  g.add(botLblMesh);

  // 6. SCREWS & TERMINALS
  var screwZ = -16*S;
  function addTerminalScrew(x, y) {
    b([6.5*S, 6.5*S, 1*S], [x, y, screwZ + 0.5*S], metalMat);
    var sh = cyl(2.5*S, 2.5*S, 2*S, [x, y, screwZ + 2*S], metalMat, 12);
    sh.rotation.x = Math.PI/2;
    b([3*S, 0.8*S, 0.5*S], [x, y, screwZ + 3*S], darkMat);
    b([0.8*S, 3*S, 0.5*S], [x, y, screwZ + 3*S], darkMat);
  }

  slotCols.forEach(function(sx) {
    addTerminalScrew(sx * S, 32*S);
    addTerminalScrew(sx * S, -32*S);
  });

  // 7. WIRES & FERRULES
  var topWireSpecs = [
    { wm: wRedMat, fm: fRedMat, th: 0.010, fr: 0.015, sy: 38*S }, // A1 (thin)
    { wm: wBlkMat, fm: fBlkMat, th: 0.018, fr: 0.025, sy: 38*S }, // L1 (thick)
    { wm: wBlkMat, fm: fBlkMat, th: 0.018, fr: 0.025, sy: 38*S }, // L2
    { wm: wRedMat, fm: fRedMat, th: 0.018, fr: 0.025, sy: 38*S }, // L3
    { wm: wRedMat, fm: fRedMat, th: 0.010, fr: 0.015, sy: 38*S }  // A2
  ];
  var botWireSpecs = [
    { wm: wRedMat, fm: fRedMat, th: 0.010, fr: 0.015, sy: -38*S }, // A2
    { wm: wBlkMat, fm: fRedMat, th: 0.018, fr: 0.025, sy: -38*S }, // T1
    { wm: wRedMat, fm: fRedMat, th: 0.018, fr: 0.025, sy: -38*S }, // T2
    { wm: wBlkMat, fm: fRedMat, th: 0.018, fr: 0.025, sy: -38*S }, // T3
    { wm: wRedMat, fm: fRedMat, th: 0.018, fr: 0.025, sy: -38*S }  // NO
  ];

  function drawWire(x, startY, dirY, spec, ductY) {
    var fZ = screwZ;
    var sleeve = cyl(spec.fr, spec.fr, 8*S, [x, startY, fZ], spec.fm, 12);
    cyl(spec.fr*0.6, spec.fr*0.6, 6*S, [x, startY - dirY*7*S, fZ], metalMat, 8);

    var wStartY = startY + dirY * 4*S;
    var start = [x, wStartY, fZ];
    var end = [x + dirY*0.02, ductY, 9*S];
    var through = [x, (start[1]+end[1])/2, fZ + 0.05];
    var curve = new THREE.CatmullRomCurve3([new THREE.Vector3(...start), new THREE.Vector3(...through), new THREE.Vector3(...end)]);
    var wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, spec.th, 10, false), spec.wm);
    g.add(wire);
  }

  topWireSpecs.forEach(function(spec, i) { drawWire(slotCols[i]*S, spec.sy, 1, spec, 0.52); });
  botWireSpecs.forEach(function(spec, i) { drawWire(slotCols[i]*S, spec.sy, -1, spec, -0.52); });

  return {
    blueCore: plunger,
    setContact: function(on) {
      var baseZ = 42.5*S;
      var activeZ = baseZ - 4*S;
      plunger.position.z += ((on ? activeZ : baseZ) - plunger.position.z) * 0.2;
    }
  };
}

/**
 * Creates a FOTEK SSR-40 DA solid state relay.
 * @param {THREE.Group} parent - Parent group
 * @param {Object} opts - { x, y, z } position in scene units (1mm = 0.01)
 * @returns {Object} { ledOn }
 */
function createFotekSSR(parent, opts) {
  var S = 0.01;
  var cx = opts.x, cy = opts.y, cz = opts.z;
  var W = 42 * S, H = 56 * S, D = 28 * S;

  var g = new THREE.Group();
  g.position.set(cx, cy, cz);
  parent.add(g);

  // Materials
  var baseMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.3, metalness: 0.8 });
  var plasticMat = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.6, metalness: 0.05 });
  var scrMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.2, metalness: 0.9 });
  var termMat = new THREE.MeshStandardMaterial({ color: 0xb0b0b0, roughness: 0.4, metalness: 0.8 });
  var darkMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4 });
  var ledBodyMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8, emissive: 0xff0000, emissiveIntensity: 0 });

  function b(dims, pos, mat, grp) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(dims[0], dims[1], dims[2]), mat);
    m.position.set(pos[0], pos[1], pos[2]); (grp || g).add(m); return m;
  }
  function cyl(rT, rB, h, pos, mat, seg) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(rT, rB, h, seg || 12), mat);
    m.position.set(pos[0], pos[1], pos[2]); g.add(m); return m;
  }

  // 1. Metal Base Plate
  var baseShape = new THREE.Shape();
  baseShape.moveTo(-W/2, -H/2 - 4*S);
  baseShape.lineTo(-3*S, -H/2 - 4*S);
  baseShape.absarc(0, -H/2 - 4*S, 2.5*S, Math.PI, 0, true);
  baseShape.lineTo(W/2, -H/2 - 4*S);
  baseShape.lineTo(W/2, H/2 + 4*S);
  baseShape.lineTo(3*S, H/2 + 4*S);
  baseShape.absarc(0, H/2 + 4*S, 2.5*S, 0, Math.PI, true);
  baseShape.lineTo(-W/2, H/2 + 4*S);
  
  var baseGeo = new THREE.ExtrudeGeometry(baseShape, { depth: 3*S, bevelEnabled: true, bevelSize: 0.5*S, bevelThickness: 0.5*S, curveSegments: 12 });
  var baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.z = -D/2;
  g.add(baseMesh);

  cyl(3*S, 3*S, 4*S, [0, H/2 + 4*S, -D/2 + 3*S], scrMat, 16).rotation.x = Math.PI/2;
  cyl(3*S, 3*S, 4*S, [0, -H/2 - 4*S, -D/2 + 3*S], scrMat, 16).rotation.x = Math.PI/2;

  // 2. Plastic Body
  b([W, 30*S, 20*S], [0, 0, -D/2 + 13*S], plasticMat); // Main center block (front face is at -D/2 + 23*S)
  
  b([3*S, 15*S, 18*S], [-W/2 + 1.5*S, H/2 - 7.5*S, -D/2 + 12*S], plasticMat);
  b([3*S, 15*S, 18*S], [W/2 - 1.5*S, H/2 - 7.5*S, -D/2 + 12*S], plasticMat);
  b([12*S, 15*S, 18*S], [0, H/2 - 7.5*S, -D/2 + 12*S], plasticMat);
  
  b([3*S, 15*S, 18*S], [-W/2 + 1.5*S, -H/2 + 7.5*S, -D/2 + 12*S], plasticMat);
  b([3*S, 15*S, 18*S], [W/2 - 1.5*S, -H/2 + 7.5*S, -D/2 + 12*S], plasticMat);
  b([12*S, 15*S, 18*S], [0, -H/2 + 7.5*S, -D/2 + 12*S], plasticMat);

  b([12*S, 12*S, 2*S], [-W/2 + 10.5*S, H/2 - 6*S, -D/2 + 4*S], termMat);
  b([12*S, 12*S, 2*S], [W/2 - 10.5*S, H/2 - 6*S, -D/2 + 4*S], termMat);
  b([12*S, 12*S, 2*S], [-W/2 + 10.5*S, -H/2 + 6*S, -D/2 + 4*S], termMat);
  b([12*S, 12*S, 2*S], [W/2 - 10.5*S, -H/2 + 6*S, -D/2 + 4*S], termMat);

  // 3. Screws
  function addScrew(x, y, z) {
    b([9.5*S, 9.5*S, 1.5*S], [x, y, z + 0.75*S], scrMat);
    var head = cyl(3.5*S, 3.5*S, 2*S, [x, y, z + 2.5*S], scrMat, 16);
    head.rotation.x = Math.PI/2;
    b([4.5*S, 1.2*S, 0.5*S], [x, y, z + 3.5*S], darkMat);
    b([1.2*S, 4.5*S, 0.5*S], [x, y, z + 3.5*S], darkMat);
  }
  addScrew(-W/2 + 10.5*S, H/2 - 6*S, -D/2 + 5*S);
  addScrew(W/2 - 10.5*S, H/2 - 6*S, -D/2 + 5*S);
  addScrew(-W/2 + 10.5*S, -H/2 + 6*S, -D/2 + 5*S);
  addScrew(W/2 - 10.5*S, -H/2 + 6*S, -D/2 + 5*S);

  // 4. Transparent Plastic Covers
  var cvShape = new THREE.Shape();
  cvShape.moveTo(-W/2, -7.5*S); cvShape.lineTo(W/2, -7.5*S);
  cvShape.lineTo(W/2, 7.5*S); cvShape.lineTo(4.5*S, 7.5*S);
  cvShape.absarc(0, 7.5*S, 4.5*S, 0, Math.PI, true);
  cvShape.lineTo(-W/2, 7.5*S);
  var hL = new THREE.Path(); hL.absarc(-W/2 + 10.5*S, 1.5*S, 3.5*S, 0, Math.PI*2, true); cvShape.holes.push(hL);
  var hR = new THREE.Path(); hR.absarc(W/2 - 10.5*S, 1.5*S, 3.5*S, 0, Math.PI*2, true); cvShape.holes.push(hR);

  var cvGeo = new THREE.ExtrudeGeometry(cvShape, { depth: 1*S, bevelEnabled: false, curveSegments: 16 });
  var cvMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide });
  
  var topCov = new THREE.Mesh(cvGeo, cvMat); topCov.position.set(0, H/2 - 7.5*S, -D/2 + 21*S); g.add(topCov);
  var botCov = new THREE.Mesh(cvGeo, cvMat); botCov.rotation.z = Math.PI; botCov.position.set(0, -H/2 + 7.5*S, -D/2 + 21*S); g.add(botCov);

  // 5. LED
  var ledZ = -D/2 + 23*S;
  var led = cyl(2.5*S, 2.5*S, 1*S, [W/2 - 8*S, -H/2 + 11*S, ledZ], ledBodyMat, 16);
  led.rotation.x = Math.PI/2;
  var ledLight = new THREE.PointLight(0xff0000, 0, 0.08);
  ledLight.position.set(W/2 - 8*S, -H/2 + 11*S, ledZ + 1*S);
  g.add(ledLight);

  // 6. Sticker
  var sc = document.createElement("canvas"); sc.width = 450; sc.height = 300;
  var sx = sc.getContext("2d");
  var grd = sx.createLinearGradient(0,0,450,300);
  grd.addColorStop(0, "#d8dcd8"); grd.addColorStop(1, "#a8aca8");
  sx.fillStyle = grd; sx.fillRect(0,0,450,300);
  sx.textBaseline = "middle";

  sx.fillStyle = "#111"; sx.textAlign = "left";
  sx.font = "bold 20px Arial"; sx.fillText("1", 20, 30); 
  sx.font = "bold 26px Arial"; sx.fillText("~", 50, 32);
  sx.textAlign = "center"; 
  sx.font = "bold 20px Arial"; sx.fillText("24 ~ 380VAC", 225, 30);
  sx.textAlign = "right"; 
  sx.font = "bold 26px Arial"; sx.fillText("~", 400, 32);
  sx.font = "bold 20px Arial"; sx.fillText("2", 430, 30);

  sx.strokeStyle = "#111"; sx.lineWidth = 2.5;
  sx.beginPath(); sx.moveTo(35, 45); sx.lineTo(165, 45); sx.stroke();
  sx.beginPath(); sx.moveTo(285, 45); sx.lineTo(415, 45); sx.stroke();
  sx.beginPath(); sx.moveTo(165, 45); sx.lineTo(190, 20); sx.stroke();
  sx.beginPath(); sx.moveTo(210, 45); sx.lineTo(285, 45); sx.stroke();

  sx.fillStyle = "#E30613"; sx.textAlign = "left";
  sx.font = "bold 44px Arial"; sx.fillText("FOTEK", 20, 110);
  sx.fillStyle = "#111"; 
  sx.font = "bold 42px Arial"; sx.fillText("SSR-40 DA", 20, 160);
  sx.font = "italic bold 18px Arial"; sx.fillText("Solid State Module", 20, 195);
  sx.font = "bold 16px Arial"; sx.fillText("Made in Taiwan", 20, 220);
  
  sx.textAlign = "right";
  sx.font = "bold 36px Arial"; sx.fillText("CE", 420, 155);

  sx.strokeStyle = "#111"; sx.lineWidth = 2; sx.strokeRect(260, 200, 80, 28);
  sx.textAlign = "center";
  sx.font = "bold 18px Arial"; sx.fillText("Input", 300, 214);
  sx.beginPath(); sx.moveTo(215, 214); sx.lineTo(260, 214); sx.stroke();
  sx.beginPath(); sx.moveTo(340, 214); sx.lineTo(410, 214); sx.stroke();

  sx.textAlign = "left"; sx.font = "bold 20px Arial"; sx.fillText("4", 20, 270); 
  sx.textAlign = "right"; sx.fillText("3", 430, 270);
  sx.textAlign = "center"; sx.fillText("3 - 32VDC", 300, 255);
  sx.font = "bold 24px Arial"; sx.textAlign = "left"; sx.fillText("-", 45, 270); 
  sx.textAlign = "right"; sx.fillText("+", 405, 270);

  var stickerTex = new THREE.CanvasTexture(sc); stickerTex.anisotropy = 8;
  var sticker = new THREE.Mesh(new THREE.PlaneGeometry(W - 4*S, 30*S - 2*S), new THREE.MeshBasicMaterial({ map: stickerTex }));
  // PULL STICKER FORWARD SO IT IS VISIBLE! Front of block is at -D/2 + 23*S
  sticker.position.set(0, 0, -D/2 + 23*S + 0.002);
  g.add(sticker);

  var control = { ledBodyMat: ledBodyMat, ledLight: ledLight, group: g };
  Object.defineProperty(control, 'ledOn', { 
    get: function() { return ledBodyMat.emissiveIntensity > 0; }, 
    set: function(v) { ledBodyMat.emissiveIntensity = v ? 2.5 : 0; ledLight.intensity = v ? 0.4 : 0; } 
  });
  return control;
}

/**
 * Creates a hyper-realistic Schneider ATV12H037M2 VFD with full control panel.
 * Dimensions: 72mm × 142mm × 100mm (body 30mm + heatsink 10mm, cabinet-adapted).
 * @param {THREE.Group} parent - Parent group
 * @param {Object} opts - { x, y, z } position (scene units, S=0.01)
 * @returns {Object} { texture, updateVFD(speed, blank) }
 */
function createUltraRealisticVFD(parent, opts) {
  var S = 0.01;
  var cx = opts.x, cy = opts.y, cz = opts.z;
  var W = 72 * S, H = 142 * S, BD = 40 * S, HD = 10 * S;

  // -- Grain texture for industrial plastic finish --
  var grainCanvas = document.createElement("canvas");
  grainCanvas.width = 256; grainCanvas.height = 256;
  var gctx = grainCanvas.getContext("2d");
  gctx.fillStyle = "#eee8dc"; gctx.fillRect(0, 0, 256, 256);
  for (var gi = 0; gi < 6000; gi++) {
    var v = Math.floor(Math.random() * 32 - 10 + 168);
    gctx.fillStyle = "rgba(" + v + "," + Math.max(120, v - 7) + "," + Math.max(100, v - 18) + ",0.16)";
    gctx.fillRect(Math.floor(Math.random() * 256), Math.floor(Math.random() * 256), 1, 2);
  }
  var grainTex = new THREE.CanvasTexture(grainCanvas);
  grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
  grainTex.repeat.set(2, 4);

  // -- Materials --
  var bodyMat = new THREE.MeshStandardMaterial({ color: 0xeee8dc, roughness: 0.62, metalness: 0.04, map: grainTex });
  var hsMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.85, metalness: 0.3 });
  var bezelMat = new THREE.MeshStandardMaterial({ color: 0xe8e1d3, roughness: 0.68, metalness: 0.02 });
  var raisedMat = new THREE.MeshStandardMaterial({ color: 0xf1eadf, roughness: 0.62, metalness: 0.02 });
  var grooveMat = new THREE.MeshStandardMaterial({ color: 0xb8ad9e, roughness: 0.7, metalness: 0.02 });
  var dspFrameMat = new THREE.MeshStandardMaterial({ color: 0x211f1d, roughness: 0.28, metalness: 0.14 });
  var smokeMat = new THREE.MeshStandardMaterial({ color: 0x090a0a, roughness: 0.08, metalness: 0.42, transparent: true, opacity: 0.46 });
  var dialMat = new THREE.MeshStandardMaterial({ color: 0xeee8dc, roughness: 0.36, metalness: 0.01 });
  var whiteBtn = new THREE.MeshStandardMaterial({ color: 0xeee9df, roughness: 0.28 });
  var darkMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4 });

  // -- Local helpers --
  var g = new THREE.Group();
  g.position.set(cx, cy, cz);
  if (opts.scale) g.scale.setScalar(opts.scale);
  parent.add(g);

  function box(dims, pos, mat, grp) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(dims[0], dims[1], dims[2]), mat);
    m.position.set(pos[0], pos[1], pos[2]);
    (grp || g).add(m);
    return m;
  }

  function canvasPlane(canvas, w, h, pos, transparent) {
    var tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    var mat = new THREE.MeshBasicMaterial({ map: tex, transparent: transparent !== false, depthWrite: false });
    var mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    g.add(mesh);
    return mesh;
  }

  function faceLine(x1, y1, x2, y2, color, opacity) {
    var geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x1, y1, BD / 2 + 0.032),
      new THREE.Vector3(x2, y2, BD / 2 + 0.032)
    ]);
    var mat = new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: opacity });
    var line = new THREE.Line(geo, mat);
    g.add(line);
    return line;
  }

  // ========== 1. MAIN CHASSIS ==========
  box([W, H, BD], [0, 0, 0], bodyMat);
  box([0.055, H - 0.05, 0.030], [-W / 2 + 0.035, 0, BD / 2 + 0.012], raisedMat, g);
  box([0.055, H - 0.05, 0.030], [W / 2 - 0.035, 0, BD / 2 + 0.012], raisedMat, g);
  box([W - 0.10, 0.030, 0.018], [0, H / 2 - 0.035, BD / 2 + 0.014], raisedMat, g);
  box([W - 0.08, 0.022, 0.014], [0, -H / 2 + 0.025, BD / 2 + 0.014], raisedMat, g);

  // ========== 2. HEATSINK (rear & sides) ==========
  box([W - 0.02, H - 0.02, HD], [0, 0, -BD / 2 - HD / 2], hsMat);
  for (var fi = 0; fi < 22; fi++) {
    var fx = -W / 2 + 0.015 + fi * (W - 0.03) / 22;
    box([0.003, H - 0.04, HD - 0.004], [fx, 0, -BD / 2 - HD / 2], hsMat, g);
  }
  for (var sd = -1; sd <= 1; sd += 2) {
    for (var fi = 0; fi < 18; fi++) {
      var fy = -H / 2 + 0.02 + fi * (H - 0.04) / 18;
      box([0.005, 0.010, BD - 0.04], [sd * (W / 2 - 0.005), fy, 0], hsMat, g);
    }
  }

  // ========== 3. FRONT BEZEL ==========
  box([W - 0.02, H - 0.02, 0.004], [0, 0, 0.004], bezelMat);
  box([W - 0.16, H - 0.25, 0.008], [-0.01, -0.02, BD / 2 + 0.004], raisedMat, g);

  // ========== 4. DISPLAY WINDOW (smoked acrylic) ==========
  var dspW = 0.55, dspH = 0.24;
  var dspY = H / 2 - 0.19;
  box([dspW + 0.045, dspH + 0.045, 0.010], [0, dspY - 0.002, BD / 2 + 0.008], dspFrameMat);
  box([dspW, dspH, 0.003], [0, dspY, BD / 2 + 0.014], darkMat);
  box([dspW, dspH, 0.006], [0, dspY, BD / 2 + 0.020], smokeMat);
  box([0.030, dspH + 0.075, 0.020], [-dspW / 2 - 0.028, dspY - 0.005, BD / 2 + 0.018], raisedMat, g);
  box([0.030, dspH + 0.075, 0.020], [dspW / 2 + 0.028, dspY - 0.005, BD / 2 + 0.018], raisedMat, g);

  // ========== 5. 7-SEGMENT LED DISPLAY ==========
  var dc = document.createElement("canvas"); dc.width = 512; dc.height = 128;
  var dctx = dc.getContext("2d");
  var dispTex = new THREE.CanvasTexture(dc);
  dispTex.anisotropy = 8;

  var segPats = { '0':[1,1,1,1,1,1,0],'1':[0,1,1,0,0,0,0],'2':[1,1,0,1,1,0,1],'3':[1,1,1,1,0,0,1],'4':[0,1,1,0,0,1,1],'5':[1,0,1,1,0,1,1],'6':[1,0,1,1,1,1,1],'7':[1,1,1,0,0,0,0],'8':[1,1,1,1,1,1,1],'9':[1,1,1,1,0,1,1] };

  function drawDigit(ctx, x, ch, glow) {
    if (glow) { ctx.shadowColor = "#ff0000"; ctx.shadowBlur = 15; } else ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ff0000"; ctx.lineWidth = 4;
    var seg = segPats[ch] || segPats['0'];
    if (seg[0]) { ctx.beginPath(); ctx.moveTo(x + 10, 10); ctx.lineTo(x + 58, 10); ctx.stroke(); }
    if (seg[1]) { ctx.beginPath(); ctx.moveTo(x + 62, 14); ctx.lineTo(x + 62, 40); ctx.stroke(); }
    if (seg[2]) { ctx.beginPath(); ctx.moveTo(x + 62, 54); ctx.lineTo(x + 62, 80); ctx.stroke(); }
    if (seg[3]) { ctx.beginPath(); ctx.moveTo(x + 10, 84); ctx.lineTo(x + 58, 84); ctx.stroke(); }
    if (seg[4]) { ctx.beginPath(); ctx.moveTo(x + 6, 54); ctx.lineTo(x + 6, 80); ctx.stroke(); }
    if (seg[5]) { ctx.beginPath(); ctx.moveTo(x + 6, 14); ctx.lineTo(x + 6, 40); ctx.stroke(); }
    if (seg[6]) { ctx.beginPath(); ctx.moveTo(x + 10, 47); ctx.lineTo(x + 58, 47); ctx.stroke(); }
    ctx.shadowBlur = 0;
  }

  function renderDisplay(val) {
    dctx.fillStyle = "#050505"; dctx.fillRect(0, 0, 512, 128);
    dctx.fillStyle = "rgba(80,80,80,0.10)";
    for (var sc = 0; sc < 16; sc++) {
      dctx.fillRect(Math.random() * 512, Math.random() * 128, 50 + Math.random() * 120, 1);
    }
    var s = val.toString(), x = 12;
    for (var k = 0; k < s.length; k++) {
      if (s[k] === '.') {
        dctx.shadowColor = "#ff0000"; dctx.shadowBlur = 10;
        dctx.fillStyle = "#ff0000"; dctx.beginPath(); dctx.arc(x, 76, 5, 0, Math.PI * 2); dctx.fill();
        dctx.shadowBlur = 0;
      } else { drawDigit(dctx, x, s[k], true); x += 72; }
    }
    dispTex.needsUpdate = true;
  }

  renderDisplay("50.0");
  var dMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.09), new THREE.MeshBasicMaterial({ map: dispTex, transparent: true, opacity: 0.52, depthWrite: false }));
  dMesh.position.set(0, dspY, BD / 2 + 0.028); g.add(dMesh);

  // ========== 6. SCREEN-PRINTED LABELS inside window ==========
  function makeLabel(text, w, h, fontSize) {
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#b9b9b9"; ctx.font = "bold " + fontSize + "px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, w / 2, h / 2);
    return new THREE.Mesh(new THREE.PlaneGeometry(w * 0.0012, h * 0.0012), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  }
  var leftLabels = ["REF", "MON", "CONF"];
  for (var li = 0; li < leftLabels.length; li++) {
    var lm = makeLabel(leftLabels[li], 60, 20, 14);
    lm.position.set(-0.22, dspY + 0.055 - li * 0.045, BD / 2 + 0.030); g.add(lm);
  }
  var rightLabels = ["Value", "Unit"];
  for (var li = 0; li < rightLabels.length; li++) {
    var lm = makeLabel(rightLabels[li], 60, 20, 14);
    lm.position.set(0.22, dspY + 0.055 - li * 0.065, BD / 2 + 0.030); g.add(lm);
  }
  faceLine(-0.18, dspY + 0.085, 0.09, dspY + 0.115, 0xffffff, 0.18);
  faceLine(-0.04, dspY + 0.030, 0.18, dspY + 0.075, 0xffffff, 0.10);

  // Small metal latch on the right edge of the smoked display.
  box([0.055, 0.028, 0.018], [dspW / 2 + 0.033, dspY + 0.005, BD / 2 + 0.030], new THREE.MeshStandardMaterial({ color: 0xa99f91, roughness: 0.25, metalness: 0.55 }), g);
  box([0.032, 0.012, 0.020], [dspW / 2 + 0.045, dspY + 0.010, BD / 2 + 0.044], darkMat, g);

  // ========== 7. LED INDICATORS ==========
  var ledMat = new THREE.MeshStandardMaterial({ color: 0x00cc44, emissive: 0x00ff55, emissiveIntensity: 0.5 });
  for (var li = 0; li < 3; li++) {
    var lm2 = new THREE.Mesh(new THREE.CircleGeometry(0.007, 12), ledMat);
    lm2.position.set(-0.15, dspY - 0.08 - li * 0.028, BD / 2 + 0.008); g.add(lm2);
  }

  // ========== 8. JOG DIAL (30mm, white, curved groove lines) ==========
  var dY = 0.08;
  var dial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 32), dialMat);
  dial.rotation.x = Math.PI / 2; dial.position.set(-0.07, dY, BD / 2 + 0.019); g.add(dial);
  var dCenter = new THREE.Mesh(new THREE.CircleGeometry(0.085, 32), new THREE.MeshStandardMaterial({ color: 0xe8e0d5, roughness: 0.38 }));
  dCenter.position.set(-0.07, dY, BD / 2 + 0.046); g.add(dCenter);
  // Curved groove lines (sun pattern like real ATV12 dial)
  for (var ni = 0; ni < 14; ni++) {
    var a = (ni / 14) * Math.PI * 2;
    var innerR = 0.095, outerR = 0.145;
    var grooveShape = new THREE.Shape();
    grooveShape.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
    grooveShape.lineTo(Math.cos(a + 0.08) * innerR, Math.sin(a + 0.08) * innerR);
    grooveShape.lineTo(Math.cos(a + 0.12) * outerR, Math.sin(a + 0.12) * outerR);
    grooveShape.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
    grooveShape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
    var grooveGeo = new THREE.ShapeGeometry(grooveShape);
    var grooveMesh = new THREE.Mesh(grooveGeo, grooveMat);
    grooveMesh.position.set(-0.07, dY, BD / 2 + 0.047);
    g.add(grooveMesh);
  }
  for (var dotI = 0; dotI < 16; dotI++) {
    var dotA = (dotI / 16) * Math.PI * 2 + 0.07;
    var dot = new THREE.Mesh(new THREE.CircleGeometry(0.007, 12), grooveMat);
    dot.position.set(-0.07 + Math.cos(dotA) * 0.108, dY + Math.sin(dotA) * 0.108, BD / 2 + 0.050);
    g.add(dot);
  }
  // Outer rim ring
  var rimRing = new THREE.Mesh(new THREE.RingGeometry(0.148, 0.164, 56), grooveMat);
  rimRing.position.set(-0.07, dY, BD / 2 + 0.046); g.add(rimRing);
  // Drop shadow
  var shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.12 }));
  shadowDisc.position.set(-0.067, dY - 0.003, BD / 2 + 0.012); g.add(shadowDisc);

  // ========== 9. ESC BUTTON (raised, clear text) ==========
  var escBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.050, 0.020, 28), whiteBtn);
  escBtn.rotation.x = Math.PI / 2; escBtn.position.set(0.22, dY + 0.09, BD / 2 + 0.025); g.add(escBtn);
  var escRing = new THREE.Mesh(new THREE.RingGeometry(0.042, 0.050, 28), new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3 }));
  escRing.position.set(0.22, dY + 0.09, BD / 2 + 0.038); g.add(escRing);
  var escC = document.createElement("canvas"); escC.width = 80; escC.height = 40;
  var escc = escC.getContext("2d"); escc.fillStyle = "#444"; escc.font = "bold 24px Arial"; escc.textAlign = "center"; escc.textBaseline = "middle";
  escc.fillText("ESC", 40, 20);
  var escM = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.03), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(escC) }));
  escM.position.set(0.22, dY + 0.09, BD / 2 + 0.040); g.add(escM);

  // ========== 10. CURVED DECORATIVE ELEMENT (right of dial) ==========
  var curveShape = new THREE.Shape();
  curveShape.moveTo(0.17, -0.10);
  curveShape.bezierCurveTo(0.33, -0.08, 0.31, 0.07, 0.25, 0.13);
  curveShape.bezierCurveTo(0.34, 0.23, 0.25, 0.35, 0.13, 0.27);
  curveShape.bezierCurveTo(0.07, 0.17, 0.11, -0.02, 0.17, -0.10);
  var curveGeo = new THREE.ShapeGeometry(curveShape);
  var curveMesh = new THREE.Mesh(curveGeo, new THREE.MeshStandardMaterial({ color: 0xe4ddd2, roughness: 0.52, metalness: 0.03 }));
  curveMesh.position.set(0, dY - 0.08, BD / 2 + 0.021); g.add(curveMesh);
  faceLine(0.145, dY + 0.17, 0.302, dY + 0.18, 0x8f806f, 0.55);
  faceLine(0.270, dY - 0.16, 0.305, dY + 0.12, 0x8f806f, 0.35);

  // ========== 11. SCHNEIDER ELECTRIC LOGO ==========
  var bC = document.createElement("canvas"); bC.width = 320; bC.height = 90;
  var bc = bC.getContext("2d");
  bc.fillStyle = "#E8EAE6"; bc.fillRect(0, 0, 320, 90);
  bc.fillStyle = "#009E4D"; bc.fillRect(12, 8, 28, 74);
  bc.fillStyle = "#007a3a"; bc.fillRect(12, 8, 28, 38);
  bc.fillStyle = "#fff"; bc.font = "bold 14px Arial"; bc.textAlign = "center"; bc.textBaseline = "middle";
  bc.fillText("S", 26, 58);
  bc.fillStyle = "#009E4D"; bc.font = "bold 28px Arial"; bc.textAlign = "left";
  bc.fillText("Schneider", 52, 38);
  bc.fillStyle = "#333"; bc.font = "bold 16px Arial";
  bc.fillText("Electric", 52, 66);
  var brand = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.075), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bC) }));
  brand.position.set(-0.10, -0.25, BD / 2 + 0.026); g.add(brand);

  // ========== 12. MODEL STICKER (bottom-left, exact from photo) ==========
  var mC = document.createElement("canvas"); mC.width = 280; mC.height = 160;
  var mc = mC.getContext("2d");
  mc.fillStyle = "#ffffff"; mc.fillRect(0, 0, 280, 160);
  mc.strokeStyle = "#333"; mc.lineWidth = 2;
  mc.strokeRect(2, 2, 276, 156);
  // Divider line
  mc.strokeStyle = "#333"; mc.lineWidth = 2;
  mc.beginPath(); mc.moveTo(12, 72); mc.lineTo(268, 72); mc.stroke();
  // Top section
  mc.fillStyle = "#111"; mc.font = "bold 24px Arial"; mc.textAlign = "left"; mc.textBaseline = "top";
  mc.fillText("ATV12H037M2", 12, 14);
  mc.font = "16px Arial"; mc.fillStyle = "#333";
  mc.fillText("8B  1824 518431", 12, 44);
  // Bottom section
  mc.font = "15px Arial"; mc.fillStyle = "#222";
  mc.fillText("0.37kW - 1/2HP - 200-240V~", 12, 86);
  // Barcode lines
  for (var bi = 0; bi < 30; bi++) {
    mc.fillStyle = bi % 2 === 0 ? "#111" : "#fff";
    mc.fillRect(12 + bi * 6, 115, 4, 25);
  }
  var modelLbl = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.17), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(mC) }));
  modelLbl.position.set(-0.17, -0.53, BD / 2 + 0.027); g.add(modelLbl);

  // ========== 13. DANGER STICKER (bottom-right, exact from photo) ==========
  var wC = document.createElement("canvas"); wC.width = 280; wC.height = 180;
  var wc = wC.getContext("2d");
  // Orange top bar
  wc.fillStyle = "#ff6600"; wc.fillRect(0, 0, 280, 55);
  // Warning triangle
  wc.fillStyle = "#ffcc00";
  wc.beginPath(); wc.moveTo(18, 48); wc.lineTo(34, 14); wc.lineTo(50, 48); wc.closePath(); wc.fill();
  wc.fillStyle = "#000"; wc.font = "bold 20px Arial"; wc.textAlign = "center"; wc.fillText("!", 34, 42);
  // DANGER text
  wc.fillStyle = "#fff"; wc.font = "bold 24px Arial"; wc.textAlign = "center"; wc.textBaseline = "middle";
  wc.fillText("DANGER", 165, 28);
  // White body
  wc.fillStyle = "#ffffff"; wc.fillRect(0, 55, 280, 125);
  wc.fillStyle = "#000"; wc.font = "bold 14px Arial"; wc.textAlign = "center"; wc.textBaseline = "top";
  wc.fillText("HAZARD OF ELECTRIC", 140, 65);
  wc.fillText("SHOCK, EXPLOSION,", 140, 82);
  wc.fillText("OR ARC FLASH.", 140, 99);
  wc.font = "11px Arial"; wc.fillStyle = "#333";
  wc.fillText("Before servicing, remove all", 140, 122);
  wc.fillText("power, wait 15 minutes.", 140, 138);
  var warnLbl = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.19), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(wC) }));
  warnLbl.position.set(0.18, -0.53, BD / 2 + 0.027); g.add(warnLbl);

  // ========== 14. BOTTOM TERMINALS (4 circular recesses) ==========
  var termY = -H / 2 + 0.08;
  box([W - 0.04, 0.10, 0.005], [0, -H / 2 + 0.06, BD / 2 + 0.018], new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.5 }), g);
  // "POWER" label
  var pC = document.createElement("canvas"); pC.width = 120; pC.height = 20;
  var pcc = pC.getContext("2d");
  pcc.fillStyle = "#888"; pcc.font = "bold 12px Arial"; pcc.textAlign = "center"; pcc.textBaseline = "middle";
  pcc.fillText("POWER", 60, 10);
  var pM = new THREE.Mesh(new THREE.PlaneGeometry(0.10, 0.018), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pC) }));
  pM.position.set(0, -H / 2 + 0.035, BD / 2 + 0.027); g.add(pM);
  // 4 recesses with screws
  var termLabels = ["R", "S", "T", "PE"];
  for (var ti = 0; ti < 4; ti++) {
    var tx = -0.18 + ti * 0.12;
    var recess = new THREE.Mesh(new THREE.CircleGeometry(0.022, 16), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }));
    recess.position.set(tx, termY + 0.04, BD / 2 + 0.008); g.add(recess);
    var screw = new THREE.Mesh(new THREE.CircleGeometry(0.010, 12), new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.2, metalness: 0.6 }));
    screw.position.set(tx, termY + 0.04, BD / 2 + 0.011); g.add(screw);
    box([0.010, 0.002, 0.001], [tx, termY + 0.04, BD / 2 + 0.013], new THREE.MeshStandardMaterial({ color: 0x555555 }), g);
    // Terminal label (R, S, T, PE)
    var lc = document.createElement("canvas"); lc.width = 24; lc.height = 16;
    var lcc = lc.getContext("2d");
    lcc.fillStyle = "#999"; lcc.font = "bold 10px Arial"; lcc.textAlign = "center"; lcc.textBaseline = "middle";
    lcc.fillText(termLabels[ti], 12, 8);
    var lMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.022, 0.015), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lc) }));
    lMesh.position.set(tx, termY + 0.08, BD / 2 + 0.008); g.add(lMesh);
  }

  // Hinged lower terminal cover: click it to open/close like the real ATV12 cover.
  var coverPivot = new THREE.Group();
  coverPivot.position.set(0, -H / 2 + 0.20, BD / 2 + 0.044);
  g.add(coverPivot);
  var coverMat = new THREE.MeshStandardMaterial({ color: 0xeee7da, roughness: 0.48, metalness: 0.02, transparent: true, opacity: 0.92 });
  var cover = box([W - 0.10, 0.245, 0.020], [0, -0.125, 0], coverMat, coverPivot);
  cover.userData.action = "vfdCover";
  clickable.push(cover);
  box([W - 0.15, 0.006, 0.006], [0, -0.035, 0.013], grooveMat, coverPivot);
  var coverLatch = box([0.050, 0.018, 0.014], [W / 2 - 0.085, -0.215, 0.016], grooveMat, coverPivot);
  coverLatch.userData.action = "vfdCover";
  clickable.push(coverLatch);
  animatedParts.vfdCover = coverPivot;

  // ========== 15. VENTILATION SLOTS (top) ==========
  for (var vi = 0; vi < 8; vi++) {
    box([0.035, 0.002, 0.002], [-0.28 + vi * 0.08, H / 2 - 0.012, BD / 2], darkMat, g);
  }

  // ========== 16. KEYHOLE SLOT (bottom-right corner) ==========
  var keyOval = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 22), new THREE.MeshStandardMaterial({ color: 0xb9aa95, roughness: 0.45, metalness: 0.18 }));
  keyOval.scale.y = 1.85;
  keyOval.rotation.x = Math.PI / 2;
  keyOval.position.set(W / 2 - 0.035, -0.28, BD / 2 + 0.030);
  g.add(keyOval);
  box([0.036, 0.012, 0.009], [W / 2 - 0.035, -0.28, BD / 2 + 0.039], darkMat, g);

  // Return control
  return {
    texture: dispTex,
    cover: coverPivot,
    updateVFD: function(speed, blank) {
      if (blank) { dctx.fillStyle = "#060000"; dctx.fillRect(0, 0, 512, 128); dispTex.needsUpdate = true; return; }
      var val = Math.round(speed / 5 * 100);
      renderDisplay(isNaN(val) || speed === 0 ? "50.0" : val.toFixed(1));
    }
  };
}

/**
 * Creates a hyper-realistic wired SSR shelf with 4× FOTEK SSR-40 DA units.
 * Includes top/bottom wire ducts, CatmullRomCurve3 wiring, and SpotLight.
 * @param {THREE.Group} parent - Parent group (cabinet)
 * @param {Object} opts - { railY, ssrPositions, ductZ, materials }
 * @returns {Array} Array of SSR control objects { ledMat, ledLight, ledOn, group }
 */
function renderWiredSSRShelf(parent, opts) {
  var railY = opts.railY;
  var ssrStartX = opts.ssrStartX;
  var ssrSpacing = opts.ssrSpacing;
  var ductZ = -0.34;
  var ssrs = [];
  var ssrZ = -0.34;

  // Shared heatsink behind all 4 SSRs
  var ssrSpanL = ssrStartX - 0.25, ssrSpanR = ssrStartX + 3 * ssrSpacing + 0.25;
  var ssrCenterX = (ssrSpanL + ssrSpanR) / 2, ssrWidth = ssrSpanR - ssrSpanL;
  var hsSharedMat = new THREE.MeshStandardMaterial({ color: 0x181818, roughness: 0.4, metalness: 0.5 });
  var hsBlock = new THREE.Mesh(new THREE.BoxGeometry(ssrWidth, 0.28, 0.04), hsSharedMat);
  hsBlock.position.set(ssrCenterX, railY[1], -0.36); parent.add(hsBlock);

  // Wire Duct Function (Trunking)
  var ductMat = new THREE.MeshStandardMaterial({ color: 0xe5e5e5, roughness: 0.7 }); // Light industrial grey
  function addDuct(yPos) {
    var dGrp = new THREE.Group(); dGrp.position.set(ssrCenterX, yPos, ductZ);
    var bg = new THREE.Mesh(new THREE.BoxGeometry(ssrWidth, 0.25, 0.02), ductMat); bg.position.set(0, 0, -0.01); dGrp.add(bg);
    var cov = new THREE.Mesh(new THREE.BoxGeometry(ssrWidth, 0.27, 0.02), ductMat); cov.position.set(0, 0, 0.19); dGrp.add(cov);
    for (var fx = -ssrWidth/2 + 0.02; fx < ssrWidth/2; fx += 0.04) {
      var topF = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.02, 0.18), ductMat); topF.position.set(fx, 0.125, 0.09); dGrp.add(topF);
      var botF = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.02, 0.18), ductMat); botF.position.set(fx, -0.125, 0.09); dGrp.add(botF);
    }
    parent.add(dGrp);
  }
  
  // Adjusted Duct Y positions so they don't cover the SSR terminals
  var topDuctY = railY[1] + 0.52;
  var botDuctY = railY[1] - 0.52;
  addDuct(topDuctY);
  addDuct(botDuctY);

  for (var si = 0; si < 4; si++) {
    var ssr = createFotekSSR(parent, { x: ssrStartX + si * ssrSpacing, y: railY[1], z: ssrZ });
    ssrs.push(ssr);
  }

  function addWireAndFerrule(x, termY, dirY, wireColor, ductCenterY) {
    var wMat = new THREE.MeshStandardMaterial({ color: wireColor, roughness: 0.5 });
    var fMat = new THREE.MeshStandardMaterial({ color: 0xdd1111, roughness: 0.6 });
    var cMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.2, metalness: 0.9 });
    
    var termZ = ssrZ - 0.09; // Z level of the metal terminal floor
    var sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 12), fMat);
    sleeve.position.set(x, termY + dirY * 0.06, termZ); parent.add(sleeve);
    var tip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.05, 8), cMat);
    tip.position.set(x, termY + dirY * 0.025, termZ); parent.add(tip);

    var exitY = ductCenterY - dirY * 0.125; // pass precisely through the duct fingers
    var start = [x, termY + dirY * 0.12, termZ]; 
    var end = [x + dirY*0.02, exitY, ductZ + 0.09]; // plunge deep into duct
    var through = [x, (start[1]+end[1])/2, termZ + 0.10]; // bulge outwards cleanly
    var curve = new THREE.CatmullRomCurve3([new THREE.Vector3(...start), new THREE.Vector3(...through), new THREE.Vector3(...end)]);
    var wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.018, 10, false), wMat);
    parent.add(wire);
  }

  var dcColors = [
    [0xddaa00, 0x0033cc],
    [0xcc0000, 0xddaa00],
    [0x0033cc, 0xcc0000],
    [0xddaa00, 0x0033cc]
  ];

  for (var si = 0; si < 4; si++) {
    var ssrX = ssrStartX + si * ssrSpacing;
    var tY = railY[1] + 0.275;
    var bY = railY[1] - 0.275;

    addWireAndFerrule(ssrX - 0.105, tY, 1, 0xcc0000, topDuctY);
    addWireAndFerrule(ssrX + 0.105, tY, 1, 0xcc0000, topDuctY);

    addWireAndFerrule(ssrX - 0.105, bY, -1, dcColors[si][0], botDuctY);
    addWireAndFerrule(ssrX + 0.105, bY, -1, dcColors[si][1], botDuctY);
  }

  return ssrs;
}

  function createControlPanel(machine) {
  const cabinet = new THREE.Group();
  cabinet.position.set(-5.9, 2.25, 0);
  machine.add(cabinet);

  // Cabinet hollow frame (open front)
  const cw = 0.04;
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xcecec8, roughness: 0.72, metalness: 0.04 });
  box([2.6 - cw*2, 3.55 - cw*2, cw], [0, 0, -0.525 + cw/2], cabMat, cabinet);
  box([cw, 3.55 - cw*2, 1.05], [-1.3 + cw/2, 0, 0], cabMat, cabinet);
  box([cw, 3.55 - cw*2, 1.05], [1.3 - cw/2, 0, 0], cabMat, cabinet);
  box([2.6, cw, 1.05], [0, 1.775 - cw/2, 0], cabMat, cabinet);
  box([2.6, cw, 1.05], [0, -1.775 + cw/2, 0], cabMat, cabinet);
  // Interior wall panels (slightly darker for realistic cavity feel)
  const intWallMat = new THREE.MeshStandardMaterial({ color: 0x6a6a6a, roughness: 0.55, metalness: 0.45 });
  box([2.50, 3.43, 0.008], [0, 0, -0.510], intWallMat, cabinet);
  box([0.008, 3.43, 0.97], [-1.26, 0, 0], intWallMat, cabinet);
  box([0.008, 3.43, 0.97], [1.26, 0, 0], intWallMat, cabinet);
  box([2.50, 0.008, 0.97], [0, 1.74, 0], intWallMat, cabinet);
  box([2.50, 0.008, 0.97], [0, -1.74, 0], intWallMat, cabinet);
  box([2.78, 0.14, 1.16], [0, -1.84, 0], materials.green, cabinet);
  box([0.16, 1.75, 0.16], [-0.82, -2.76, -0.32], materials.green, cabinet);
  box([0.16, 1.75, 0.16], [0.82, -2.76, -0.32], materials.green, cabinet);
  box([1.82, 0.14, 0.2], [0, -3.63, -0.32], materials.green, cabinet);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(1.3, 0, 0.565);
  cabinet.add(doorPivot);
  const doorPanel = box([2.6, 3.52, 0.08], [-1.3, 0, 0], materials.white, doorPivot);

  addTextPlane("Alpha Code Dynamic", [-1.24, -1.28, 0.055], [1.95, 0.38], "#101712", doorPivot);

  // -- Left column --
  // Row 2: Green + Red lights side by side
  const botGreenCap = roundedButton(-2.11, 0.90, materials.greenLight, doorPivot, null);
  animatedParts.lights.push(botGreenCap);
  const botRedCap = roundedButton(-1.81, 0.90, materials.redLight, doorPivot, null);
  animatedParts.lights.push(botRedCap);

  // Small push buttons under each indicator light
  function smallBtn(x, y, colorMat, action) {
    const base = cylinder(0.12, 0.12, 0.04, [x, y, 0.09], materials.darkMetal, doorPivot, 24);
    base.rotation.x = Math.PI / 2; base.castShadow = false;
    const cap = cylinder(0.09, 0.09, 0.045, [x, y, 0.14], colorMat, doorPivot, 24);
    cap.rotation.x = Math.PI / 2;
    cap.userData.action = action;
    clickable.push(cap);
    return cap;
  }
  const startBtn = smallBtn(-2.11, 0.58, materials.greenLight, "start");
  animatedParts.lights.push(startBtn);
  const stopBtn = smallBtn(-1.81, 0.58, materials.redLight, "stop");
  animatedParts.lights.push(stopBtn);

  // -- Speed potentiometer (under green/red buttons) --
  const potMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1a, roughness: 0.35, metalness: 0.15 });
  const potRingMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.3, metalness: 0.4 });
  const potBase = cylinder(0.13, 0.13, 0.018, [-1.96, 0.22, 0.09], materials.darkMetal, doorPivot, 32);
  potBase.rotation.x = Math.PI / 2; potBase.castShadow = false;
  const potGroup = new THREE.Group();
  potGroup.position.set(-1.96, 0.22, 0.14);
  doorPivot.add(potGroup);
  const potBody = cylinder(0.07, 0.09, 0.05, [0, 0, 0], potMat, potGroup, 28);
  potBody.rotation.x = Math.PI / 2; potBody.castShadow = false;
  potBody.userData.action = "speed";
  clickable.push(potBody);
  const gripRing1 = cylinder(0.092, 0.092, 0.007, [0, 0, -0.015], potRingMat, potGroup, 28);
  gripRing1.rotation.x = Math.PI / 2; gripRing1.castShadow = false;
  const gripRing2 = cylinder(0.092, 0.092, 0.007, [0, 0, 0.015], potRingMat, potGroup, 28);
  gripRing2.rotation.x = Math.PI / 2; gripRing2.castShadow = false;
  const potPointer = box([0.095, 0.014, 0.003], [0.035, 0, 0.028], new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.3 }), potGroup);
  const potDot = cylinder(0.012, 0.014, 0.006, [0.065, 0, 0.028], materials.amber, potGroup, 12);
  potDot.rotation.x = Math.PI / 2; potDot.castShadow = false;
  potDot.userData.action = "speed";
  clickable.push(potDot);
  animatedParts.speedKnob = potGroup;

  // -- Door lock toggle (below speed pot) --
  const doorEscutcheon = cylinder(0.15, 0.15, 0.012, [-2.18, -0.15, 0.085], new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.25, metalness: 0.6 }), doorPivot, 32);
  doorEscutcheon.rotation.x = Math.PI / 2; doorEscutcheon.castShadow = false;
  const doorBezel = cylinder(0.11, 0.12, 0.018, [-2.18, -0.15, 0.095], new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.3, metalness: 0.4 }), doorPivot, 28);
  doorBezel.rotation.x = Math.PI / 2; doorBezel.castShadow = false;
  const doorSwitchGroup = new THREE.Group();
  doorSwitchGroup.position.set(-2.18, -0.15, 0.14);
  doorPivot.add(doorSwitchGroup);
  const lockMat = new THREE.MeshStandardMaterial({ color: 0x1e1e1e, roughness: 0.3, metalness: 0.2 });
  const lockBody = cylinder(0.08, 0.09, 0.035, [0, 0, 0], lockMat, doorSwitchGroup, 24);
  lockBody.rotation.x = Math.PI / 2; lockBody.castShadow = false;
  const lockHandle = box([0.015, 0.045, 0.04], [0, 0.022, 0], new THREE.MeshStandardMaterial({ color: 0xbbbbbb, roughness: 0.25, metalness: 0.5 }), doorSwitchGroup);
  const handleTip = cylinder(0.012, 0.015, 0.012, [0, 0.045, 0], new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.3, metalness: 0.4 }), doorSwitchGroup, 12);
  handleTip.rotation.x = Math.PI / 2; handleTip.castShadow = false;
  handleTip.userData.action = "door";
  clickable.push(handleTip);
  lockHandle.userData.action = "door";
  clickable.push(lockHandle);
  lockBody.userData.action = "door";
  clickable.push(lockBody);
  animatedParts.doorSwitch = doorSwitchGroup;

  // -- Top center: rotating selector switch + red LED --
  const pwrSelBase = cylinder(0.20, 0.20, 0.04, [-1.23, 1.35, 0.09], materials.darkMetal, doorPivot, 36);
  pwrSelBase.rotation.x = Math.PI / 2; pwrSelBase.castShadow = false;
  const selGroup = new THREE.Group();
  selGroup.position.set(-1.23, 1.35, 0.14);
  doorPivot.add(selGroup);
  const pwrSelKnob = cylinder(0.14, 0.14, 0.06, [0, 0, 0], materials.rubber, selGroup, 32);
  pwrSelKnob.rotation.x = Math.PI / 2;
  pwrSelKnob.userData.action = "power";
  clickable.push(pwrSelKnob);
  const selLine = box([0.12, 0.02, 0.005], [0.06, 0, 0.035], materials.amber, selGroup);
  addTextPlane("OFF", [-1.65, 1.18, 0.10], [0.24, 0.11], "#aaa", doorPivot, "center", 120);
  addTextPlane("ON", [-0.72, 1.18, 0.10], [0.24, 0.11], "#aaa", doorPivot, "center", 120);
  animatedParts.selKnob = selGroup;

  const pwrLedBase = cylinder(0.10, 0.10, 0.025, [-0.88, 1.35, 0.09], materials.darkMetal, doorPivot, 24);
  pwrLedBase.rotation.x = Math.PI / 2; pwrLedBase.castShadow = false;
  const pwrLedCap = cylinder(0.075, 0.075, 0.05, [-0.88, 1.35, 0.14], materials.redLight, doorPivot, 24);
  pwrLedCap.rotation.x = Math.PI / 2;
  animatedParts.lights.push(pwrLedCap);

  // -- Right-side column: orange buttons + PID screens --
  const btnYs = [1.08, 0.50, -0.08, -0.66];
  btnYs.forEach((y) => {
    const cap = roundedButton(-0.81, y, materials.orange, doorPivot, null);
    clickable.pop();
    animatedParts.lights.push(cap);
  });

  animatedParts.displayTexts = [];
  const controllerYs = [1.08, 0.50, -0.08, -0.66];

  function roundRectPoly(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function drawDigit(ctx, x, y, w, h, char, color) {
    const segments = {
      '0': [1,1,1,1,1,1,0], '1': [0,1,1,0,0,0,0], '2': [1,1,0,1,1,0,1],
      '3': [1,1,1,1,0,0,1], '4': [0,1,1,0,0,1,1], '5': [1,0,1,1,0,1,1],
      '6': [1,0,1,1,1,1,1], '7': [1,1,1,0,0,0,0], '8': [1,1,1,1,1,1,1],
      '9': [1,1,1,1,0,1,1], '-': [0,0,0,0,0,0,1], ' ': [0,0,0,0,0,0,0],
    };
    const seg = segments[char];
    if (!seg) return;
    const t = Math.min(w, h) * 0.14;
    const gap = t * 0.25;
    const iw = w - t - gap * 2;
    const ih = h - t - gap * 2;
    const ox = x + t/2 + gap;
    const oy = y + t/2 + gap;
    ctx.fillStyle = color;
    const paths = [
      () => ctx.fillRect(ox + t/2 + gap, oy, iw - t - gap, t),
      () => ctx.fillRect(ox + iw - t/2, oy + t/2 + gap, t, (ih - t)/2 - gap),
      () => ctx.fillRect(ox + iw - t/2, oy + ih/2 + gap, t, (ih - t)/2 - gap),
      () => ctx.fillRect(ox + t/2 + gap, oy + ih - t/2, iw - t - gap, t),
      () => ctx.fillRect(ox, oy + ih/2 + gap, t, (ih - t)/2 - gap),
      () => ctx.fillRect(ox, oy + t/2 + gap, t, (ih - t)/2 - gap),
      () => ctx.fillRect(ox + t/2 + gap, oy + ih/2 - t/2, iw - t - gap, t),
    ];
    for (let i = 0; i < 7; i++) { if (seg[i]) paths[i](); }
  }

  function drawDigitStr(ctx, x, y, w, h, str, color) {
    const cw = w / str.length;
    for (let i = 0; i < str.length; i++) {
      drawDigit(ctx, x + i * cw, y, cw, h, str[i], color);
    }
  }

  controllerYs.forEach((y, index) => {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1a, roughness: 0.75, metalness: 0.05 });
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0xbcbcbc, roughness: 0.35, metalness: 0.15 });
    const bezel = box([0.52, 0.52, 0.04], [-0.36, y, 0.09], bezelMat, doorPivot);
    const face = box([0.47, 0.47, 0.025], [-0.36, y, 0.115], bodyMat, doorPivot);
    const c = document.createElement("canvas");
    c.width = 512; c.height = 512;
    const ctx = c.getContext("2d");

    function drawPidFace(temp, blank, runFlag, emgFlag) {
      ctx.fillStyle = "#121212";
      ctx.fillRect(0, 0, 512, 512);

      // Always draw screen-printed labels
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillStyle = "#aaa";
      ctx.font = "bold 48px Segoe UI, Arial";
      ctx.fillText("TC4M", 14, 8);

      ctx.fillStyle = "#aaa";
      ctx.font = "bold 36px Segoe UI, Arial";
      ctx.textBaseline = "bottom";
      ctx.fillText("PV", 376, 250);

      ctx.fillStyle = "#aaa";
      ctx.font = "bold 36px Segoe UI, Arial";
      ctx.textBaseline = "bottom";
      ctx.fillText("RPM", 420, 390);

      var ledW = 24, ledH = 16, ledGap = 10;
      var ledLx = 16, ledLy = 272;
      ctx.fillStyle = "#bbb";
      ctx.font = "bold 18px Segoe UI, Arial";
      ctx.textBaseline = "middle";
      ctx.fillText("OUT", ledLx + ledW + ledGap + 6, ledLy + ledH / 2);
      ctx.fillText("AT", ledLx + ledW + ledGap + 6, ledLy + ledH + ledGap + ledH / 2);
      ctx.fillText("ALM2", ledLx + ledW * 2 + ledGap * 2 + 6, ledLy + ledH / 2);
      ctx.fillText("ALM1", ledLx + ledW * 2 + ledGap * 2 + 6, ledLy + ledH + ledGap + ledH / 2);

      // Always draw bottom button labels
      var btnW = 68, btnH = 46, btnY = 420, btnSpacing = 88;
      var btnXs = [14, 14 + btnSpacing, 14 + btnSpacing * 2, 14 + btnSpacing * 3];
      var syms = ["", "\u00ab", "\u25bc", "\u25b2"];
      for (var i = 0; i < 4; i++) {
        ctx.shadowColor = "rgba(0,0,0,0.6)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        var r = 5;
        if (i === 0) {
          ctx.fillStyle = "#e8c818";
          ctx.beginPath();
          roundRectPoly(ctx, btnXs[i], btnY, btnW, btnH, r);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;
          ctx.fillStyle = "#000";
          ctx.font = "bold 28px Segoe UI, Arial";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("MODE", btnXs[i] + btnW / 2, btnY + btnH / 2);
        } else {
          ctx.fillStyle = "#eaeaea";
          ctx.beginPath();
          roundRectPoly(ctx, btnXs[i], btnY, btnW, btnH, r);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;
          ctx.strokeStyle = "#bbb";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          roundRectPoly(ctx, btnXs[i], btnY, btnW, btnH, r);
          ctx.stroke();
          ctx.fillStyle = "#333";
          ctx.font = "bold 32px Segoe UI, Arial";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(syms[i], btnXs[i] + btnW / 2, btnY + btnH / 2);
        }
      }
      if (!blank) {
        var pv = Math.min(temp, 999);
        var pvStr = pv >= 100 ? " " + Math.floor(pv).toString() : " " + pv.toFixed(1);
        var pv4 = pvStr.slice(0, 4).padEnd(4, " ");

        ctx.shadowColor = "#ff2020";
        ctx.shadowBlur = 40;
        drawDigitStr(ctx, 15, 75, 350, 180, pv4, "#ff3030");
        ctx.shadowBlur = 0;
        ctx.shadowColor = "rgba(0,0,0,0)";
        drawDigitStr(ctx, 15, 75, 350, 180, pv4, "#ff3030");

        ctx.fillStyle = "#ff3030";
        ctx.shadowColor = "#ff2020";
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(372, 88, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        var svVal = heaterTargets[index] !== undefined ? heaterTargets[index] : 0;
        var svStr2 = "  " + svVal.toString() + ".";
        var sv4 = svStr2.slice(0, 4).padEnd(4, " ");

        var ledW2 = 24, ledH2 = 16, ledGap2 = 10;
        var ledLx2 = 16, ledLy2 = 272;

        function drawLed(cx, cy, on, color) {
          ctx.fillStyle = on ? color : "#1a1a1a";
          ctx.shadowColor = on ? color : "#000";
          ctx.shadowBlur = on ? 16 : 0;
          ctx.fillRect(cx, cy, ledW2, ledH2);
          ctx.shadowBlur = 0;
        }
        drawLed(ledLx2, ledLy2, runFlag, "#33dd33");
        drawLed(ledLx2, ledLy2 + ledH2 + ledGap2, false, "#ffaa00");
        drawLed(ledLx2 + ledW2 + ledGap2, ledLy2, emgFlag, "#ff3333");
        drawLed(ledLx2 + ledW2 + ledGap2, ledLy2 + ledH2 + ledGap2, false, "#ff3333");

        ctx.shadowColor = "#22cc44";
        ctx.shadowBlur = 36;
        drawDigitStr(ctx, 130, 262, 280, 130, sv4, "#33dd55");
        ctx.shadowBlur = 0;
        ctx.shadowColor = "rgba(0,0,0,0)";
        drawDigitStr(ctx, 130, 262, 280, 130, sv4, "#33dd55");
      }
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = "#999";
      ctx.font = "bold italic 28px Segoe UI, Arial";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText("tQidec", 500, 505);
    }

    drawPidFace(24, false, false, false);

    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.44), mat);
    mesh.position.set(-0.36, y, 0.143);
    doorPivot.add(mesh);

    const pidMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1a, roughness: 0.7, metalness: 0.05 });
    const btnSpacing3d = 0.076;
    const btnYs3d = 0.161;
    const btnZ = 0.145;
    const btnSize = [0.040, 0.030, 0.012];
    const btnCmds = ["pidMode", "pidShift", "pidDown", "pidUp"];
    const btnOffX = -0.36;
    btnCmds.forEach((cmd, i) => {
      const bx = btnOffX - 0.175 + i * btnSpacing3d;
      const by = y - btnYs3d;
      const b = box(btnSize, [bx, by, btnZ], pidMat, doorPivot);
      b.userData.action = cmd;
      b.userData.temperatureIndex = index;
      clickable.push(b);
    });

    animatedParts.displayTexts.push({
      canvas: c, ctx, texture: tex, draw: drawPidFace, index,
    });
  });

  // -- Emergency stop (mushroom-head push button) --
  const hazardCanvas = document.createElement("canvas");
  hazardCanvas.width = 256; hazardCanvas.height = 256;
  const hCtx = hazardCanvas.getContext("2d");
  for (let i = 0; i < 16; i++) {
    hCtx.fillStyle = i % 2 ? "#111" : "#ffcc00";
    hCtx.fillRect(i * 16, 0, 16, 256);
  }
  const hazardTex = new THREE.CanvasTexture(hazardCanvas);
  hazardTex.wrapS = THREE.RepeatWrapping;
  hazardTex.wrapT = THREE.RepeatWrapping;
  hazardTex.repeat.set(2, 1);
  hazardTex.rotation = Math.PI / 2;

  const ePlate = cylinder(0.30, 0.30, 0.04, [-1.91, -0.83, 0.07], new THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.5, metalness: 0.2 }), doorPivot, 48);
  ePlate.rotation.x = Math.PI / 2;
  const eRingHazard = new THREE.Mesh(
    new THREE.RingGeometry(0.16, 0.30, 48),
    new THREE.MeshBasicMaterial({ map: hazardTex, side: THREE.DoubleSide })
  );
  eRingHazard.position.set(-1.91, -0.83, 0.09);
  doorPivot.add(eRingHazard);



  const eGroup = new THREE.Group();
  eGroup.position.set(-1.91, -0.83, 0.09);
  doorPivot.add(eGroup);
  const eCollar = cylinder(0.14, 0.16, 0.04, [0, 0, 0.02], new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4, metalness: 0.1 }), eGroup, 36);
  eCollar.rotation.x = Math.PI / 2;
  const eStem = cylinder(0.10, 0.14, 0.06, [0, 0, 0.06], materials.red, eGroup, 36);
  eStem.rotation.x = Math.PI / 2;
  const eHead = cylinder(0.22, 0.20, 0.06, [0, 0, 0.13], materials.red, eGroup, 44);
  eHead.rotation.x = Math.PI / 2;
  eHead.userData.action = "emergency";
  clickable.push(eHead);

  const symCanvas = document.createElement("canvas");
  symCanvas.width = 256; symCanvas.height = 256;
  const symCtx = symCanvas.getContext("2d");
  symCtx.clearRect(0, 0, 256, 256);
  symCtx.fillStyle = "#000";
  symCtx.strokeStyle = "#000";
  symCtx.lineWidth = 8;
  symCtx.beginPath();
  symCtx.arc(128, 128, 100, 0, Math.PI * 2);
  symCtx.stroke();
  symCtx.lineWidth = 12;
  for (let i = 0; i < 3; i++) {
    const a = i * (Math.PI * 2 / 3) - Math.PI / 2;
    symCtx.save();
    symCtx.translate(128, 128);
    symCtx.rotate(a);
    symCtx.beginPath();
    symCtx.moveTo(0, -22);
    symCtx.lineTo(-30, -70);
    symCtx.lineTo(30, -70);
    symCtx.closePath();
    symCtx.fill();
    symCtx.fillRect(-12, -80, 24, 20);
    symCtx.restore();
  }
  const symTex = new THREE.CanvasTexture(symCanvas);
  const symMat = new THREE.MeshBasicMaterial({ map: symTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const symMesh = new THREE.Mesh(new THREE.CircleGeometry(0.17, 40), symMat);
  symMesh.position.set(0, 0, 0.16);
  eGroup.add(symMesh);

  animatedParts.emergencyBtn = eGroup;

  createLabel("CONTROL PANEL UNIT", [0.15, 2.1, 0.1], cabinet);

  // -- Interior electrical panel (inside cabinet) --
  const intMat = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.7, metalness: 0.3 });
  box([2.5, 3.45, 0.02], [0, 0, -0.48], intMat, cabinet);

  const greyMat = new THREE.MeshStandardMaterial({ color: 0xcdd0ce, roughness: 0.4, metalness: 0.05 });
  const tbMat = new THREE.MeshStandardMaterial({ color: 0x3377cc, roughness: 0.5, metalness: 0.1 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.3, metalness: 0.5 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xff2200, emissive: 0x661100, roughness: 0.2 });
  const psuMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, roughness: 0.3, metalness: 0.5 });
  const wireRedMat = new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.6 });

  // ======================================================================
  // NEW INTERIOR LAYOUT: DIN Rails · Wire Ducts · Components · Wiring
  // ======================================================================

  var S2 = 0.01; // 1 scene unit = 100mm

  // -- Materials (roughness 0.8 for plastics, metalness 0.6 for PSU/screws) --
  var plasticMat = new THREE.MeshStandardMaterial({ color: 0xcdd0ce, roughness: 0.8, metalness: 0.05 });
  var railMat = new THREE.MeshStandardMaterial({ color: 0x999a95, roughness: 0.3, metalness: 0.5 });
  var ductMat = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.5, metalness: 0 });
  var mcbBodyMat = new THREE.MeshStandardMaterial({ color: 0xd1d1d1, roughness: 0.8, metalness: 0.05 });
  var tbBlueMat = new THREE.MeshStandardMaterial({ color: 0x0055a4, roughness: 0.8, metalness: 0 });
  var tbGreyMat = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.8, metalness: 0 });
  var psuCaseMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, roughness: 0.3, metalness: 0.6 });
  var screwMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.2, metalness: 0.6 });
  var wireMat = new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.6 });
  var wireBlueMat = new THREE.MeshStandardMaterial({ color: 0x2255cc, roughness: 0.6 });
  var wireGndMat = new THREE.MeshStandardMaterial({ color: 0xccaa22, roughness: 0.6 });

  // ---- 1. THREE DIN RAILS (35mm standard) across backplate ----
  // Y positions measured from cabinet bottom (y=-1.725): Top=2.2, Mid=1.5, Bot=0.8
  var railY = [-1.725 + 2.2, -1.725 + 1.5, -1.725 + 0.8]; // ≈ 0.475, -0.225, -0.925
  var railW = 2.30, railH = 0.035, railD = 0.010;
  var railZ = -0.505;
  railY.forEach(function(ry) {
    box([railW, railH, railD], [0, ry, railZ], railMat, cabinet);
    // Top lip of DIN rail
    box([railW, 0.006, 0.003], [0, ry + railH/2 + 0.002, railZ + railD/2], railMat, cabinet);
    box([railW, 0.006, 0.003], [0, ry - railH/2 - 0.002, railZ + railD/2], railMat, cabinet);
  });

  // ---- 2. WIRE DUCTS (white/grey slotted PVC) ----
  // Horizontal duct above top rail
  box([2.20, 0.035, 0.025], [0, railY[0] + 0.08, -0.490], ductMat, cabinet);
  // Horizontal duct between top and middle rails
  box([2.20, 0.035, 0.025], [0, (railY[0] + railY[1])/2, -0.490], ductMat, cabinet);
  // Horizontal duct between middle and bottom rails
  box([2.20, 0.035, 0.025], [0, (railY[1] + railY[2])/2, -0.490], ductMat, cabinet);
  // Vertical ducts (left and right sides)
  box([0.035, 2.60, 0.025], [-railW/2 - 0.03, (railY[0] + railY[2])/2, -0.490], ductMat, cabinet);
  box([0.035, 2.60, 0.025], [ railW/2 + 0.03, (railY[0] + railY[2])/2, -0.490], ductMat, cabinet);
  // Slot lines on horizontal ducts
  var ductSlotMat = new THREE.MeshBasicMaterial({ color: 0x444, transparent: true, opacity: 0.3 });
  for (var di = -14; di <= 14; di++) {
    box([0.002, 0.028, 0.027], [di * 0.08, railY[0] + 0.08, -0.489], ductSlotMat, cabinet);
    box([0.002, 0.028, 0.027], [di * 0.08, (railY[0] + railY[1])/2, -0.489], ductSlotMat, cabinet);
    box([0.002, 0.028, 0.027], [di * 0.08, (railY[1] + railY[2])/2, -0.489], ductSlotMat, cabinet);
  }

  // ---- 3. VFD (above the contactor, mounted on the upper-left backplate) ----
  var vfd = createUltraRealisticVFD(cabinet, { x: -0.97, y: 1.02, z: -0.34, scale: 0.72 });
  animatedParts.displayTexts.push({
    vfd: vfd,
    texture: vfd.texture,
    draw: function(t, isOff, isRunn, isEmerg) {
      if (isOff) { this.vfd.updateVFD(0, true); return; }
      if (!isRunn) { this.vfd.updateVFD(0); return; }
      this.vfd.updateVFD(screwSpeed);
    }
  });

  function cabinetWire(points, color, radius) {
    var curve = new THREE.CatmullRomCurve3(points.map(function(p) {
      return new THREE.Vector3(p[0], p[1], p[2]);
    }));
    var geo = new THREE.TubeGeometry(curve, 36, radius || 0.006, 8, false);
    var mat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.48, metalness: 0.02 });
    var wire = new THREE.Mesh(geo, mat);
    wire.castShadow = true;
    cabinet.add(wire);
    return wire;
  }

  // Realistic VFD wiring: power leaves the bottom cover, loops through the duct,
  // then drops into the contactor area like the reference cabinet.
  var vfdWireY = 1.02 - (1.42 * 0.72 / 2) + 0.04;
  var vfdWireZ = -0.34 + 0.18;
  cabinetWire([[-1.10, vfdWireY, vfdWireZ], [-1.10, 0.64, -0.22], [-1.08, 0.30, -0.34], [-1.05, 0.08, -0.42]], 0xcc2222, 0.0065);
  cabinetWire([[-1.00, vfdWireY, vfdWireZ], [-1.00, 0.65, -0.20], [-0.99, 0.26, -0.33], [-0.97, 0.08, -0.42]], 0x111111, 0.0065);
  cabinetWire([[-0.90, vfdWireY, vfdWireZ], [-0.90, 0.66, -0.21], [-0.91, 0.28, -0.34], [-0.89, 0.08, -0.42]], 0x2255cc, 0.0065);
  cabinetWire([[-0.82, vfdWireY + 0.02, vfdWireZ], [-0.70, 0.72, -0.22], [-0.42, 0.55, -0.36], [-0.12, 0.46, -0.44]], 0xccaa22, 0.0055);

  // ---- 4. MCB (Circuit Breaker) on Top DIN Rail ----
  // Dimensions: 18mm × 85mm × 70mm → scaled to cabinet: 0.20 × 0.70 × 0.08
  var mcbX = -0.95, mcbY = railY[0], mcbZ = -0.485;
  var mcbW = 0.20, mcbH = 0.65, mcbD = 0.055;
  // Main body
  box([mcbW, mcbH, mcbD], [mcbX, mcbY, mcbZ], mcbBodyMat, cabinet);
  // Orange toggle switch
  var toggleMat = new THREE.MeshStandardMaterial({ color: 0xff6600, roughness: 0.8 });
  box([0.10, 0.045, 0.015], [mcbX, mcbY + 0.20, mcbZ + mcbD/2 + 0.005], toggleMat, cabinet);
  // Toggle handle
  box([0.025, 0.035, 0.020], [mcbX, mcbY + 0.22, mcbZ + mcbD/2 + 0.012], new THREE.MeshStandardMaterial({ color: 0x111, roughness: 0.8 }), cabinet);
  // Status window (green/red)
  var winMat = new THREE.MeshStandardMaterial({ color: 0x22aa22, emissive: 0x22aa22, emissiveIntensity: 0.5 });
  box([0.08, 0.020, 0.003], [mcbX, mcbY - 0.05, mcbZ + mcbD/2 + 0.002], winMat, cabinet);
  // Terminal screws (top & bottom)
  for (var mi = -1; mi <= 1; mi += 2) {
    cylinder(0.018, 0.020, 0.006, [mcbX, mcbY + mi * 0.28, mcbZ + mcbD/2 + 0.005], screwMat, cabinet, 10).rotation.x = Math.PI / 2;
  }

  // ---- 5. SSRs — 4× FOTEK SSR-40 DA on Middle DIN Rail ----
  // Cabinet interior ±1.25: SSR W=0.42, spacing 0.44, centered with 5.5mm margins
  var ssrSpacing = 0.44, ssrStartX = -0.335;
  renderWiredSSRShelf(cabinet, {
    railY: railY,
    ssrStartX: ssrStartX,
    ssrSpacing: ssrSpacing,
    ductZ: -0.490,
    wireMat: wireMat,
    wireBlueMat: wireBlueMat
  });

  // ---- 6. MAXGE Contactor on Middle DIN Rail, left of SSRs, 20mm gap ----
  var ctrX = ssrStartX - 0.21 - 0.20 - 0.225; // SSR0 left edge (hW=0.21) - gap - half contactor
  var contactor = createMaxgeContactor(cabinet, { x: ctrX, y: railY[1], z: -0.34 });
  animatedParts.contactors = animatedParts.contactors || [];
  animatedParts.contactors.push(contactor.blueCore);

  // ---- 7. Terminal Blocks — 12 blocks on Bottom DIN Rail ----
  var tbCount = 12, tbW = 0.07, tbH = 0.18, tbD = 0.045;
  var tbStartX = -(tbCount * tbW)/2 + tbW/2; // centered
  for (var ti = 0; ti < tbCount; ti++) {
    var tx = tbStartX + ti * tbW;
    var isBlue = ti < 3 || ti >= 9; // first 3 and last 3 are blue (DC/neutral)
    var mat = isBlue ? tbBlueMat : tbGreyMat;
    // Block body
    box([tbW - 0.006, tbH, tbD], [tx, railY[2], -0.485], mat, cabinet);
    // Silver screw top
    cylinder(0.016, 0.018, 0.005, [tx, railY[2] + tbH/2 - 0.005, -0.482], screwMat, cabinet, 8).rotation.x = Math.PI / 2;
    // Identification label (canvas)
    var lblC = document.createElement("canvas"); lblC.width = 20; lblC.height = 18;
    var lctx = lblC.getContext("2d");
    lctx.fillStyle = "#fff"; lctx.fillRect(0, 0, 20, 18);
    lctx.fillStyle = "#000"; lctx.font = "bold 9px Arial"; lctx.textAlign = "center"; lctx.textBaseline = "middle";
    lctx.fillText(ti < 9 ? (ti+1).toString() : "N", 10, 9);
    var lblTex = new THREE.CanvasTexture(lblC);
    var lblMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.025, 0.022), new THREE.MeshBasicMaterial({ map: lblTex, transparent: true, depthWrite: false }));
    lblMesh.position.set(tx, railY[2] - tbH/2 - 0.002, -0.482);
    cabinet.add(lblMesh);
  }
  // Terminal block rail cover
  box([tbCount * tbW, 0.010, 0.004], [0, railY[2] - tbH/2 - 0.012, -0.483], new THREE.MeshStandardMaterial({ color: 0x888, roughness: 0.3 }), cabinet);

  // ---- 8. Power Supply (PSU) — Bottom-Right ----
  // Dimensions: 0.60 wide × 0.40 tall × 0.15 deep
  var psuX = 0.65, psuY = -0.85, psuZ = -0.460;
  var psuW = 0.60, psuH = 0.40, psuD = 0.12;
  // Main casing
  box([psuW, psuH, psuD], [psuX, psuY, psuZ], psuCaseMat, cabinet);
  // Perforated mesh (wireframe overlay)
  var psuMeshMat = new THREE.MeshBasicMaterial({ color: 0x777, wireframe: true, transparent: true, opacity: 0.15 });
  var psuMesh = new THREE.Mesh(new THREE.BoxGeometry(psuW - 0.02, psuH - 0.02, psuD - 0.005), psuMeshMat);
  psuMesh.position.set(psuX, psuY, psuZ);
  cabinet.add(psuMesh);
  // Yellow warning sticker on top face
  var warnC = document.createElement("canvas"); warnC.width = 180; warnC.height = 100;
  var wctx = warnC.getContext("2d");
  wctx.fillStyle = "#ffcc00"; wctx.fillRect(0, 0, 180, 100);
  wctx.fillStyle = "#000"; wctx.font = "bold 28px Arial"; wctx.textAlign = "center"; wctx.textBaseline = "middle";
  wctx.fillText("CAUTION", 90, 35);
  wctx.font = "16px Arial"; wctx.fillText("24V DC Power Supply", 90, 65);
  var warnTex = new THREE.CanvasTexture(warnC);
  var warnLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.10), new THREE.MeshBasicMaterial({ map: warnTex, depthWrite: false }));
  warnLabel.position.set(psuX, psuY + psuH/2 + 0.002, psuZ);
  cabinet.add(warnLabel);
  // Green 'Power On' LED
  var psuLedMat = new THREE.MeshStandardMaterial({ color: 0x00ff44, emissive: 0x00ff44, emissiveIntensity: 0.5 });
  var psuLed = new THREE.Mesh(new THREE.CircleGeometry(0.008, 12), psuLedMat);
  psuLed.position.set(psuX + psuW/2 - 0.04, psuY - psuH/2 + 0.04, psuZ + psuD/2 + 0.002);
  cabinet.add(psuLed);
  // Terminal strip with 7 screws (L, N, GND, -V, -V, +V, +V)
  var stripLabels = ["L", "N", "GND", "-V", "-V", "+V", "+V"];
  for (var pi = 0; pi < 7; pi++) {
    var sx = psuX - psuW/2 + 0.04 + pi * 0.075;
    cylinder(0.016, 0.018, 0.005, [sx, psuY - psuH/2 + 0.006, psuZ + psuD/2 + 0.003], screwMat, cabinet, 8).rotation.x = Math.PI / 2;
  }

  // ---- 9. WIRING HARNESS (CatmullRomCurve3) ----
  // Red (Power) wires from components to terminal blocks
  var wirePoints = [
    // VFD to terminal block
    [-0.44, 0.90, -0.33, -0.30, 0.05, -0.47],
    // MCB to terminal block
    [-0.90, 0.20, -0.47, -0.60, -0.10, -0.47],
    // SSR1 to terminal block
    [-0.72, -0.05, -0.33, -0.40, -0.30, -0.47],
    // SSR2 to terminal block
    [-0.24, -0.05, -0.33, -0.10, -0.30, -0.47],
    // Contactor to terminal block
    [-1.18, -0.05, -0.33, -0.80, -0.30, -0.47],
  ];
  wirePoints.forEach(function(wp) {
    var start = new THREE.Vector3(wp[0], wp[1], wp[2]);
    var mid = new THREE.Vector3((wp[0]+wp[3])/2, (wp[1]+wp[4])/2 - 0.10, (wp[2]+wp[5])/2);
    var end = new THREE.Vector3(wp[3], wp[4], wp[5]);
    var curve = new THREE.CatmullRomCurve3([start, mid, end]);
    cabinet.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.012, 6, false), wireMat));
  });
  // Blue (Neutral) wires
  var bluePoints = [
    [-0.44, 0.85, -0.33, -0.20, 0.05, -0.47],
    [-0.24, -0.10, -0.33, 0.00, -0.30, -0.47],
    [0.24, -0.10, -0.33, 0.20, -0.30, -0.47],
  ];
  bluePoints.forEach(function(wp) {
    var start = new THREE.Vector3(wp[0], wp[1], wp[2]);
    var mid = new THREE.Vector3((wp[0]+wp[3])/2, (wp[1]+wp[4])/2 - 0.08, (wp[2]+wp[5])/2);
    var end = new THREE.Vector3(wp[3], wp[4], wp[5]);
    var curve = new THREE.CatmullRomCurve3([start, mid, end]);
    cabinet.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.010, 5, false), wireBlueMat));
  });
  // Yellow/Green (GND) wires
  var gndPoints = [
    [-0.90, 0.15, -0.47, -0.50, -0.10, -0.47],
    [0.72, -0.10, -0.33, 0.40, -0.30, -0.47],
  ];
  gndPoints.forEach(function(wp) {
    var start = new THREE.Vector3(wp[0], wp[1], wp[2]);
    var mid = new THREE.Vector3((wp[0]+wp[3])/2, (wp[1]+wp[4])/2 - 0.06, (wp[2]+wp[5])/2);
    var end = new THREE.Vector3(wp[3], wp[4], wp[5]);
    var curve = new THREE.CatmullRomCurve3([start, mid, end]);
    cabinet.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.010, 5, false), wireGndMat));
  });

  return { doorPivot };
}

function createHopper(machine) {
  const hopper = new THREE.Group();
  hopper.position.set(-1.55, 0.93, 0);
  machine.add(hopper);

  const outerTop = { x: 1.04, z: 0.86 };
  const innerBottom = { x: 0.34, z: 0.3 };
  const bottomY = -0.28;
  const topY = 1.06;
  const wallMat = materials.green;
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0x0f7f2f,
    roughness: 0.48,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });

  const cornersBottom = [
    new THREE.Vector3(-innerBottom.x, bottomY, -innerBottom.z),
    new THREE.Vector3(innerBottom.x, bottomY, -innerBottom.z),
    new THREE.Vector3(innerBottom.x, bottomY, innerBottom.z),
    new THREE.Vector3(-innerBottom.x, bottomY, innerBottom.z),
  ];
  const cornersTop = [
    new THREE.Vector3(-outerTop.x, topY, -outerTop.z),
    new THREE.Vector3(outerTop.x, topY, -outerTop.z),
    new THREE.Vector3(outerTop.x, topY, outerTop.z),
    new THREE.Vector3(-outerTop.x, topY, outerTop.z),
  ];

  function hopperWall(a, b, c, d, material) {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b, c, a, c, d]);
    geo.setIndex([0, 1, 2, 3, 4, 5]);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    hopper.add(mesh);
    return mesh;
  }

  for (let i = 0; i < 4; i += 1) {
    const next = (i + 1) % 4;
    hopperWall(cornersBottom[i], cornersBottom[next], cornersTop[next], cornersTop[i], wallMat);
    hopperWall(cornersTop[i].clone().multiplyScalar(0.92), cornersTop[next].clone().multiplyScalar(0.92), cornersBottom[next], cornersBottom[i], innerMat);
  }

  const rimBars = [
    { size: [outerTop.x * 2 + 0.16, 0.08, 0.08], pos: [0, topY + 0.03, -outerTop.z - 0.02] },
    { size: [outerTop.x * 2 + 0.16, 0.08, 0.08], pos: [0, topY + 0.03, outerTop.z + 0.02] },
    { size: [0.08, 0.08, outerTop.z * 2 + 0.16], pos: [-outerTop.x - 0.02, topY + 0.03, 0] },
    { size: [0.08, 0.08, outerTop.z * 2 + 0.16], pos: [outerTop.x + 0.02, topY + 0.03, 0] },
  ];
  rimBars.forEach((bar) => box(bar.size, bar.pos, materials.darkGreen, hopper));

  box([0.36, 0.11, 0.54], [0, -0.595, 0], materials.darkGreen, hopper);
  box([0.36, 0.37, 0.09], [0, -0.465, 0.225], materials.darkGreen, hopper);
  box([0.36, 0.37, 0.09], [0, -0.465, -0.225], materials.darkGreen, hopper);
  box([0.13, 0.37, 0.54], [-0.245, -0.465, 0], materials.darkGreen, hopper);
  box([0.13, 0.37, 0.54], [0.245, -0.465, 0], materials.darkGreen, hopper);

  const basePlate = box([1.12, 0.12, 0.72], [0, -0.72, 0], materials.green, hopper);
  box([1.22, 0.1, 0.14], [0, -0.88, 0.44], materials.metal, hopper);
  box([1.22, 0.1, 0.14], [0, -0.88, -0.44], materials.metal, hopper);
  const screwMat = new THREE.MeshStandardMaterial({ color: 0xd7d9d4, roughness: 0.32, metalness: 0.72 });
  [
    [-0.52, -0.62, 0.34],
    [0.52, -0.62, 0.34],
    [-0.52, -0.62, -0.34],
    [0.52, -0.62, -0.34],
  ].forEach((position) => {
    const screw = cylinder(0.045, 0.045, 0.035, position, screwMat, hopper, 18);
    screw.rotation.x = Math.PI / 2;
  });

  const lipLine = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(outerTop.x * 2 + 0.02, 0.04, outerTop.z * 2 + 0.02)),
    new THREE.LineBasicMaterial({ color: 0x0b2d16 })
  );
  lipLine.position.set(0, topY + 0.06, 0);
  hopper.add(lipLine);

  createLabel("HOPPER FEED", [0.18, 1.28, 0.82], hopper);
  return hopper;
}

function createHeatingBarrel(machine) {
  const group = new THREE.Group();
  group.position.set(0.22, 0.57, 0);
  machine.add(group);

  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x8a8d8c, roughness: 0.35, metalness: 0.65 });
  const barrel = cylinder(0.18, 0.18, 2.35, [0.1, 0, 0], barrelMat, group, 48);
  barrel.rotation.z = Math.PI / 2;
  animatedParts.barrels.push(barrelMat);

  const heaterPositions = [-0.72, -0.08, 0.56];
  heaterPositions.forEach((x, i) => {
    const band = cylinder(0.265, 0.265, 0.28, [x, 0, 0], materials.copper, group, 44);
    band.rotation.z = Math.PI / 2;
    animatedParts.heaters.push(band);

    const clampTop = box([0.07, 0.46, 0.06], [x, 0.34, 0.16], materials.darkMetal, group);
    clampTop.rotation.z = 0.16;
    const clampBottom = box([0.07, 0.46, 0.06], [x, -0.34, -0.16], materials.darkMetal, group);
    clampBottom.rotation.z = -0.16;

    const sensor = cylinder(0.045, 0.045, 0.34, [x + 0.03, 0.3, 0.02], materials.metal, group, 18);
    sensor.rotation.x = Math.PI / 2;
    const sensorHead = cylinder(0.06, 0.06, 0.07, [x + 0.03, 0.48, 0.02], materials.darkMetal, group, 18);
    sensorHead.rotation.x = Math.PI / 2;

    const wireStart = new THREE.Vector3(x + 0.03, 0.52, 0.02);
    const wireEnd = new THREE.Vector3(x + 0.35, 0.66, -0.42);
    const wireCurve = new THREE.CatmullRomCurve3([
      wireStart,
      new THREE.Vector3(x + 0.2, 0.7, -0.2),
      wireEnd,
    ]);
    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(wireCurve, 18, 0.012, 8, false),
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffd21f : 0x202423, roughness: 0.48 })
    );
    wire.castShadow = true;
    group.add(wire);
  });

  const nozzle = cylinder(0.16, 0.09, 0.34, [1.42, 0, 0], materials.darkMetal, group, 32);
  nozzle.rotation.z = Math.PI / 2;
  const inletCoupler = cylinder(0.2, 0.2, 0.12, [-1.08, 0, 0], materials.darkMetal, group, 32);
  inletCoupler.rotation.z = Math.PI / 2;
  box([2.35, 0.055, 0.055], [0.14, -0.32, 0.32], materials.metal, group);
  box([2.35, 0.055, 0.055], [0.14, -0.32, -0.32], materials.metal, group);
  createLabel("HEATING ZONE", [0.38, 0.78, 0.56], group);
  return group;
}

function createCoolingAndSpool(machine) {
  const group = new THREE.Group();
  group.position.set(2.8, 0.32, 0);
  machine.add(group);

  // 1. Water Tank (Grey Plastic) - Oval Shape
  const tankGroup = new THREE.Group();
  tankGroup.position.set(-0.55, -0.02, 0); 
  group.add(tankGroup);

  const tankMat = new THREE.MeshStandardMaterial({ color: 0x7a7a7a, roughness: 0.5, metalness: 0.1 });
  
  const tankDepth = 0.42;
  const trX = 0.32, trZ = 0.32;
  const baseShape = new THREE.Shape();
  baseShape.absellipse(0, 0, trX, trZ, 0, Math.PI * 2, false, 0);
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, { depth: 0.05, bevelEnabled: false, curveSegments: 32 });
  const baseMesh = new THREE.Mesh(baseGeo, tankMat);
  baseMesh.rotation.x = -Math.PI / 2;
  tankGroup.add(baseMesh);

  const outerShape = new THREE.Shape();
  outerShape.absellipse(0, 0, trX, trZ, 0, Math.PI * 2, false, 0);
  const outerHole = new THREE.Path();
  outerHole.absellipse(0, 0, trX - 0.05, trZ - 0.05, 0, Math.PI * 2, true, 0);
  outerShape.holes.push(outerHole);
  const outerGeo = new THREE.ExtrudeGeometry(outerShape, { depth: tankDepth, bevelEnabled: false, curveSegments: 32 });
  const outerMesh = new THREE.Mesh(outerGeo, tankMat);
  outerMesh.rotation.x = -Math.PI / 2;
  tankGroup.add(outerMesh);

  const irX = 0.12, irZ = 0.12;
  const innerShape = new THREE.Shape();
  innerShape.absellipse(0, 0, irX, irZ, 0, Math.PI * 2, false, 0);
  const innerHole = new THREE.Path();
  innerHole.absellipse(0, 0, irX - 0.04, irZ - 0.04, 0, Math.PI * 2, true, 0);
  innerShape.holes.push(innerHole);
  const innerGeo = new THREE.ExtrudeGeometry(innerShape, { depth: tankDepth, bevelEnabled: false, curveSegments: 32 });
  const innerMesh = new THREE.Mesh(innerGeo, tankMat);
  innerMesh.rotation.x = -Math.PI / 2;
  tankGroup.add(innerMesh);

  const waterShape = new THREE.Shape();
  waterShape.absellipse(0, 0, trX - 0.05, trZ - 0.05, 0, Math.PI * 2, false, 0);
  const waterHole = new THREE.Path();
  waterHole.absellipse(0, 0, irX, irZ, 0, Math.PI * 2, true, 0);
  waterShape.holes.push(waterHole);
  const waterGeo = new THREE.ExtrudeGeometry(waterShape, { depth: tankDepth - 0.07, bevelEnabled: false, curveSegments: 32 });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x00a0e0, transparent: true, opacity: 0.9,
    roughness: 0.15, metalness: 0.0, side: THREE.DoubleSide,
    emissive: 0x0088ee, emissiveIntensity: 0.8
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = 0.03; 
  tankGroup.add(waterMesh);

  const surfMat = new THREE.MeshPhysicalMaterial({
    color: 0x66ffff, transparent: false, roughness: 0.05,
    metalness: 0.05, side: THREE.DoubleSide,
    emissive: 0x44ccff, emissiveIntensity: 1.4
  });
  const surfShape = new THREE.Shape();
  surfShape.absellipse(0, 0, trX - 0.05, trZ - 0.05, 0, Math.PI * 2, false, 0);
  const surfHole = new THREE.Path();
  surfHole.absellipse(0, 0, irX, irZ, 0, Math.PI * 2, true, 0);
  surfShape.holes.push(surfHole);
  const surfGeo = new THREE.ShapeGeometry(surfShape, 48);
  const waterSurf = new THREE.Mesh(surfGeo, surfMat);
  waterSurf.rotation.x = -Math.PI / 2;
  waterSurf.position.y = 0.38;
  const origPos = surfGeo.attributes.position.array.slice();
  tankGroup.add(waterSurf);
  animatedParts.waterSurf = { mesh: waterSurf, orig: origPos };

  box([0.12, 0.2, 0.12], [0, 0.02, trZ + 0.04], tankMat, tankGroup);

  const rippleCount = 40;
  const ripplePos = new Float32Array(rippleCount * 3);
  const rippleState = [];
  const rShape = new THREE.Shape();
  rShape.absellipse(0, 0, trX - 0.05 - 0.02, trZ - 0.05 - 0.02, 0, Math.PI * 2, false, 0);
  const rHole = new THREE.Path();
  rHole.absellipse(0, 0, irX + 0.02, irZ + 0.02, 0, Math.PI * 2, true, 0);
  rShape.holes.push(rHole);
  const rBounds = new THREE.ShapeGeometry(rShape, 48);
  const rBbox = rBounds.boundingBox || rBounds.computeBoundingBox();
  for (let i = 0; i < rippleCount; i++) {
    let x, z, valid = false;
    while (!valid) {
      x = (Math.random() - 0.5) * (trX - 0.05) * 1.8;
      z = (Math.random() - 0.5) * (trZ - 0.05) * 1.8;
      if ((x*x)/((trX-0.07)*(trX-0.07)) + (z*z)/((trZ-0.07)*(trZ-0.07)) < 1 &&
          !(Math.abs(x) < irX + 0.03 && Math.abs(z) < irZ + 0.03)) valid = true;
    }
    ripplePos[i*3] = x;
    ripplePos[i*3+1] = 0;
    ripplePos[i*3+2] = z;
    rippleState.push({ phase: Math.random() * Math.PI * 2, speed: 1.5 + Math.random() * 2.5 });
  }
  const rippleGeo = new THREE.BufferGeometry();
  rippleGeo.setAttribute('position', new THREE.BufferAttribute(ripplePos, 3));
  const rippleMat = new THREE.PointsMaterial({
    color: 0x88ffff, size: 0.015, transparent: true, opacity: 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const ripples = new THREE.Points(rippleGeo, rippleMat);
  ripples.position.y = 0.385;
  tankGroup.add(ripples);
  animatedParts.waterRipples = { points: ripples, state: rippleState, origPos: ripplePos.slice() };

  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x6a6d6c, roughness: 0.3, metalness: 0.4 });
  const passagePipe = cylinder(0.03, 0.03, trX * 2 - 0.06, [0, tankDepth - 0.05, 0], pipeMat, tankGroup, 24);
  passagePipe.rotation.x = Math.PI / 2;

  // 2. Water Pump (next to tank)
  const pumpGroup = new THREE.Group();
  pumpGroup.position.set(-0.12, 0.17, 0);
  group.add(pumpGroup);

  const motor = cylinder(0.12, 0.12, 0.3, [0, 0.15, 0], materials.metal, pumpGroup, 32);

  const pumpHead = cylinder(0.13, 0.13, 0.15, [0, -0.075, 0], materials.white, pumpGroup, 32);
  box([0.12, 0.15, 0.28], [0, -0.075, 0], materials.white, pumpGroup); 

  const strap1 = cylinder(0.125, 0.125, 0.04, [0, 0.15, 0], materials.rubber, pumpGroup, 32);
  const strap2 = cylinder(0.125, 0.125, 0.04, [0, 0.25, 0], materials.rubber, pumpGroup, 32);

  // 3. Green Silicone Tubes (pump → tank)
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0x0dbf2b, roughness: 0.3, metalness: 0.1 });
  
  const curve1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 0.10, 0.10),
    new THREE.Vector3(-0.30, 0.30, 0.24),
    new THREE.Vector3(-0.44, 0.36, 0.22),
  ]);
  const tube1 = new THREE.Mesh(new THREE.TubeGeometry(curve1, 24, 0.025, 12, false), tubeMat);
  group.add(tube1);

  const curve2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 0.10, -0.10),
    new THREE.Vector3(-0.30, 0.30, -0.24),
    new THREE.Vector3(-0.44, 0.36, -0.22),
  ]);
  const tube2 = new THREE.Mesh(new THREE.TubeGeometry(curve2, 24, 0.025, 12, false), tubeMat);
  group.add(tube2);

  // 4. Cooling Fans (High Detail SolidWorks-Style)
  const fanGroup = new THREE.Group();
  fanGroup.position.set(0.8, 0.06, 0);
  group.add(fanGroup);

  const paintMat = new THREE.MeshStandardMaterial({ color: 0x3aa03a, roughness: 0.3, metalness: 0.6 });
  const plasticMat = new THREE.MeshStandardMaterial({ color: 0x181a18, roughness: 0.6, metalness: 0.2 });
  const screwMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.4, metalness: 0.8 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x181818, roughness: 0.25, metalness: 0.3 });

  // Stamped Sheet Metal Casing
  const casingShape = new THREE.Shape();
  const cw = 0.7, cd = 0.38, cr = 0.02;
  casingShape.moveTo(-cw+cr, -cd);
  casingShape.lineTo(cw-cr, -cd);
  casingShape.quadraticCurveTo(cw, -cd, cw, -cd+cr);
  casingShape.lineTo(cw, cd-cr);
  casingShape.quadraticCurveTo(cw, cd, cw-cr, cd);
  casingShape.lineTo(-cw+cr, cd);
  casingShape.quadraticCurveTo(-cw, cd, -cw, cd-cr);
  casingShape.lineTo(-cw, -cd+cr);
  casingShape.quadraticCurveTo(-cw, -cd, -cw+cr, -cd);

  // 2 Fan Cutouts
  [[-0.35, 0], [0.35, 0]].forEach(([x, y]) => {
    const cutout = new THREE.Path();
      cutout.absarc(x, y, 0.33, 0, Math.PI * 2, true);
    casingShape.holes.push(cutout);
  });
  
  // Ventilation Slots
  const slotW = 0.015, slotH = 0.06;
  [[-0.6, 0.3], [0, 0.3], [0.6, 0.3], [-0.6, -0.3], [0, -0.3], [0.6, -0.3]].forEach(([sx, sy]) => {
    const slot = new THREE.Path();
    slot.moveTo(sx - slotW, sy - slotH);
    slot.lineTo(sx - slotW, sy + slotH);
    slot.lineTo(sx + slotW, sy + slotH);
    slot.lineTo(sx + slotW, sy - slotH);
    casingShape.holes.push(slot);
  });

  const fanCasingDepth = 0.03; // increased depth for taller green housing
  const casingGeo = new THREE.ExtrudeGeometry(casingShape, { depth: fanCasingDepth, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 3, curveSegments: 48 });
  const casingMesh = new THREE.Mesh(casingGeo, paintMat);
  casingMesh.rotation.x = Math.PI / 2;
  // Raise the green housing to sit above black screws and internal parts
  casingMesh.position.y = 0.07;
  casingMesh.castShadow = true;
  casingMesh.receiveShadow = true;
  casingMesh.receiveShadow = true;
  fanGroup.add(casingMesh);

// Single solid green housing covering black parts
// Increase the extruded depth to cover all black parts below
const housingDepth = 0.1;
// Recreate geometry with new depth (reuse existing casingShape)
const newCasingGeo = new THREE.ExtrudeGeometry(casingShape, { depth: housingDepth, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 3, curveSegments: 48 });
// Dispose old geometry and assign new one
casingMesh.geometry.dispose();
casingMesh.geometry = newCasingGeo;
// Adjust position to keep top level the same (already at y=0.07)
casingMesh.position.y = 0.07;
// No additional flanges needed – the extruded shape now fully covers black components.
// Ensure the mesh is added (already added earlier).

  // Updated flanges to fully cover black parts on all four sides
  const flangeThickness = 0.06; // taller flanges
  const flangeGeo = new THREE.BoxGeometry(1.4, flangeThickness, fanCasingDepth);
  const frontFlange = new THREE.Mesh(flangeGeo, paintMat);
  frontFlange.position.set(0, flangeThickness/2, 0.38); // raise to cover top
  fanGroup.add(frontFlange);
  const backFlange = new THREE.Mesh(flangeGeo, paintMat);
  backFlange.position.set(0, flangeThickness/2, -0.38);
  fanGroup.add(backFlange);
  // Side flanges (left & right) to cover sides
  const sideFlangeGeo = new THREE.BoxGeometry(fanCasingDepth, flangeThickness, 0.6);
  const leftFlange = new THREE.Mesh(sideFlangeGeo, paintMat);
  leftFlange.position.set(-0.7, flangeThickness/2, 0);
  fanGroup.add(leftFlange);
  const rightFlange = leftFlange.clone();
  rightFlange.position.set(0.7, flangeThickness/2, 0);
  fanGroup.add(rightFlange);

  // 6 Screws
  const screws = [[-0.6, 0.055, -0.25], [0, 0.055, -0.25], [0.6, 0.055, -0.25], [-0.6, 0.055, 0.25], [0, 0.055, 0.25], [0.6, 0.055, 0.25]];
  screws.forEach(pos => {
    const screwHead = cylinder(0.025, 0.025, 0.01, pos, screwMat, fanGroup, 24);
    const cut1 = box([0.03, 0.012, 0.008], pos, materials.darkMetal, fanGroup); cut1.rotation.y = Math.PI / 4;
    const cut2 = box([0.008, 0.012, 0.03], pos, materials.darkMetal, fanGroup); cut2.rotation.y = Math.PI / 4;
  });

  // 2 Realistic PC Fans
  for (let i = 0; i < 2; i += 1) {
    const cx = -0.35 + i * 0.7;
    const fanUnit = new THREE.Group();
      fanUnit.position.set(cx, -0.01, 0); // Slightly raised to avoid casing interference
    fanGroup.add(fanUnit);

    // Frame Square Shroud (Thicker)
    const frameShape = new THREE.Shape();
    const fs = 0.33, fr = 0.03;
    frameShape.moveTo(-fs+fr, -fs);
    frameShape.lineTo(fs-fr, -fs);
    frameShape.quadraticCurveTo(fs, -fs, fs, -fs+fr);
    frameShape.lineTo(fs, fs-fr);
    frameShape.quadraticCurveTo(fs, fs, fs-fr, fs);
    frameShape.lineTo(-fs+fr, fs);
    frameShape.quadraticCurveTo(-fs, fs, -fs, fs-fr);
    frameShape.lineTo(-fs, -fs+fr);
    frameShape.quadraticCurveTo(-fs, -fs, -fs+fr, -fs);
    const bore = new THREE.Path();
    bore.absarc(0, 0, 0.31, 0, Math.PI * 2, true);
    frameShape.holes.push(bore);

    const frameGeo = new THREE.ExtrudeGeometry(frameShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, curveSegments: 32 }); // Thicker frame
    const frameMesh = new THREE.Mesh(frameGeo, plasticMat);
    frameMesh.rotation.x = Math.PI / 2;
    frameMesh.position.y = 0.06;
    fanUnit.add(frameMesh);

    // Stator (Fixed Hub & Struts)
      const statorHub = cylinder(0.18, 0.18, 0.09, [0, 0.02, 0], plasticMat, fanUnit, 48); // Thicker hub for larger fan
    for(let s = 0; s < 3; s++) {
      const angle = (s / 3) * Math.PI * 2 + Math.PI / 6;
      const strutPivot = new THREE.Group();
      strutPivot.rotation.y = angle;
      fanUnit.add(strutPivot);
      
      const strutShape = new THREE.Shape();
      strutShape.moveTo(0.13, -0.01);
      strutShape.quadraticCurveTo(0.24, 0.05, 0.31, 0.01);
      strutShape.lineTo(0.31, 0.04);
      strutShape.quadraticCurveTo(0.24, 0.09, 0.13, 0.03);
      const strutGeo = new THREE.ExtrudeGeometry(strutShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002 }); // Thicker struts
      const strutMesh = new THREE.Mesh(strutGeo, plasticMat);
      strutMesh.rotation.x = Math.PI / 2;
      strutMesh.position.y = 0.06;
      strutPivot.add(strutMesh);

      // Wires on one strut
      if (s === 0) {
        const pathR = new THREE.CatmullRomCurve3([new THREE.Vector3(0.13, 0.04, -0.015), new THREE.Vector3(0.23, 0.04, -0.035), new THREE.Vector3(0.32, 0.04, -0.015)]);
        const pathB = new THREE.CatmullRomCurve3([new THREE.Vector3(0.13, 0.04, 0.005), new THREE.Vector3(0.23, 0.04, 0.025), new THREE.Vector3(0.32, 0.04, 0.005)]);
        strutPivot.add(new THREE.Mesh(new THREE.TubeGeometry(pathR, 12, 0.004, 6, false), new THREE.MeshBasicMaterial({color: 0xcc0000})));
        strutPivot.add(new THREE.Mesh(new THREE.TubeGeometry(pathB, 12, 0.004, 6, false), new THREE.MeshBasicMaterial({color: 0x111111})));
      }
    }

    // Rotor (Spinning Hub & Blades)
    const rotorGroup = new THREE.Group();
    rotorGroup.rotation.x = -Math.PI / 2; // Orient local Z to point UP (global Y)
    fanUnit.add(rotorGroup);
    animatedParts.fans.push(rotorGroup);
    
    // Rotor Hub Cylinder (flat on top, as seen from the back)
      const domeGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.14, 48); // Enlarged rotor hub
    const rotorHub = new THREE.Mesh(domeGeo, plasticMat);
      rotorHub.position.z = -0.04; // Align with larger hub
    rotorHub.rotation.x = Math.PI / 2; // Align cylinder with local Z
    rotorGroup.add(rotorHub);

    // 7 Swept Blades
    for (let b = 0; b < 7; b++) {
      const bPivot = new THREE.Group();
      bPivot.rotation.z = (b / 7) * Math.PI * 2; // Rotate around Z (UP)
      bPivot.position.z = -0.04; // Pull blades slightly outward to avoid hub clash
      rotorGroup.add(bPivot);
      
      const bladeShape = new THREE.Shape();
      const hr = 0.13;
      bladeShape.moveTo(hr, -0.05);
      bladeShape.bezierCurveTo(0.22, -0.16, 0.29, -0.11, 0.305, -0.03); // Leading edge
      bladeShape.bezierCurveTo(0.31, 0.06, 0.28, 0.15, 0.22, 0.18); // Tip
      bladeShape.bezierCurveTo(0.17, 0.15, 0.14, 0.06, hr, 0.03); // Trailing edge
      bladeShape.lineTo(hr, -0.05);
      
      const bGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, curveSegments: 24 }); // Thicker blades for realism
      bGeo.translate(0, 0, -0.008); // center the depth (thickness along Z)
      const bMesh = new THREE.Mesh(bGeo, bladeMat);
      
      bMesh.rotation.x = -Math.PI / 7; // Pitch angle
      bMesh.rotation.y = Math.PI / 16; // Twist
      bPivot.add(bMesh);
    }
  }

  // 4.5 Filament Puller (NEMA 17 + Extruder Block)
  const pullerGroup = new THREE.Group();
  pullerGroup.position.set(2.0, -0.1, -0.06); 
  group.add(pullerGroup);

  const nemaShape = new THREE.Shape();
  const nw = 0.42, nh = 0.42, nr = 0.05;
  nemaShape.moveTo(-nw/2 + nr, -nh/2);
  nemaShape.lineTo(nw/2 - nr, -nh/2);
  nemaShape.quadraticCurveTo(nw/2, -nh/2, nw/2, -nh/2 + nr);
  nemaShape.lineTo(nw/2, nh/2 - nr);
  nemaShape.quadraticCurveTo(nw/2, nh/2, nw/2 - nr, nh/2);
  nemaShape.lineTo(-nw/2 + nr, nh/2);
  nemaShape.quadraticCurveTo(-nw/2, nh/2, -nw/2, nh/2 - nr);
  nemaShape.lineTo(-nw/2, -nh/2 + nr);
  nemaShape.quadraticCurveTo(-nw/2, -nh/2, -nw/2 + nr, -nh/2);

  const blackStackGeo = new THREE.ExtrudeGeometry(nemaShape, { depth: 0.34, bevelEnabled: false, curveSegments: 16 });
  const blackStack = new THREE.Mesh(blackStackGeo, materials.darkMetal);
  blackStack.rotation.x = Math.PI / 2;
  blackStack.position.y = 0.25; 
  pullerGroup.add(blackStack);

  const capGeo = new THREE.ExtrudeGeometry(nemaShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 });
  const capTop = new THREE.Mesh(capGeo, materials.metal);
  capTop.rotation.x = Math.PI / 2;
  capTop.position.y = 0.29; 
  pullerGroup.add(capTop);
  
  const capBot = new THREE.Mesh(capGeo, materials.metal);
  capBot.rotation.x = Math.PI / 2;
  capBot.position.y = -0.09; 
  pullerGroup.add(capBot);

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.8 });
  const exShape = new THREE.Shape();
  exShape.moveTo(-nw/2 + nr, nh/2);
  exShape.lineTo(nw/2 - nr, nh/2);
  exShape.quadraticCurveTo(nw/2, nh/2, nw/2, nh/2 - nr);
  exShape.lineTo(nw/2, -nh/2 + nr);
  exShape.quadraticCurveTo(nw/2, -nh/2, nw/2 - nr, -nh/2);
  
  exShape.lineTo(0.12, -nh/2);
  exShape.lineTo(0.12, -0.1);
  exShape.lineTo(-0.12, -0.1);
  
  exShape.lineTo(-0.12, -nh/2 - 0.1);
  exShape.quadraticCurveTo(-0.12, -nh/2 - 0.1 - nr, -0.12 - nr, -nh/2 - 0.1 - nr);
  exShape.lineTo(-nw/2 + nr, -nh/2 - 0.1 - nr);
  exShape.quadraticCurveTo(-nw/2, -nh/2 - 0.1 - nr, -nw/2, -nh/2 - 0.1);
  
  exShape.lineTo(-nw/2, nh/2 - nr);
  exShape.quadraticCurveTo(-nw/2, nh/2, -nw/2 + nr, nh/2);

  const centerCutout = new THREE.Path();
  centerCutout.absarc(0, 0, 0.14, 0, Math.PI * 2, true);
  exShape.holes.push(centerCutout);

  const goldGeo = new THREE.ExtrudeGeometry(exShape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 3 });
  const goldBlock = new THREE.Mesh(goldGeo, goldMat);
  goldBlock.rotation.x = Math.PI / 2;
  goldBlock.position.y = 0.39; 
  pullerGroup.add(goldBlock);

  const springPivot = new THREE.Group();
  springPivot.position.set(0, 0.34, 0.15); 
  springPivot.rotation.z = Math.PI / 2;
  pullerGroup.add(springPivot);
  cylinder(0.02, 0.02, 0.3, [0, 0, 0], materials.metal, springPivot, 16); 
  cylinder(0.04, 0.04, 0.15, [0, 0, 0], materials.darkMetal, springPivot, 16); 

  const hobbedGear = cylinder(0.06, 0.06, 0.09, [0, 0.34, 0], materials.copper, pullerGroup, 16);
  animatedParts.motor.push(hobbedGear); 

  const idler = cylinder(0.06, 0.06, 0.09, [0, 0.34, 0.12], materials.metal, pullerGroup, 16);
  animatedParts.motor.push(idler); 

  cylinder(0.025, 0.025, 0.05, [0, 0.43, 0], materials.metal, pullerGroup, 16); 
  
  createLabel("NEMA 17 TRACTOR", [1.6, 0.6, 0.3], group);

  createLabel("WATER COOLING", [-0.6, 0.5, -0.5], group);
  createLabel("AIR FANS", [0.8, -0.4, -0.4], group);

  // 5. Spool Arm and Stand
  const spoolArmGroup = new THREE.Group();
  spoolArmGroup.position.set(2.4, -0.18, 0); 
  group.add(spoolArmGroup);
  
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x7a7e7a, roughness: 0.3, metalness: 0.5 });
  cylinder(0.09, 0.11, 0.02, [0, 0, 0], materials.metal, spoolArmGroup, 24);
  cylinder(0.07, 0.09, 0.34, [0, 0.17, 0], bracketMat, spoolArmGroup, 24);

  const armLength = 1.0;
  const armMat = new THREE.MeshStandardMaterial({ color: 0xe8ece8, roughness: 0.4, metalness: 0.05 });
  const armMesh = box([armLength, 0.08, 0.35], [armLength / 2, 0.04, 0], armMat, spoolArmGroup);

  box([0.06, 0.28, 0.25], [armLength, 0.18, 0], bracketMat, spoolArmGroup);
  cylinder(0.035, 0.035, 0.16, [armLength, 0.40, 0], materials.metal, spoolArmGroup, 16);

  const spoolGroup = new THREE.Group();
  spoolGroup.position.set(armLength, 0.48, 0);
  spoolArmGroup.add(spoolGroup);

  const spoolBlack = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
  const spoolCore = cylinder(0.2, 0.2, 0.4, [0, 0, 0], spoolBlack, spoolGroup, 48);
  
  const filamentObj = cylinder(0.4, 0.4, 0.38, [0, 0, 0], materials.white, spoolGroup, 64);
  
  const flangeA = cylinder(0.5, 0.5, 0.04, [0, 0.2, 0], spoolBlack, spoolGroup, 64);
  const flangeB = cylinder(0.5, 0.5, 0.04, [0, -0.2, 0], spoolBlack, spoolGroup, 64);

  const windMat = new THREE.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.4 });
  class SpoolWindCurve extends THREE.Curve {
    constructor(radius, height, turns, phase) {
      super(); this.radius = radius; this.height = height; this.turns = turns; this.phase = phase || 0;
    }
    getPoint(t, target = new THREE.Vector3()) {
      const a = t * Math.PI * 2 * this.turns + this.phase;
      const y = t * this.height - this.height / 2;
      return target.set(Math.cos(a) * this.radius, y, Math.sin(a) * this.radius);
    }
  }
  for (let layer = 0; layer < 2; layer++) {
    const r = 0.4 + layer * 0.022;
    const n = 14 - layer * 3;
    const c = new SpoolWindCurve(r, 0.32, n, layer * 0.3);
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, n * 32, 0.015, 5, false), windMat);
    spoolGroup.add(m);
  }
  filamentObj.material = windMat;

  const stickerCanvas = document.createElement("canvas");
  stickerCanvas.width = 512; stickerCanvas.height = 512;
  const ctx = stickerCanvas.getContext("2d");

  ctx.fillStyle = "#f5f5f0";
  ctx.fillRect(0, 0, 512, 512);

  ctx.beginPath();
  ctx.arc(256, 256, 248, 0, Math.PI * 2);
  ctx.clip();
  ctx.save();
  ctx.beginPath();
  ctx.arc(256, 256, 248, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  const grad = ctx.createLinearGradient(120, 200, 400, 300);
  grad.addColorStop(0, "#5bb8ff");
  grad.addColorStop(0.5, "#2a82d0");
  grad.addColorStop(1, "#1a5a94");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.font = "bold 140px 'Segoe UI', Arial, sans-serif";
  ctx.fillStyle = grad;
  ctx.shadowColor = "rgba(0,0,0,0.15)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;
  ctx.fillText("ACD", 256, 220);

  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.font = "bold 38px 'Segoe UI', Arial, sans-serif";
  const subGrad = ctx.createLinearGradient(120, 300, 400, 340);
  subGrad.addColorStop(0, "#6fc3ff");
  subGrad.addColorStop(1, "#3a90d8");
  ctx.fillStyle = subGrad;
  ctx.fillText("Alpha Code Dynamic", 256, 310);

  ctx.strokeStyle = "#c0c0c0";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(160, 265);
  ctx.lineTo(352, 265);
  ctx.stroke();

  const stickerTex = new THREE.CanvasTexture(stickerCanvas);
  const stickerMat = new THREE.MeshBasicMaterial({ map: stickerTex, side: THREE.DoubleSide });
  const sticker = new THREE.Mesh(new THREE.CircleGeometry(0.38, 48), stickerMat);
  sticker.rotation.x = -Math.PI / 2;
  sticker.position.y = 0.221;
  spoolGroup.add(sticker);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.34, 0.38, 48),
    new THREE.MeshBasicMaterial({ color: 0xc9943a, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.222;
  spoolGroup.add(ring);

  animatedParts.spool.push(spoolGroup);
  createLabel("FILAMENT WINDING STAND", [3.2, 0.4, 0.22], group);

  return { waterTank: tankGroup, board: fanGroup };
}

function createBase(machine) {
  box([9.7, 0.18, 0.28], [0.02, 0.2, 0], materials.green, machine);
  const paintedWood = new THREE.MeshStandardMaterial({ color: 0xefe3d0, roughness: 0.85, metalness: 0 });
  box([4.0, 0.14, 0.94], [3.3, 0.27, 0], paintedWood, machine);
  for (const x of [-4.8, -2.8, -0.1, 1.2, 3.75, 5.9]) {
    cylinder(0.05, 0.05, 0.62, [x, -0.12, 0.12], materials.green, machine, 16);
    const foot = cylinder(0.13, 0.19, 0.06, [x, -0.45, 0.12], materials.metal, machine, 28);
    foot.receiveShadow = true;
  }
  const cableMat = new THREE.LineBasicMaterial({ color: 0x2b302f });
  const cablePoints = [
    new THREE.Vector3(-2.7, 0.35, -0.2),
    new THREE.Vector3(-1.2, -0.12, -0.28),
    new THREE.Vector3(0.8, -0.13, -0.22),
    new THREE.Vector3(3.4, 0.35, -0.18),
    new THREE.Vector3(5.3, 0.4, -0.1),
  ];
  const curve = new THREE.CatmullRomCurve3(cablePoints);
  const geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(70));
  machine.add(new THREE.Line(geometry, cableMat));
}

function createMachine() {
  const machine = new THREE.Group();
  scene.add(machine);
  createBase(machine);
  const panel = createControlPanel(machine);
  addRibbedMotor(machine);

  class SpiralCurve extends THREE.Curve {
    constructor(radius, length, turns) {
      super();
      this.radius = radius;
      this.length = length;
      this.turns = turns;
    }
    getPoint(t, optionalTarget = new THREE.Vector3()) {
      const x = t * this.length - this.length / 2;
      const angle = t * Math.PI * 2 * this.turns;
      const y = Math.cos(angle) * this.radius;
      const z = Math.sin(angle) * this.radius;
      return optionalTarget.set(x, y, z);
    }
  }

  const screwGroup = new THREE.Group();
  screwGroup.position.set(-0.925, 0.57, 0);
  machine.add(screwGroup);
  
  const screwMat = new THREE.MeshStandardMaterial({ color: 0x1844d1, roughness: 0.3, metalness: 0.2 });
  
  const shaftGeo = new THREE.CylinderGeometry(0.06, 0.06, 4.55, 32);
  const shaftMesh = new THREE.Mesh(shaftGeo, screwMat);
  shaftMesh.rotation.z = Math.PI / 2;
  screwGroup.add(shaftMesh);

  const spiral = new SpiralCurve(0.13, 4.55, 28);
  const threadGeo = new THREE.TubeGeometry(spiral, 600, 0.035, 4, false);
  const threadMesh = new THREE.Mesh(threadGeo, screwMat);
  screwGroup.add(threadMesh);

  animatedParts.auger.push(screwGroup);
  createLabel("AUGER MOTOR", [-2.95, 1.67, 0.4], machine);

  const pipeMotorToHopper = cylinder(0.18, 0.18, 1.645, [-2.55, 0.57, 0], materials.metal, machine, 32);
  pipeMotorToHopper.rotation.z = Math.PI / 2;
  
  const pipeHopperToBarrel = cylinder(0.18, 0.18, 0.515, [-1.11, 0.57, 0], materials.metal, machine, 32);
  pipeHopperToBarrel.rotation.z = Math.PI / 2;
  createHopper(machine);
  createHeatingBarrel(machine);
  createCoolingAndSpool(machine);

  const filamentPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.7, 0.57, 0),
    new THREE.Vector3(2.95, 0.54, 0.05),
    new THREE.Vector3(4.0, 0.55, 0.12),
    new THREE.Vector3(5.4, 0.50, 0.02),
    new THREE.Vector3(5.8, 0.50, 0),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 16;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 256, 16);
  ctx.fillStyle = "#e0e0d8";
  for(let i=0; i<256; i+=12) ctx.fillRect(i, 0, 6, 16);
  ctx.fillStyle = "#d0d0c8";
  for(let i=3; i<256; i+=12) ctx.fillRect(i, 0, 2, 16);
  const flowTexture = new THREE.CanvasTexture(canvas);
  flowTexture.wrapS = THREE.RepeatWrapping;
  flowTexture.wrapT = THREE.RepeatWrapping;
  flowTexture.repeat.set(60, 1);

  const filamentTube = new THREE.Mesh(
    new THREE.TubeGeometry(filamentPath, 96, 0.018, 8, false),
    new THREE.MeshStandardMaterial({ map: flowTexture, color: 0xffffff, roughness: 0.3 })
  );
  filamentTube.castShadow = true;
  machine.add(filamentTube);
  animatedParts.filament = flowTexture;

  const SMOKE_N = 200;
  const smokeOrigin = new THREE.Vector3(1.78, 0.55, 0);
  const sPos = new Float32Array(SMOKE_N * 3);
  const sState = [];
  for (let i = 0; i < SMOKE_N; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * 0.06;
    sPos[i*3] = smokeOrigin.x + Math.cos(a) * d;
    sPos[i*3+1] = smokeOrigin.y + Math.random() * 0.3;
    sPos[i*3+2] = smokeOrigin.z + Math.sin(a) * d;
    sState.push({
      vx: (Math.random() - 0.5) * 0.05,
      vy: 0.08 + Math.random() * 0.15,
      vz: (Math.random() - 0.5) * 0.05,
      maxH: 0.4 + Math.random() * 0.6,
    });
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const sC = document.createElement("canvas");
  sC.width = 16; sC.height = 16;
  const sCtx = sC.getContext("2d");
  const grad = sCtx.createRadialGradient(8,8,0,8,8,8);
  grad.addColorStop(0, "rgba(210,200,190,1)");
  grad.addColorStop(0.4, "rgba(210,200,190,0.5)");
  grad.addColorStop(1, "rgba(210,200,190,0)");
  sCtx.fillStyle = grad; sCtx.fillRect(0,0,16,16);
  const sMat = new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(sC), color: 0xccc0b0, size: 0.07,
    transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const smokeSystem = new THREE.Points(sGeo, sMat);
  machine.add(smokeSystem);
  animatedParts.smoke = { system: smokeSystem, state: sState, positions: sPos, origin: smokeOrigin };

  return panel;
}

const machineState = createMachine();

const floorMaterial = new THREE.ShadowMaterial({ opacity: 0.4 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), floorMaterial);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.49;
floor.receiveShadow = true;
scene.add(floor);

const ambient = new THREE.AmbientLight(0xffffff, 0.32);
scene.add(ambient);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
keyLight.position.set(-5, 10, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(4096, 4096);
keyLight.shadow.camera.left = -3;
keyLight.shadow.camera.right = 3;
keyLight.shadow.camera.top = 3;
keyLight.shadow.camera.bottom = -3;
keyLight.shadow.camera.near = 5;
keyLight.shadow.camera.far = 18;
keyLight.shadow.bias = -0.00005;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xccddff, 0.6);
rimLight.position.set(4, 5, -5);
scene.add(rimLight);

// Interior cabinet light (casts shadows when door opens)
const cabLight = new THREE.PointLight(0xffeedd, 0, 6, 1.2);
cabLight.position.set(-5.7, 2.5, -0.3);
scene.add(cabLight);

function setPower(value) {
  if (isEmergency && value === true) return;
  isPoweredOn = value;
  document.body.classList.toggle("powered", isPoweredOn);
  powerToggle.querySelector("span:last-child").textContent = isPoweredOn ? "إيقاف" : "تشغيل";
  powerState.textContent = isPoweredOn ? "ON" : "OFF";
  
  if (isPoweredOn) {
    playPowerOnSound();
    setFanVolume(0.05);
  }

  if (!isPoweredOn) {
    augerSpeed.textContent = "0 RPM";
    coolingState.textContent = "IDLE";
    isMelting = false;
    isRunning = false;
    screwSpeed = 0;
    powerState.textContent = "OFF";
    powerState.style.color = "";
    setMotorVolume(0);
    setFanVolume(0);
  }

  animatedParts.lights.forEach((light) => {
    if (!light.material.emissive) return;
    if (light.material === materials.greenLight) {
      light.material.emissive.set(isPoweredOn ? 0x00ff44 : 0x001a00);
      light.material.emissiveIntensity = isPoweredOn ? 2.0 : 0.15;
    } else if (light.material === materials.redLight) {
      light.material.emissive.set(isPoweredOn ? 0xff2d2a : 0x1a0000);
      light.material.emissiveIntensity = isPoweredOn ? 2.0 : 0.15;
    } else if (light.material === materials.orange) {
      light.material.emissive.set(isPoweredOn ? 0xff6600 : 0x220800);
      light.material.emissiveIntensity = isPoweredOn ? 2.5 : 0.12;
    } else {
      light.material.emissive.set(isPoweredOn ? light.material.color : 0x050505);
      light.material.emissiveIntensity = isPoweredOn ? 1.4 : 0.12;
    }
  });

}

function setRunning(value) {
  if (!isPoweredOn) return;
  isRunning = value;
  powerState.textContent = value ? "RUNNING" : "ON";
  powerState.style.color = value ? "#44ff88" : "";
  augerSpeed.textContent = value ? "HEATING..." : "STANDBY";
  coolingState.textContent = value ? "PRIMING" : "IDLE";
  if (value) {
    setMotorVolume(0.08);
    setFanVolume(0.12);
  } else {
    setMotorVolume(0);
    setFanVolume(0);
  }
}

function toggleDoor() {
  isControlDoorOpen = !isControlDoorOpen;
  doorToggle.textContent = isControlDoorOpen ? "غلق باب الكنترول" : "فتح باب الكنترول";
  playDoorSound();
}

function setLabels(value) {
  labelsVisible = value;
  labels.forEach((label) => label.classList.toggle("hidden", !labelsVisible));
  labelsToggle.textContent = labelsVisible ? "إخفاء التسميات" : "إظهار التسميات";
}

function resetView() {
  camera.position.copy(defaultCameraPosition);
  controls.target.set(0.25, 1.45, 0);
  controls.update();
}

function triggerEmergency() {
  isEmergency = !isEmergency;
  if (isEmergency) {
    setPower(false);
    isRunning = false;
    powerState.textContent = "EMERGENCY";
    powerState.style.color = "#d82420";
  } else {
    powerState.textContent = "OFF";
    powerState.style.color = "";
  }
}

powerToggle.addEventListener("click", () => setPower(!isPoweredOn));
doorToggle.addEventListener("click", toggleDoor);
labelsToggle.addEventListener("click", () => setLabels(!labelsVisible));
resetCamera.addEventListener("click", resetView);

renderer.domElement.addEventListener("pointerdown", (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickable, true);
  if (!hits.length) return;
  const action = hits[0].object.userData.action;
  const idx = hits[0].object.userData.temperatureIndex;
  if (action === "door") toggleDoor();
  if (action === "power") setPower(!isPoweredOn);
  if (action === "emergency") triggerEmergency();
  if (action === "vfdCover") isVfdCoverOpen = !isVfdCoverOpen;
  if (action === "start") setRunning(true);
  if (action === "stop") setRunning(false);
  if (action === "speed") {
    screwSpeed = (screwSpeed + 1) % 6;
    augerSpeed.textContent = screwSpeed ? `${screwSpeed * 10} RPM` : "0 RPM";
  }
  if (action === "pidUp" && idx !== undefined && idx < 3) {
    heaterTargets[idx] = Math.min(heaterTargets[idx] + 5, 300);
  }
  if (action === "pidDown" && idx !== undefined && idx < 3) {
    heaterTargets[idx] = Math.max(heaterTargets[idx] - 5, 24);
  }
  if (action === "pidMode" && idx !== undefined) {
    // MODE button: no function yet
  }
  if (action === "pidShift" && idx !== undefined) {
    // Shift button: no function yet
  }
});

renderer.domElement.addEventListener("mousemove", (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickable, true);
  if (hits.length) {
    document.body.style.cursor = "pointer";
  } else {
    document.body.style.cursor = "default";
  }
});

window.addEventListener("resize", () => {
  const width = viewer.clientWidth;
  const height = viewer.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  labelRenderer.setSize(width, height);
});

setPower(false);
setLabels(true);

// Zoom to component on double-click
const zoomable = [];
scene.traverse(c => { if (c.isMesh) zoomable.push(c); });
let zoomAnim = null;

// Fullscreen mode for mobile zoom
const fullscreenExitBtn = document.getElementById("fullscreenExit");
let isFullscreen3D = false;

function enterFullscreen3D() {
  if (isFullscreen3D) return;
  isFullscreen3D = true;
  document.body.classList.add("fullscreen-3d");
}

function exitFullscreen3D() {
  if (!isFullscreen3D) return;
  isFullscreen3D = false;
  document.body.classList.remove("fullscreen-3d");
}

fullscreenExitBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  exitFullscreen3D();
});

// Exit fullscreen on double-tap background
renderer.domElement.addEventListener("dblclick", (e) => {
  if (isFullscreen3D) {
    const r = renderer.domElement.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * 2 - 1;
    const py = -((e.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(new THREE.Vector2(px, py), camera);
    const hits = raycaster.intersectObjects(zoomable, false);
    if (!hits.length) {
      exitFullscreen3D();
      return;
    }
  }
  const r = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(zoomable, false);
  if (!hits.length) return;
  const pt = hits[0].point.clone();
  const dir = new THREE.Vector3().subVectors(camera.position, pt).normalize();
  const newPos = pt.clone().add(dir.multiplyScalar(2.0));
  zoomAnim = { sp: camera.position.clone(), ep: newPos, st: controls.target.clone(), et: pt, p: 0 };
  enterFullscreen3D();
});

// Pinch-to-zoom fullscreen on mobile
let pinchStartDist = 0;
let pinchTriggered = false;

function getTouchDist(t1, t2) {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.sqrt(dx * dx + dy * dy);
}

renderer.domElement.addEventListener("touchstart", (e) => {
  if (e.touches.length === 2) {
    pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
    pinchTriggered = false;
  }
}, { passive: true });

renderer.domElement.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2 && !pinchTriggered) {
    const dist = getTouchDist(e.touches[0], e.touches[1]);
    const ratio = dist / pinchStartDist;
    if (ratio > 1.4) {
      pinchTriggered = true;
      enterFullscreen3D();
    } else if (ratio < 0.6 && isFullscreen3D) {
      pinchTriggered = true;
      exitFullscreen3D();
    }
  }
}, { passive: true });

renderer.domElement.addEventListener("touchend", () => {
  pinchTriggered = false;
}, { passive: true });

function animate() {
  const delta = clock.getDelta();
  const elapsed = clock.elapsedTime;
  const targetDoorAngle = isControlDoorOpen ? Math.PI * 0.62 : 0;
  machineState.doorPivot.rotation.y += (targetDoorAngle - machineState.doorPivot.rotation.y) * 0.1;
  cabLight.intensity += ((isControlDoorOpen ? 1.0 : 0) - cabLight.intensity) * 0.08;

  if (zoomAnim) {
    zoomAnim.p += delta * 2;
    if (zoomAnim.p >= 1) {
      zoomAnim.p = 1;
      camera.position.copy(zoomAnim.ep);
      controls.target.copy(zoomAnim.et);
      zoomAnim = null;
    } else {
      const t = zoomAnim.p * zoomAnim.p * (3 - 2 * zoomAnim.p);
      camera.position.lerpVectors(zoomAnim.sp, zoomAnim.ep, t);
      controls.target.lerpVectors(zoomAnim.st, zoomAnim.et, t);
    }
  }

  if (animatedParts.doorSwitch) {
    const targetLever = isControlDoorOpen ? 0.6 : 0;
    animatedParts.doorSwitch.rotation.z += (targetLever - animatedParts.doorSwitch.rotation.z) * 0.12;
  }

  if (animatedParts.vfdCover) {
    const targetCover = isVfdCoverOpen ? -1.35 : 0;
    animatedParts.vfdCover.rotation.x += (targetCover - animatedParts.vfdCover.rotation.x) * 0.12;
  }

  if (isPoweredOn && isRunning) {
    for (let i = 0; i < 3; i++) {
      heaterTemps[i] += delta * 25;
      if (heaterTemps[i] >= heaterTargets[i]) heaterTemps[i] = heaterTargets[i];
    }
  } else {
    for (let i = 0; i < 3; i++) {
      heaterTemps[i] -= delta * 8;
      if (heaterTemps[i] <= 24) heaterTemps[i] = 24;
    }
  }

  h1Temp.textContent = Math.floor(heaterTargets[0]) + "°C";
  h2Temp.textContent = Math.floor(heaterTargets[1]) + "°C";
  h3Temp.textContent = Math.floor(heaterTargets[2]) + "°C";

  if (animatedParts.emergencyBtn) {
    const targetZ = isEmergency ? 0.04 : 0.09;
    animatedParts.emergencyBtn.position.z += (targetZ - animatedParts.emergencyBtn.position.z) * 0.08;
  }

  if (animatedParts.selKnob) {
    const targetAngle = isPoweredOn ? 0.8 : -0.8;
    animatedParts.selKnob.rotation.z += (targetAngle - animatedParts.selKnob.rotation.z) * 0.08;
  }

  if (animatedParts.speedKnob) {
    const targetAngle = (screwSpeed / 5) * 2.5 - 1.25;
    animatedParts.speedKnob.rotation.z += (targetAngle - animatedParts.speedKnob.rotation.z) * 0.12;
  }

  if (animatedParts.contactors) {
    animatedParts.contactors.forEach(c => {
      var travel = c.userData.travel || 0.0035;
      var targetOff = (isPoweredOn && isRunning) ? travel : 0;
      var tgt = c.userData.baseZ + targetOff;
      c.position.z += (tgt - c.position.z) * 0.2;
    });
  }

  if (animatedParts.displayTexts) {
    animatedParts.displayTexts.forEach((dt) => {
      const t = dt.index < 3 ? heaterTemps[dt.index] : 24;
      dt.draw(t, !isPoweredOn, isRunning && isPoweredOn, isEmergency);
      dt.texture.needsUpdate = true;
    });
  }

  isMelting = (heaterTemps[0] >= 170 && heaterTemps[1] >= 185 && heaterTemps[2] >= 200);

  if (!isPoweredOn) {
    if (animatedParts.waterSurf) {
      const { mesh } = animatedParts.waterSurf;
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.array[i*3+2] = 0;
      pos.needsUpdate = true;
    }
    if (animatedParts.waterRipples) {
      const { points } = animatedParts.waterRipples;
      const p = points.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.array[i*3+1] = 0;
      p.needsUpdate = true;
      points.material.opacity = 0;
    }
  } else if (isRunning && isMelting) {
    const rpm = screwSpeed * 10;
    augerSpeed.textContent = `${rpm} RPM`;
    coolingState.textContent = "ACTIVE";
    const speedFactor = screwSpeed / 5;
    setMotorVolume(0.02 + speedFactor * 0.12);
    setFanVolume(0.06 + speedFactor * 0.10);
    animatedParts.auger.forEach((part) => { part.rotation.x -= delta * 3.2 * speedFactor; });
    animatedParts.fans.forEach((fan) => { fan.rotation.z += delta * 14; });
    animatedParts.spool.forEach((spool) => { spool.rotation.y -= delta * 1.8 * speedFactor; });
    animatedParts.motor.forEach((part) => { part.rotation.y += delta * 1.7 * speedFactor; });
    if (animatedParts.filament) animatedParts.filament.offset.x -= delta * 6 * speedFactor;
    if (animatedParts.waterSurf) {
      const { mesh, orig } = animatedParts.waterSurf;
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const ox = orig[i*3], oy = orig[i*3+1];
        pos.array[i*3+2] = (
          Math.sin(ox * 28 + elapsed * 3.5) * 0.003 +
          Math.sin(oy * 20 + elapsed * 2.7) * 0.0025 +
          Math.sin((ox + oy) * 14 + elapsed * 4.2) * 0.0015
        );
      }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
    if (animatedParts.waterRipples) {
      const { points, state } = animatedParts.waterRipples;
      const p = points.geometry.attributes.position;
      for (let i = 0; i < state.length; i++) {
        const s = state[i];
        p.array[i*3+1] = Math.sin(elapsed * s.speed + s.phase) * 0.008;
      }
      p.needsUpdate = true;
      points.material.opacity = 0.5 + Math.sin(elapsed * 1.5) * 0.15;
    }
  } else {
    if (isRunning) {
      augerSpeed.textContent = "REVVING...";
      coolingState.textContent = "HEATING";
    } else {
      augerSpeed.textContent = "STANDBY";
      coolingState.textContent = isMelting ? "READY" : "WAITING";
    }
    if (animatedParts.waterSurf) {
      const { mesh, orig } = animatedParts.waterSurf;
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const ox = orig[i*3], oy = orig[i*3+1];
        pos.array[i*3+2] = (
          Math.sin(ox * 28 + elapsed * 1.2) * 0.0008 +
          Math.sin(oy * 20 + elapsed * 0.9) * 0.0006
        );
      }
      pos.needsUpdate = true;
    }
    if (animatedParts.waterRipples) {
      const { points, state } = animatedParts.waterRipples;
      const p = points.geometry.attributes.position;
      for (let i = 0; i < state.length; i++) {
        const s = state[i];
        p.array[i*3+1] = Math.sin(elapsed * s.speed * 0.4 + s.phase) * 0.003;
      }
      p.needsUpdate = true;
      points.material.opacity = 0.2 + Math.sin(elapsed * 0.8) * 0.1;
    }
  }

  animatedParts.heaters.forEach((heater, index) => {
    const temp = heaterTemps[index];
    const target = heaterTargets[index];
    const t = target > 24 ? Math.max(0, Math.min(1, (temp - 50) / (target - 50))) : 0;
    const r = Math.min(1, t * 1.8);
    const g = Math.max(0, 1 - t * 2.5) * 0.25;
    heater.material.emissive = new THREE.Color(r, g, 0);
    const pulse = t > 0.05 ? (1 + Math.sin(elapsed * 3 + index) * 0.15) : 1;
    heater.material.emissiveIntensity = (0.2 + t * 0.6) * pulse;
  });

  const maxTemp = Math.max(...heaterTemps);
  const maxTarget = Math.max(...heaterTargets);
  const bt = maxTarget > 24 ? Math.max(0, Math.min(1, (maxTemp - 50) / (maxTarget - 50))) : 0;
  animatedParts.barrels.forEach((mat) => {
    mat.emissive = new THREE.Color(bt * 1.5, 0, 0);
    const bpulse = bt > 0.05 ? (1 + Math.sin(elapsed * 2.5) * 0.12) : 1;
    mat.emissiveIntensity = bt * 1.8 * bpulse;
  });

  if (isEmergency) {
    const flash = (elapsed % 0.5 < 0.25) ? 1.5 : 0;
    animatedParts.lights.forEach((light) => {
      if (light.material.color.getHex() === 0xff2d2a) {
        light.material.emissive.set(0xff0000);
        light.material.emissiveIntensity = flash;
      }
    });
  }

  if (animatedParts.smoke) {
    const avgTemp = (heaterTemps[0] + heaterTemps[1] + heaterTemps[2]) / 3;
    const hot = Math.max(0, (avgTemp - 80) / 120);
    const { system, state, positions, origin } = animatedParts.smoke;
    system.material.opacity = hot * 0.35;
    system.material.size = 0.04 + hot * 0.04;
    if (hot > 0.01) {
      for (let i = 0; i < state.length; i++) {
        const s = state[i];
        positions[i*3] += s.vx * delta;
        positions[i*3+1] += s.vy * delta;
        positions[i*3+2] += s.vz * delta;
        s.vx += (Math.random() - 0.5) * delta * 0.1;
        s.vz += (Math.random() - 0.5) * delta * 0.1;
        if (positions[i*3+1] > origin.y + s.maxH) {
          positions[i*3] = origin.x + (Math.random() - 0.5) * 0.06;
          positions[i*3+1] = origin.y;
          positions[i*3+2] = origin.z + (Math.random() - 0.5) * 0.06;
          s.vx = (Math.random() - 0.5) * 0.05;
          s.vy = 0.08 + Math.random() * 0.15;
          s.vz = (Math.random() - 0.5) * 0.05;
          s.maxH = 0.4 + Math.random() * 0.6;
        }
      }
      system.geometry.attributes.position.needsUpdate = true;
    }
  }

  controls.update();
  applySpatialAudio();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();
