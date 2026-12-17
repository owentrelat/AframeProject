import "aframe";
import "./style.css";

AFRAME.registerComponent("gaze-light", {
  schema: {
    target: { type: "selector" },
    radius: { type: "number", default: 0.1 },
    distance: { type: "number", default: 1000 },
  },

  init() {
    this.camera = this.el.sceneEl.camera;
    this.targetPosition = new THREE.Vector3();
    this.raycaster = new THREE.Raycaster();
    this.screenCenter = new THREE.Vector2(0, 0);
    this.intensity = 0;
  },

  tick(time, deltaTime) {
    if (!this.camera || !this.data.target) {
      return;
    }

    this.data.target.object3D.getWorldPosition(this.targetPosition);
    this.raycaster.setFromCamera(this.screenCenter, this.camera);
    const distance = this.camera.position.distanceTo(this.targetPosition);
    const gazeDistance = this.raycaster.ray.distanceSqToPoint(
      this.targetPosition
    );
    const isInGaze =
      gazeDistance <= this.data.radius ** 2 && distance <= this.data.distance;
    const targetIntensity = isInGaze ? 1 : 0;
    const smoothing = 1 - Math.exp(-deltaTime / 120);

    this.intensity = THREE.MathUtils.lerp(
      this.intensity,
      targetIntensity,
      smoothing
    );

    this.data.target.setAttribute(
      "material",
      "emissiveIntensity",
      this.intensity * 1.5
    );
    this.data.target.setAttribute("light", "intensity", this.intensity * 1.2);
  },
});

AFRAME.registerComponent("proximity-color", {
  schema: {
    distance: { type: "number", default: 3 },
    baseColor: { type: "color", default: "#344C50FF" },
    nearColor: { type: "color", default: "#FF5A1F" },
    fireTarget: { type: "selector" },
    fireDelay: { type: "number", default: 3000 },
    fireDuration: { type: "number", default: 5000 },
  },

  init() {
    this.cameraPosition = new THREE.Vector3();
    this.targetPosition = new THREE.Vector3();
    this.baseColor = new THREE.Color(this.data.baseColor);
    this.nearColor = new THREE.Color(this.data.nearColor);
    this.currentColor = this.baseColor.clone();
    this.redDuration = 0;
    this.fireStarted = false;
    this.fireGrowthElapsed = 0;
    this.backgroundBaseColor = new THREE.Color("#C4FFA8");
    this.backgroundFireColor = new THREE.Color("#2B0808");
    this.fogBaseColor = new THREE.Color("#C4FFA8");
    this.fogFireColor = new THREE.Color("#8B1A1A");
  },

  tick(time, deltaTime) {
    this.camera = this.el.sceneEl.camera;
    if (!this.camera || !this.el.getObject3D("mesh")) {
      return;
    }

    this.camera.getWorldPosition(this.cameraPosition);
    this.el.object3D.getWorldPosition(this.targetPosition);
    const distance = this.cameraPosition.distanceTo(this.targetPosition);
    const targetProgress = THREE.MathUtils.clamp(
      1 - distance / this.data.distance,
      0,
      1
    );
    const smoothing = 1 - Math.exp(-deltaTime / 180);

    this.currentColor.lerp(
      targetProgress === 0 ? this.baseColor : this.nearColor,
      smoothing
    );

    const material = this.el.getObject3D("mesh").material;
    material.color.copy(this.currentColor);
    material.emissive.copy(this.currentColor);
    material.needsUpdate = true;
    this.el.setAttribute(
      "light",
      "color",
      `#${this.currentColor.getHexString()}`
    );

    const isRed =
      Math.abs(this.currentColor.r - this.nearColor.r) < 0.05 &&
      Math.abs(this.currentColor.g - this.nearColor.g) < 0.05 &&
      Math.abs(this.currentColor.b - this.nearColor.b) < 0.05;
    if (isRed && !this.fireStarted) {
      this.redDuration += deltaTime;
      if (this.redDuration >= this.data.fireDelay) {
        this.data.fireTarget.setAttribute("visible", true);
        this.fireStarted = true;
        houseFireStarted = true;
        startFireAudio().catch((error) => {
          console.error("Impossible de lire le son du feu :", error);
        });
        startFireMusicTransition().catch((error) => {
          console.error("Impossible de lire la musique du feu :", error);
        });
      }
    } else if (!isRed) {
      this.redDuration = 0;
    }

    if (this.fireStarted) {
      this.fireGrowthElapsed = Math.min(
        this.fireGrowthElapsed + deltaTime,
        this.data.fireDuration
      );
      const growthProgress = this.fireGrowthElapsed / this.data.fireDuration;

      for (const flame of this.data.fireTarget.children) {
        const targetScale = Number(flame.dataset.targetScale);
        flame.object3D.scale.setScalar(
          THREE.MathUtils.lerp(0.01, targetScale, growthProgress)
        );
      }

      const fogColor = this.fogBaseColor
        .clone()
        .lerp(this.fogFireColor, growthProgress);
      const backgroundColor = this.backgroundBaseColor
        .clone()
        .lerp(this.backgroundFireColor, growthProgress);
      this.el.sceneEl.setAttribute(
        "background",
        "color",
        `#${backgroundColor.getHexString()}`
      );
      this.el.sceneEl.setAttribute(
        "fog",
        "color",
        `#${fogColor.getHexString()}`
      );
      this.el.sceneEl.setAttribute(
        "fog",
        "density",
        THREE.MathUtils.lerp(0.1, 0.35, growthProgress)
      );
    }
  },
});

