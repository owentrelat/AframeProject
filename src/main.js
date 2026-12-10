import "aframe";
import "./style.css";

const LOT_WIDTH = 12;
const LOT_DEPTH = 12;
const ROW_CENTERS = [-8.5, 8.5];
const COLUMN_CENTERS = [-12, 0, 12];
const ROAD_LENGTH = 60;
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

const terrain = document.querySelector("#terrain");
const roadway = document.querySelector("#roadway");
const paths = document.querySelector("#paths");
const houses = document.querySelector("#houses");
const lights = document.querySelector("#lights");
const barriers = document.querySelector("#barriers");
const ambientAudio = document.querySelector("#dark-song");
const audioToggle = document.querySelector("#audio-toggle");
let audioActivationRequested = false;

async function activateAudio() {
  if (audioActivationRequested) {
    return;
  }

  audioActivationRequested = true;
  audioToggle.disabled = true;

  try {
    ambientAudio.load();
    await ambientAudio.play();
    audioToggle.textContent = "Son activé";
  } catch (error) {
    console.error("Impossible de lire Dark_song :", error);
    audioActivationRequested = false;
    audioToggle.disabled = false;
    audioToggle.textContent =
      error.name === "NotAllowedError"
        ? "Autorisez le son dans Brave"
        : "Réessayer";
  }
}

audioToggle.addEventListener("pointerdown", activateAudio);
audioToggle.addEventListener("click", activateAudio);

const backgroundGround = document.createElement("a-plane");
backgroundGround.setAttribute("position", "0 -0.02 0");
backgroundGround.setAttribute("rotation", "-90 0 0");
backgroundGround.setAttribute("width", 200);
backgroundGround.setAttribute("height", 200);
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
      color: "#b9b8b0",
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
        color: "#a79d8d",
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
      color: "#88745b",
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
  for (const x of [-20, -10, 0, 10, 20]) {
    addModel(lights, {
      model: "#lightModel",
      position: `${x} 0 ${side * (ROAD_WIDTH / 2 + 0.11)}`,
      rotation: side < 0 ? "0 180 0" : "0 0 0",
      scale: "1 1 1",
    });
  }
}