const LOT_WIDTH = 12;
const LOT_DEPTH = 12;
const ROW_CENTERS = [-8.5, 8.5];
const COLUMN_CENTERS = [-12, 0, 12];
const ROAD_LENGTH = 40;
const ROAD_WIDTH = 5;
const PATH_WIDTHS = [1.5, 1, 1.5];
const HOUSE_BOUNDS = {
  minX: -0.901719,
  maxX: 0.527293,
  minY: -0.646312,
  minZ: -0.560155,
  maxZ: 0.549071,
};
const ROAD_MODEL_BOUNDS = {
  minX: -5.5,
  maxX: 5.5,
  minZ: -120,
  maxZ: 120,
};
const ROAD_MODEL_SCALE = {
  x: ROAD_WIDTH / (ROAD_MODEL_BOUNDS.maxX - ROAD_MODEL_BOUNDS.minX),
  z: ROAD_LENGTH / (ROAD_MODEL_BOUNDS.maxZ - ROAD_MODEL_BOUNDS.minZ),
};
const HOUSE_SCALE = {
  x: 10.5 / (HOUSE_BOUNDS.maxX - HOUSE_BOUNDS.minX),
  y: 4.5,
  z: 6 / (HOUSE_BOUNDS.maxZ - HOUSE_BOUNDS.minZ),
};

function addBox(parent, { position, width, height, depth, color }) {
  const box = document.createElement("a-box");
  box.setAttribute("position", position);
  box.setAttribute("width", width);
  box.setAttribute("height", height);
  box.setAttribute("depth", depth);
  box.setAttribute("color", color);
  parent.appendChild(box);
}

function addModel(parent, { model, position, rotation = "0 0 0", scale }) {
  const entity = document.createElement("a-entity");
  entity.setAttribute("gltf-model", model);
  entity.setAttribute("position", position);
  entity.setAttribute("rotation", rotation);
  entity.setAttribute("scale", scale);
  parent.appendChild(entity);
  return entity;
}

function addFlame(parent, { position, scale }) {
  const flame = document.createElement("a-entity");
  flame.setAttribute("gltf-model", "#flamesModel");
  flame.setAttribute("animation-mixer", "");
  flame.setAttribute("position", position);
  flame.setAttribute("scale", "0.01 0.01 0.01");
  flame.dataset.targetScale = scale;
  parent.appendChild(flame);
}

const terrain = document.querySelector("#terrain");
const roadway = document.querySelector("#roadway");
const paths = document.querySelector("#paths");
const houses = document.querySelector("#houses");
const lights = document.querySelector("#lights");
const barriers = document.querySelector("#barriers");
const audioToggle = document.querySelector("#audio-toggle");
const electricLight = document.querySelector("#light");
let audioActivationRequested = false;
let electricSoundInterval = null;
let electricAudioContext = null;
let electricPanner = null;
let ambientBufferSource = null;
let ambientGain = null;
let fireBufferSource = null;
let firePanner = null;
let fireMusicBufferSource = null;
let fireMusicGain = null;
let houseFireStarted = false;
let fireAudioLoading = false;
let fireMusicLoading = false;

async function startAmbientAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) {
    throw new Error("Web Audio n'est pas pris en charge");
  }

  if (!electricAudioContext) {
    electricAudioContext = new AudioContext();
  }
  await electricAudioContext.resume();

  if (ambientBufferSource) {
    return;
  }

  const response = await fetch(
    `${import.meta.env.BASE_URL}sounds/Dark_song.ogg`
  );
  if (!response.ok) {
    throw new Error(`Lecture impossible: HTTP ${response.status}`);
  }

  const encodedAudio = await response.arrayBuffer();
  const audioBuffer = await electricAudioContext.decodeAudioData(
    encodedAudio.slice(0)
  );
  ambientGain = electricAudioContext.createGain();
  ambientGain.gain.value = 0.35;

  ambientBufferSource = electricAudioContext.createBufferSource();
  ambientBufferSource.buffer = audioBuffer;
  ambientBufferSource.loop = true;
  ambientBufferSource.connect(ambientGain);
  ambientGain.connect(electricAudioContext.destination);
  ambientBufferSource.start();
}

async function startFireAudio() {
  if (!houseFireStarted || fireBufferSource || fireAudioLoading) {
    return;
  }
  fireAudioLoading = true;

  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) {
    fireAudioLoading = false;
    return;
  }

  if (!electricAudioContext) {
    electricAudioContext = new AudioContext();
  }
  await electricAudioContext.resume();

  const response = await fetch(`${import.meta.env.BASE_URL}sounds/fire.ogg`);
  if (!response.ok) {
    fireAudioLoading = false;
    throw new Error(`Lecture du feu impossible: HTTP ${response.status}`);
  }

  const encodedAudio = await response.arrayBuffer();
  const audioBuffer = await electricAudioContext.decodeAudioData(
    encodedAudio.slice(0)
  );
  const gain = electricAudioContext.createGain();
  gain.gain.value = 0.22;

  firePanner = electricAudioContext.createPanner();
  firePanner.panningModel = "HRTF";
  firePanner.distanceModel = "inverse";
  firePanner.refDistance = 2;
  firePanner.maxDistance = 18;
  firePanner.rolloffFactor = 1;
  gain.connect(firePanner);
  firePanner.connect(electricAudioContext.destination);

  fireBufferSource = electricAudioContext.createBufferSource();
  fireBufferSource.buffer = audioBuffer;
  fireBufferSource.loop = true;
  fireBufferSource.connect(gain);
  fireBufferSource.start();
  updateSpatialFirePosition();
  fireAudioLoading = false;
}

async function startFireMusicTransition() {
  if (!houseFireStarted || fireMusicBufferSource || fireMusicLoading) {
    return;
  }
  fireMusicLoading = true;

  if (!electricAudioContext) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) {
      fireMusicLoading = false;
      return;
    }
    electricAudioContext = new AudioContext();
  }
  await electricAudioContext.resume();

  const response = await fetch(
    `${import.meta.env.BASE_URL}sounds/firemusic.ogg`
  );
  if (!response.ok) {
    fireMusicLoading = false;
    throw new Error(`Lecture de la transition impossible: HTTP ${response.status}`);
  }

  const encodedAudio = await response.arrayBuffer();
  const audioBuffer = await electricAudioContext.decodeAudioData(
    encodedAudio.slice(0)
  );

  fireMusicGain = electricAudioContext.createGain();
  fireMusicGain.gain.setValueAtTime(0, electricAudioContext.currentTime);
  fireMusicGain.gain.linearRampToValueAtTime(
    0.28,
    electricAudioContext.currentTime + 4
  );

  fireMusicBufferSource = electricAudioContext.createBufferSource();
  fireMusicBufferSource.buffer = audioBuffer;
  fireMusicBufferSource.loop = false;
  fireMusicBufferSource.connect(fireMusicGain);
  fireMusicGain.connect(electricAudioContext.destination);
  fireMusicBufferSource.start();

  if (ambientGain) {
    ambientGain.gain.cancelScheduledValues(electricAudioContext.currentTime);
    ambientGain.gain.setValueAtTime(
      ambientGain.gain.value,
      electricAudioContext.currentTime
    );
    ambientGain.gain.linearRampToValueAtTime(
      0.08,
      electricAudioContext.currentTime + 4
    );
  }

  fireMusicLoading = false;
}

function updateSpatialAudioListener() {
  if (!electricAudioContext || !electricPanner) {
    return;
  }

  const camera = document.querySelector("a-camera");
  if (!camera) {
    return;
  }

  const position = new THREE.Vector3();
  const forward = new THREE.Vector3();
  camera.object3D.getWorldPosition(position);
  camera.object3D.getWorldDirection(forward);

  if (electricAudioContext.listener.positionX) {
    electricAudioContext.listener.positionX.value = position.x;
    electricAudioContext.listener.positionY.value = position.y;
    electricAudioContext.listener.positionZ.value = position.z;
    electricAudioContext.listener.forwardX.value = forward.x;
    electricAudioContext.listener.forwardY.value = forward.y;
    electricAudioContext.listener.forwardZ.value = forward.z;
  } else {
    electricAudioContext.listener.setPosition(position.x, position.y, position.z);
    electricAudioContext.listener.setOrientation(
      forward.x,
      forward.y,
      forward.z,
      0,
      1,
      0
    );
  }

  const lightPosition = new THREE.Vector3();
  electricLight.object3D.getWorldPosition(lightPosition);
  if (electricPanner.positionX) {
    electricPanner.positionX.value = lightPosition.x;
    electricPanner.positionY.value = lightPosition.y;
    electricPanner.positionZ.value = lightPosition.z;
  } else {
    electricPanner.setPosition(
      lightPosition.x,
      lightPosition.y,
      lightPosition.z
    );
  }

  updateSpatialFirePosition();
}

function updateSpatialFirePosition() {
  if (!electricAudioContext || !firePanner) {
    return;
  }

  const camera = document.querySelector("a-camera");
  const fireTarget = document.querySelector("#house-fire");
  if (!camera || !fireTarget) {
    return;
  }

  const listenerPosition = new THREE.Vector3();
  const forward = new THREE.Vector3();
  camera.object3D.getWorldPosition(listenerPosition);
  camera.object3D.getWorldDirection(forward);

  if (electricAudioContext.listener.positionX) {
    electricAudioContext.listener.positionX.value = listenerPosition.x;
    electricAudioContext.listener.positionY.value = listenerPosition.y;
    electricAudioContext.listener.positionZ.value = listenerPosition.z;
    electricAudioContext.listener.forwardX.value = forward.x;
    electricAudioContext.listener.forwardY.value = forward.y;
    electricAudioContext.listener.forwardZ.value = forward.z;
  }

  const firePosition = new THREE.Vector3();
  fireTarget.object3D.getWorldPosition(firePosition);
  if (firePanner.positionX) {
    firePanner.positionX.value = firePosition.x;
    firePanner.positionY.value = firePosition.y;
    firePanner.positionZ.value = firePosition.z;
  } else {
    firePanner.setPosition(firePosition.x, firePosition.y, firePosition.z);
  }
}

function playElectricCrackle() {
  if (!electricAudioContext || !electricPanner) {
    return;
  }

  updateSpatialAudioListener();
  const duration = 0.45;
  const buffer = electricAudioContext.createBuffer(
    1,
    electricAudioContext.sampleRate * duration,
    electricAudioContext.sampleRate
  );
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) {
    const envelope = Math.pow(1 - i / samples.length, 2);
    samples[i] = (Math.random() * 2 - 1) * envelope;
  }

  const source = electricAudioContext.createBufferSource();
  const filter = electricAudioContext.createBiquadFilter();
  const gain = electricAudioContext.createGain();
  filter.type = "bandpass";
  filter.frequency.value = 1800;
  filter.Q.value = 0.7;
  gain.gain.value = 0.025;

  source.buffer = buffer;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(electricPanner);
  source.start();
}

async function startElectricSoundLoop() {
  if (electricSoundInterval) {
    return;
  }

  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) {
    return;
  }

  if (!electricAudioContext) {
    electricAudioContext = new AudioContext();
    electricPanner = electricAudioContext.createPanner();
    electricPanner.panningModel = "HRTF";
    electricPanner.distanceModel = "inverse";
    electricPanner.refDistance = 2;
    electricPanner.maxDistance = 15;
    electricPanner.rolloffFactor = 1;
    electricPanner.connect(electricAudioContext.destination);
  }

  await electricAudioContext.resume();
  updateSpatialAudioListener();
  playElectricCrackle();
  electricSoundInterval = window.setInterval(playElectricCrackle, 5000);
}

async function activateAudio() {
  if (audioActivationRequested) {
    return;
  }

  audioActivationRequested = true;
  audioToggle.disabled = true;

  try {
    await startAmbientAudio();
  } catch (error) {
    console.error("Impossible de lire la musique ambiante :", error);
    audioActivationRequested = false;
    audioToggle.disabled = false;
    audioToggle.textContent = "Réessayer";
    return;
  }

  await startElectricSoundLoop();
  await startFireAudio();
  await startFireMusicTransition();
  audioToggle.textContent = "Son activé";
  audioToggle.disabled = false;
  audioActivationRequested = false;
}

audioToggle.addEventListener("click", activateAudio);

const backgroundGround = document.createElement("a-plane");
backgroundGround.setAttribute("position", "0 -0.02 0");
backgroundGround.setAttribute("rotation", "-90 0 0");
backgroundGround.setAttribute("width", 60);
backgroundGround.setAttribute("height", 60);
backgroundGround.setAttribute("color", "#7c9f74");
terrain.appendChild(backgroundGround);

for (let row = 0; row < ROW_CENTERS.length; row += 1) {
  const rowCenter = ROW_CENTERS[row];
  for (let column = 0; column < COLUMN_CENTERS.length; column += 1) {
    const columnCenter = COLUMN_CENTERS[column];
    const lot = document.createElement("a-plane");
    lot.setAttribute("position", `${columnCenter} 0 ${rowCenter}`);
    lot.setAttribute("rotation", "-90 0 0");
    lot.setAttribute("width", LOT_WIDTH);
    lot.setAttribute("height", LOT_DEPTH);
    lot.setAttribute("color", (row + column) % 2 === 0 ? "#72966b" : "#7c9f74");
    terrain.appendChild(lot);

    addBox(paths, {
      position: `${columnCenter} 0.04 ${Math.sign(rowCenter) * 4.5}`,
      width: PATH_WIDTHS[column],
      height: 0.08,
      depth: 4,
      color: "#b9d7bb",
    });

    const wallGap = PATH_WIDTHS[column] + 0.8;
    const wallSegmentWidth = (LOT_WIDTH - wallGap) / 2;
    const wallZ = rowCenter + Math.sign(rowCenter) * (1 - 3 - 0.1);
    for (const direction of [-1, 1]) {
      addBox(barriers, {
        position: `${
          columnCenter + direction * (wallGap / 2 + wallSegmentWidth / 2)
        } 0.45 ${wallZ}`,
        width: wallSegmentWidth,
        height: 0.9,
        depth: 0.2,
        color: "#91a78d",
      });
    }

    const rotationDirection = rowCenter > 0 ? -1 : 1;
    const houseCenterX =
      columnCenter -
      rotationDirection *
        ((HOUSE_BOUNDS.minX + HOUSE_BOUNDS.maxX) / 2) *
        HOUSE_SCALE.x;
    const houseCenterY = -HOUSE_BOUNDS.minY * HOUSE_SCALE.y;
    const houseCenterZ =
      rowCenter +
      Math.sign(rowCenter) -
      rotationDirection *
        ((HOUSE_BOUNDS.minZ + HOUSE_BOUNDS.maxZ) / 2) *
        HOUSE_SCALE.z;
    addModel(houses, {
      model: "#houseModel",
      position: `${houseCenterX} ${houseCenterY} ${houseCenterZ}`,
      rotation: rowCenter > 0 ? "0 180 0" : "0 0 0",
      scale: `${HOUSE_SCALE.x} ${HOUSE_SCALE.y} ${HOUSE_SCALE.z}`,
    });
  }

  for (const boundary of [
    COLUMN_CENTERS[0] + LOT_WIDTH / 2,
    COLUMN_CENTERS[1] + LOT_WIDTH / 2,
  ]) {
    addBox(barriers, {
      position: `${boundary} 0.6 ${rowCenter}`,
      width: 0.12,
      height: 1.2,
      depth: LOT_DEPTH,
      color: "#61885b",
    });
  }
}

addModel(roadway, {
  model: "#roadModel",
  position: "0 0.2 0",
  rotation: "0 90 0",
  scale: `${ROAD_MODEL_SCALE.x} 0.5 ${ROAD_MODEL_SCALE.z}`,
});

for (const side of [-1, 1]) {
  for (const z of [-15, 0, 15]) {
    addModel(lights, {
      model: "#lightModel",
      position: `${side * (ROAD_WIDTH / 2 + 0.11)} 0 ${z}`,
      rotation: side < 0 ? "0 270 0" : "0 90 0",
      scale: "1 1 1",
    });
  }
}

const houseFire = document.querySelector("#house-fire");
const flamePositions = [
  ["-4.2 1.2 -7", "3.2 3.2 3.2"],
  ["-2.8 1.8 -7", "4 4 4"],
  ["-1.4 1.4 -7", "3.6 3.6 3.6"],
  ["0 2 -7", "4.5 4.5 4.5"],
  ["1.5 1.6 -7", "3.8 3.8 3.8"],
  ["3 1.2 -7", "3.4 3.4 3.4"],
  ["4.2 0.9 -7", "3 3 3"],
  ["-3.2 3.5 -7", "3.6 3.6 3.6"],
  ["-1.6 4.2 -7", "4.2 4.2 4.2"],
  ["0.2 4.8 -7", "4.8 4.8 4.8"],
  ["1.8 4 -7", "4 4 4"],
  ["3.4 3.2 -7", "3.4 3.4 3.4"],
  ["-4 2 -8.2", "5 5 5"],
  ["-2 3.2 -8.4", "6 6 6"],
  ["0 4 -8.6", "7 7 7"],
  ["2.2 3.2 -8.4", "6 6 6"],
  ["4.2 2 -8.2", "5 5 5"],
];

for (const [position, scale] of flamePositions) {
  addFlame(houseFire, {
    position,
    scale: Number.parseFloat(scale),
  });
}

AFRAME.registerComponent("camera-boundary", {
  schema: {
    minX: { type: "number", default: -5 },
    maxX: { type: "number", default: 5 },
    minZ: { type: "number", default: -12.5 },
    maxZ: { type: "number", default: 0 },
  },

  tick() {
    const position = this.el.object3D.position;
    position.x = THREE.MathUtils.clamp(
      position.x,
      this.data.minX,
      this.data.maxX
    );
    position.z = THREE.MathUtils.clamp(
      position.z,
      this.data.minZ,
      this.data.maxZ
    );
  },
});

AFRAME.registerComponent("thumbstick-move", {
  schema: {
    rig: { type: "selector" },
    speed: { type: "number", default: 1.8 },
  },

  init() {
    this.axis = { x: 0, y: 0 };
    this.deadzone = 0.15;
    this.camera = null;
    this.forward = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.move = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);

    this.onThumbstickMoved = (event) => {
      this.axis.x = event.detail.x;
      this.axis.y = event.detail.y;
    };

    this.el.addEventListener("thumbstickmoved", this.onThumbstickMoved);
  },

  remove() {
    this.el.removeEventListener("thumbstickmoved", this.onThumbstickMoved);
  },

  tick(time, deltaTime) {
    const x = Math.abs(this.axis.x) > this.deadzone ? this.axis.x : 0;
    const y = Math.abs(this.axis.y) > this.deadzone ? this.axis.y : 0;
    if (!x && !y) {
      return;
    }

    if (!this.camera) {
      this.camera = this.el.sceneEl.camera;
    }
    if (!this.camera || !this.data.rig) {
      return;
    }

    this.camera.getWorldDirection(this.forward);
    this.forward.y = 0;
    this.forward.normalize();

    this.right.crossVectors(this.forward, this.up).normalize();
    this.move
      .copy(this.forward)
      .multiplyScalar(-y)
      .addScaledVector(this.right, x);

    if (this.move.lengthSq() > 1) {
      this.move.normalize();
    }

    const position = this.data.rig.object3D.position;
    position.addScaledVector(
      this.move,
      this.data.speed * (deltaTime / 1000)
    );
  },
});
