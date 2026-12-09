// Woudspoor — Kat & animaties (los bestand)
// Versie: v1.0
// Bevat: katmodel (OBJ + procedural fallback), rig, animaties en versies/presets.
// Geïmporteerd door index.html; de rest van de spelwereld staat daar.
export const CAT_VERSION = "1.0";

export const CAT_VERSIONS = {
  "1.0": {
    version: "1.0",
    label: "Low-poly kat (smooth skinned)",
    description: "Huidige versie: low-poly OBJ-kat als één smooth skinned mesh; staart met vloeiende bocht.",
    model: "obj-skinned",
    source: "./cat-model/lowpolycat/cat-separated.obj",
    animations: ["idle", "walk", "run", "attack", "hit", "turn", "tailSway", "blink"],
    defaults: { furColor: 0xb9774e, creamColor: 0xe9c99b, eyeColor: 0xc3d76b, scale: 1 }
  },
  "1.0-procedural": {
    version: "1.0",
    label: "Procedurele fallback-kat",
    description: "Procedureel opgebouwde kat; wordt gebruikt als fallback en als basis voor varianten.",
    model: "procedural",
    source: null,
    animations: ["idle", "walk", "run", "attack", "hit", "turn", "tailSway", "blink"],
    defaults: { furColor: 0xb9774e, creamColor: 0xe9c99b, eyeColor: 0xc3d76b, scale: 1 }
  },
  "1.0-rival": {
    version: "1.0",
    label: "Tijgerklauw (rivaal preset)",
    description: "Donkere rivaalvariant op basis van de procedurele kat.",
    model: "procedural",
    source: null,
    animations: ["idle", "walk", "run", "attack", "hit", "turn", "tailSway", "blink"],
    defaults: { furColor: 0x4e5053, creamColor: 0xb8a78d, eyeColor: 0xd5a842, scale: 1.12 }
  }
};
import * as THREE from "three";
import { OBJLoader } from "https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/loaders/OBJLoader.js";

let textureAnisotropy = 4;
export function setCatTextureAnisotropy(value) {
  textureAnisotropy = value;
}

function makeFurTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  context.fillStyle = "#ece5d7";
  context.fillRect(0, 0, canvas.width, canvas.height);

  let furSeed = 5831;
  const furRandom = () => {
    furSeed = (furSeed * 1664525 + 1013904223) >>> 0;
    return furSeed / 4294967296;
  };
  for (let i = 0; i < 3400; i++) {
    const x = furRandom() * canvas.width;
    const y = furRandom() * canvas.height;
    const length = 2 + furRandom() * 8;
    context.strokeStyle = i % 3 === 0 ? "rgba(91, 77, 60, 0.13)" : "rgba(255, 252, 240, 0.4)";
    context.lineWidth = 0.45 + furRandom() * 0.8;
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(
      x + (furRandom() - 0.5) * 2,
      y + length * 0.5,
      x + (furRandom() - 0.5) * 3,
      y + length
    );
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(textureAnisotropy, 4);
  return texture;
}


let furTexture = null;
function getFurTexture() {
  if (!furTexture) furTexture = makeFurTexture();
  return furTexture;
}

// Gemiddelde normalen per positie: de low-poly OBJ heeft geen eigen
// normalen, dus zonder deze stap blijft elk driehoekje hard shaded.
function smoothGeometry(geometry) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = source.attributes.position;
  if (!positions) return geometry;
  const normals = new Float32Array(positions.count * 3);
  const sums = new Map();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  const keyFor = (i) => `${Math.round(positions.getX(i) * 1000)},${Math.round(positions.getY(i) * 1000)},${Math.round(positions.getZ(i) * 1000)}`;
  for (let i = 0; i < positions.count; i += 3) {
    a.fromBufferAttribute(positions, i);
    b.fromBufferAttribute(positions, i + 1);
    c.fromBufferAttribute(positions, i + 2);
    faceNormal.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
    for (let k = 0; k < 3; k++) {
      const key = keyFor(i + k);
      let sum = sums.get(key);
      if (!sum) {
        sum = [0, 0, 0];
        sums.set(key, sum);
      }
      sum[0] += faceNormal.x;
      sum[1] += faceNormal.y;
      sum[2] += faceNormal.z;
    }
  }
  for (let i = 0; i < positions.count; i++) {
    const sum = sums.get(keyFor(i)) || [0, 0, 1];
    const length = Math.hypot(sum[0], sum[1], sum[2]) || 1;
    normals[i * 3] = sum[0] / length;
    normals[i * 3 + 1] = sum[1] / length;
    normals[i * 3 + 2] = sum[2] / length;
  }
  source.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  source.computeBoundingBox();
  source.computeBoundingSphere();
  if (source !== geometry) geometry.dispose();
  return source;
}

function makeCat(furColor = 0xb9774e, creamColor = 0xe9c99b, eyeColor = 0xc3d76b) {
  const cat = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ map: getFurTexture(), color: furColor, roughness: 0.96 });
  const cream = new THREE.MeshStandardMaterial({ map: getFurTexture(), color: creamColor, roughness: 0.96 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x473b32, roughness: 0.9 });
  const stripes = new THREE.MeshStandardMaterial({
    color: new THREE.Color(furColor).multiplyScalar(0.54), roughness: 0.98
  });
  const innerEar = new THREE.MeshStandardMaterial({ color: 0xa9645d, roughness: 0.92 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x694741, roughness: 0.7 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x514039, roughness: 0.92 });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0xd7cbb0, roughness: 0.78 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: eyeColor, roughness: 0.42 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x171710, roughness: 0.2 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.85 });
  const sphere = (radius, widthSegments = 20, heightSegments = 14) =>
    new THREE.SphereGeometry(radius, widthSegments, heightSegments);
  const eyeDetails = [];
  const addCurve = (parent, points, radius, material, segments = 8) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const line = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 5, false), material);
    line.castShadow = true;
    parent.add(line);
    return line;
  };

  const bodyParts = [
    { center: [0, 0.87, -0.08], radii: [0.39, 0.48, 0.85] },
    { center: [0, 0.94, 0.34], radii: [0.38, 0.48, 0.38] },
    { center: [0, 0.86, -0.55], radii: [0.39, 0.46, 0.53] },
    { center: [0, 1.08, 0.65], radii: [0.17, 0.23, 0.3], blendRadius: 0.06 },
    { center: [0, 1.29, 0.91], radii: [0.42, 0.39, 0.43], blendRadius: 0.1 },
    { center: [-0.34, 0.55, 0.28], radii: [0.12, 0.15, 0.14], blendRadius: 0.12 },
    { center: [0.34, 0.55, 0.28], radii: [0.12, 0.15, 0.14], blendRadius: 0.12 },
    { center: [-0.32, 0.54, -0.57], radii: [0.15, 0.15, 0.17], blendRadius: 0.12 },
    { center: [0.32, 0.54, -0.57], radii: [0.15, 0.15, 0.17], blendRadius: 0.12 },
    { center: [-0.25, 1.16, 1.13], radii: [0.2, 0.16, 0.17] },
    { center: [0.25, 1.16, 1.13], radii: [0.2, 0.16, 0.17] },
    { center: [-0.1, 1.12, 1.26], radii: [0.16, 0.12, 0.16] },
    { center: [0.1, 1.12, 1.26], radii: [0.16, 0.12, 0.16] }
  ];
  const smoothUnion = (a, b, radius) => {
    const blend = Math.max(radius - Math.abs(a - b), 0) / radius;
    return Math.min(a, b) - blend * blend * radius * 0.25;
  };
  const distanceAt = (x, y, z) => {
    let distance = Infinity;
    for (const part of bodyParts) {
      const dx = (x - part.center[0]) / part.radii[0];
      const dy = (y - part.center[1]) / part.radii[1];
      const dz = (z - part.center[2]) / part.radii[2];
      const k0 = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const k1 = Math.sqrt(
        dx * dx / (part.radii[0] * part.radii[0])
        + dy * dy / (part.radii[1] * part.radii[1])
        + dz * dz / (part.radii[2] * part.radii[2])
      );
      const partDistance = k1 < 1e-6 ? -Math.min(...part.radii) : k0 * (k0 - 1) / k1;
      distance = smoothUnion(distance, partDistance, part.blendRadius || 0.2);
    }
    return distance;
  };

  const bounds = { minX: -0.8, maxX: 0.8, minY: 0.08, maxY: 1.82, minZ: -1.65, maxZ: 1.62 };
  const gridSpacing = 0.09;
  const gridSize = {
    x: Math.ceil((bounds.maxX - bounds.minX) / gridSpacing) + 1,
    y: Math.ceil((bounds.maxY - bounds.minY) / gridSpacing) + 1,
    z: Math.ceil((bounds.maxZ - bounds.minZ) / gridSpacing) + 1
  };
  const gridStep = {
    x: (bounds.maxX - bounds.minX) / (gridSize.x - 1),
    y: (bounds.maxY - bounds.minY) / (gridSize.y - 1),
    z: (bounds.maxZ - bounds.minZ) / (gridSize.z - 1)
  };
  const gridIndex = (x, y, z) => (z * gridSize.y + y) * gridSize.x + x;
  const field = new Float32Array(gridSize.x * gridSize.y * gridSize.z);
  for (let z = 0; z < gridSize.z; z++) {
    for (let y = 0; y < gridSize.y; y++) {
      for (let x = 0; x < gridSize.x; x++) {
        field[gridIndex(x, y, z)] = distanceAt(
          bounds.minX + x * gridStep.x,
          bounds.minY + y * gridStep.y,
          bounds.minZ + z * gridStep.z
        );
      }
    }
  }

  const bodyPositions = [];
  const bodyUvs = [];
  const bodyColors = [];
  const bodyIndices = [];
  const bodyVertexMap = new Map();
  const furColorLinear = new THREE.Color(furColor);
  const creamColorLinear = new THREE.Color(creamColor);
  const smoothMask = (distance, start, end) => {
    const t = THREE.MathUtils.clamp((distance - start) / (end - start), 0, 1);
    return 1 - t * t * (3 - 2 * t);
  };
  const addBodyVertex = (point) => {
    const key = `${Math.round(point.x * 10000)},${Math.round(point.y * 10000)},${Math.round(point.z * 10000)}`;
    if (bodyVertexMap.has(key)) return bodyVertexMap.get(key);
    const index = bodyPositions.length / 3;
    bodyVertexMap.set(key, index);
    bodyPositions.push(point.x, point.y, point.z);
    bodyUvs.push(
      ((point.z - bounds.minZ) / (bounds.maxZ - bounds.minZ)) * 3,
      ((Math.atan2(point.y - 0.9, point.x) / (Math.PI * 2)) + 0.5) * 2
    );
    const chestBlend = smoothMask(
      Math.sqrt((point.x / 0.25) ** 2 + ((point.y - 0.82) / 0.42) ** 2 + ((point.z - 0.7) / 0.42) ** 2),
      0.72,
      1.15
    );
    const muzzleBlend = smoothMask(
      Math.sqrt((point.x / 0.24) ** 2 + ((point.y - 1.12) / 0.2) ** 2 + ((point.z - 1.27) / 0.23) ** 2),
      0.72,
      1.1
    );
    const color = furColorLinear.clone().lerp(creamColorLinear, Math.max(chestBlend, muzzleBlend));
    bodyColors.push(color.r, color.g, color.b);
    return index;
  };
  const addTriangle = (a, b, c, insideCenter, outsideCenter) => {
    const ab = new THREE.Vector3().subVectors(b, a);
    const ac = new THREE.Vector3().subVectors(c, a);
    const normal = new THREE.Vector3().crossVectors(ab, ac);
    const outward = new THREE.Vector3().subVectors(outsideCenter, insideCenter);
    if (normal.dot(outward) < 0) [b, c] = [c, b];
    bodyIndices.push(addBodyVertex(a), addBodyVertex(b), addBodyVertex(c));
  };
  const interpolateEdge = (a, b) => {
    const amount = a.value / (a.value - b.value);
    return new THREE.Vector3(
      a.x + (b.x - a.x) * amount,
      a.y + (b.y - a.y) * amount,
      a.z + (b.z - a.z) * amount
    );
  };
  const tetrahedra = [
    [0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6],
    [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]
  ];
  const cubeCorners = [
    [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
    [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]
  ];
  for (let z = 0; z < gridSize.z - 1; z++) {
    for (let y = 0; y < gridSize.y - 1; y++) {
      for (let x = 0; x < gridSize.x - 1; x++) {
        const corners = cubeCorners.map(([dx, dy, dz]) => {
          const gx = x + dx;
          const gy = y + dy;
          const gz = z + dz;
          return {
            id: gridIndex(gx, gy, gz),
            x: bounds.minX + gx * gridStep.x,
            y: bounds.minY + gy * gridStep.y,
            z: bounds.minZ + gz * gridStep.z,
            value: field[gridIndex(gx, gy, gz)]
          };
        });
        for (const tetra of tetrahedra) {
          const inside = tetra.map(index => corners[index]).filter(point => point.value < 0);
          if (inside.length === 0 || inside.length === 4) continue;
          const outside = tetra.map(index => corners[index]).filter(point => point.value >= 0);
          const insideCenter = new THREE.Vector3();
          const outsideCenter = new THREE.Vector3();
          for (const point of inside) insideCenter.add(new THREE.Vector3(point.x, point.y, point.z));
          for (const point of outside) outsideCenter.add(new THREE.Vector3(point.x, point.y, point.z));
          insideCenter.multiplyScalar(1 / inside.length);
          outsideCenter.multiplyScalar(1 / outside.length);

          if (inside.length === 1) {
            addTriangle(
              interpolateEdge(inside[0], outside[0]),
              interpolateEdge(inside[0], outside[1]),
              interpolateEdge(inside[0], outside[2]),
              insideCenter,
              outsideCenter
            );
          } else if (inside.length === 3) {
            addTriangle(
              interpolateEdge(outside[0], inside[0]),
              interpolateEdge(outside[0], inside[1]),
              interpolateEdge(outside[0], inside[2]),
              insideCenter,
              outsideCenter
            );
          } else {
            const a = interpolateEdge(inside[0], outside[0]);
            const b = interpolateEdge(inside[0], outside[1]);
            const c = interpolateEdge(inside[1], outside[0]);
            const d = interpolateEdge(inside[1], outside[1]);
            addTriangle(a, b, d, insideCenter, outsideCenter);
            addTriangle(a, d, c, insideCenter, outsideCenter);
          }
        }
      }
    }
  }

  const bodyGeometry = new THREE.BufferGeometry();
  bodyGeometry.setAttribute("position", new THREE.Float32BufferAttribute(bodyPositions, 3));
  bodyGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(bodyUvs, 2));
  bodyGeometry.setAttribute("color", new THREE.Float32BufferAttribute(bodyColors, 3));
  bodyGeometry.setIndex(bodyIndices);
  bodyGeometry.computeVertexNormals();
  const bodyMaterial = new THREE.MeshStandardMaterial({
    map: getFurTexture(), color: 0xffffff, vertexColors: true, roughness: 0.96
  });
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  body.castShadow = true;
  body.receiveShadow = true;
  cat.add(body);

  const head = new THREE.Group();
  head.position.set(0, 1.29, 0.91);
  cat.add(head);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.48, 20, 12), fur);
    ear.position.set(side * 0.29, 0.34, -0.01);
    ear.rotation.z = side * -0.22;
    ear.castShadow = true;
    head.add(ear);

    const earInset = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.29, 20, 12), innerEar);
    earInset.position.set(side * 0.29, 0.34, 0.065);
    earInset.rotation.z = side * -0.22;
    head.add(earInset);

    const eyeSocket = new THREE.Mesh(sphere(0.097, 16, 12), dark);
    eyeSocket.scale.set(1.15, 0.78, 0.48);
    eyeSocket.position.set(side * 0.19, 0.035, 0.352);
    head.add(eyeSocket);

    const eye = new THREE.Mesh(sphere(0.069, 16, 12), eyeMat);
    eye.scale.set(1.12, 0.86, 0.56);
    eye.position.set(side * 0.19, 0.035, 0.397);
    head.add(eye);

    const pupil = new THREE.Mesh(sphere(0.044, 12, 10), pupilMat);
    pupil.scale.set(0.48, 1.15, 0.48);
    pupil.position.set(side * 0.19, 0.035, 0.432);
    head.add(pupil);

    const glint = new THREE.Mesh(sphere(0.015, 8, 6), glintMat);
    glint.position.set(side * 0.19 - 0.018, 0.058, 0.452);
    head.add(glint);
    eyeDetails.push(eyeSocket, eye, pupil, glint);
  }

  for (const side of [-1, 1]) {
    for (let dot = 0; dot < 3; dot++) {
      const spot = new THREE.Mesh(sphere(0.018, 8, 6), mouthMat);
      spot.position.set(side * (0.12 + (dot % 2) * 0.045), -0.14 - Math.floor(dot / 2) * 0.04, 0.478);
      head.add(spot);
    }

    for (let whisker = 0; whisker < 3; whisker++) {
      const startY = -0.15 - whisker * 0.035;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.19, startY, 0.39),
        new THREE.Vector3(side * 0.38, startY + 0.015, 0.43),
        new THREE.Vector3(side * (0.57 + whisker * 0.035), startY + (whisker - 1) * 0.075, 0.4)
      ]);
      const whiskerLine = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.008, 5, false), whiskerMat);
      head.add(whiskerLine);
    }
  }

  const nose = new THREE.Mesh(sphere(0.065, 12, 10), noseMat);
  nose.scale.set(1.2, 0.75, 0.68);
  nose.position.set(0, -0.11, 0.49);
  head.add(nose);
  addCurve(head, [[0, -0.16, 0.485], [0, -0.22, 0.46]], 0.009, mouthMat, 5);
  for (const side of [-1, 1]) {
    addCurve(head, [
      [0, -0.22, 0.46],
      [side * 0.07, -0.27, 0.435],
      [side * 0.14, -0.25, 0.418]
    ], 0.009, mouthMat, 6);
  }

  const faceFront = (x, y) => 0.408 * Math.sqrt(Math.max(0.08, 1 - (x / 0.447) ** 2 - (y / 0.396) ** 2)) + 0.012;
  for (let stripe = -1; stripe <= 1; stripe++) {
    const x = stripe * 0.075;
    addCurve(head, [
      [x * 0.78, 0.12, faceFront(x * 0.78, 0.12)],
      [x, 0.2, faceFront(x, 0.2)],
      [x * 1.12, 0.29, faceFront(x * 1.12, 0.29)]
    ], 0.012, stripes, 7);
  }

  const makeLimbGeometry = (profile, depthScale, bend = 0) => {
    const curve = new THREE.SplineCurve(profile);
    const ringCount = 40;
    const sideCount = 24;
    const positions = [];
    const indices = [];
    for (let ring = 0; ring <= ringCount; ring++) {
      const progress = ring / ringCount;
      const section = curve.getPoint(progress);
      const radius = Math.max(0, section.x);
      const centerZ = bend * Math.sin(Math.PI * progress);
      for (let side = 0; side < sideCount; side++) {
        const angle = side / sideCount * Math.PI * 2;
        positions.push(
          Math.cos(angle) * radius,
          section.y,
          Math.sin(angle) * radius * depthScale + centerZ
        );
      }
    }
    for (let ring = 0; ring < ringCount; ring++) {
      for (let side = 0; side < sideCount; side++) {
        const nextSide = (side + 1) % sideCount;
        const a = ring * sideCount + side;
        const b = ring * sideCount + nextSide;
        const c = (ring + 1) * sideCount + nextSide;
        const d = (ring + 1) * sideCount + side;
        indices.push(a, b, c, a, c, d);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  };
  const legs = [];
  for (const x of [-0.34, 0.34]) {
    for (const z of [-0.57, 0.28]) {
      const leg = new THREE.Group();
      leg.position.set(x, 0.64, z);
      const isHindLeg = z < 0;
      const isFrontLeg = !isHindLeg;
      const hip = new THREE.Group();
      leg.add(hip);
      const thighRadius = isHindLeg ? 0.12 : 0.105;
      const thighBend = isHindLeg ? 0.16 : 0.035;
      const thighGeometry = makeLimbGeometry([
        new THREE.Vector2(thighRadius * 0.7, 0.06),
        new THREE.Vector2(thighRadius * 0.86, 0.025),
        new THREE.Vector2(thighRadius * 0.98, -0.02),
        new THREE.Vector2(thighRadius, -0.08),
        new THREE.Vector2(thighRadius * (isHindLeg ? 1.08 : 0.98), -0.15),
        new THREE.Vector2(thighRadius * 0.95, -0.22),
        new THREE.Vector2(thighRadius * 0.82, -0.31),
        new THREE.Vector2(thighRadius * 0.68, -0.39)
      ], isHindLeg ? 0.9 : 0.86, thighBend);
      const upperLeg = new THREE.Mesh(thighGeometry, fur);
      upperLeg.castShadow = true;
      hip.add(upperLeg);
      const knee = new THREE.Group();
      knee.position.set(0, -0.31, thighBend * 0.54);
      hip.add(knee);
      const shinRadius = isHindLeg ? 0.095 : 0.082;
      const lowerLegGeometry = makeLimbGeometry([
        new THREE.Vector2(shinRadius * 0.7, 0.12),
        new THREE.Vector2(shinRadius * 0.84, 0.08),
        new THREE.Vector2(shinRadius * 0.96, 0.035),
        new THREE.Vector2(shinRadius, -0.015),
        new THREE.Vector2(shinRadius * 0.94, -0.08),
        new THREE.Vector2(shinRadius * 0.88, -0.14),
        new THREE.Vector2(shinRadius * (isHindLeg ? 0.82 : 0.86), -0.21),
        new THREE.Vector2(shinRadius * 0.74, -0.28),
        new THREE.Vector2(shinRadius * 0.62, -0.34),
        new THREE.Vector2(shinRadius * 0.52, -0.39)
      ], 0.84, isHindLeg ? -0.1 : 0.025);
      const lowerLeg = new THREE.Mesh(lowerLegGeometry, fur);
      lowerLeg.castShadow = true;
      knee.add(lowerLeg);

      const paw = new THREE.Group();
      paw.position.set(0, -0.29, isHindLeg ? 0.105 : 0.055);
      knee.add(paw);
      const pawShape = new THREE.Mesh(sphere(0.14, 20, 14), cream);
      pawShape.scale.set(isHindLeg ? 1.04 : 0.96, 0.58, isHindLeg ? 1.42 : 1.35);
      paw.add(pawShape);
      for (let toe = -1; toe <= 1; toe++) {
        const toeDetail = new THREE.Mesh(sphere(0.048, 14, 10), cream);
        toeDetail.scale.set(0.76, 0.68, 1);
        toeDetail.position.set(toe * 0.06, -0.01, 0.08);
        paw.add(toeDetail);

        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.055, 6), clawMat);
        claw.rotation.x = Math.PI / 2;
        claw.position.set(toe * 0.06, -0.01, 0.12);
        paw.add(claw);
      }
      cat.add(leg);
      legs.push({ hip, knee, paw, isFrontLeg, side: Math.sign(x) });
    }
  }

  const tail = new THREE.Group();
  tail.position.set(0, 1.06, -1.13);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.02, -0.36),
    new THREE.Vector3(0, 0.2, -0.68),
    new THREE.Vector3(0, 0.48, -0.91),
    new THREE.Vector3(0, 0.56, -1.13)
  ]);
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 26, 0.115, 10, false), fur);
  tailMesh.castShadow = true;
  tail.add(tailMesh);
  const tailTip = new THREE.Mesh(sphere(0.12, 12, 10), stripes);
  tailTip.position.set(0, 0.56, -1.12);
  tailTip.scale.set(0.88, 0.88, 1.2);
  tail.add(tailTip);
  cat.add(tail);
  // Zelfde vloeiende shaders als het OBJ-model, ook voor de fallbackkat en de rivaal.
  cat.traverse((child) => {
    if (child.isMesh && child.geometry.attributes.position) {
      child.geometry = smoothGeometry(child.geometry);
    }
  });
  cat.userData = {
    legs,
    tail,
    head,
    body,
    eyeDetails,
    blinkOffset: Math.random() * 4.5,
    attackStartedAt: -Infinity,
    hitStartedAt: -Infinity,
    attackSide: 1
  };
  return cat;
}

function animateCatPose(cat, elapsed, speed, gaitPhase, turning = 0, delta = 1 / 60) {
  const speedRatio = THREE.MathUtils.clamp(Math.abs(speed) / 8.6, 0, 1);
  const stride = speed < 0 ? -1 : 1;
  const attackAge = elapsed - cat.userData.attackStartedAt;
  const attack = attackAge >= 0 && attackAge < 0.42 ? Math.sin(Math.PI * attackAge / 0.42) : 0;
  const hitAge = elapsed - cat.userData.hitStartedAt;
  const hit = hitAge >= 0 && hitAge < 0.3 ? Math.sin(Math.PI * hitAge / 0.3) : 0;

  if (cat.userData.partsRig) {
    const rig = cat.userData.partsRig;
    const movementWeight = THREE.MathUtils.clamp(speedRatio / 0.52, 0, 1);
    const runBlend = THREE.MathUtils.smoothstep(speedRatio, 0.45, 0.95);
    const bodyPitch = Math.sin(gaitPhase * 2) * speedRatio * 0.024 + hit * 0.05 - attack * 0.025;

    rig.turnAmount = THREE.MathUtils.damp(rig.turnAmount || 0, turning, 8, delta);
    const turnAmount = rig.turnAmount;
    rig.root.position.y = rig.pivotY + Math.sin(elapsed * 2.2) * (1 - movementWeight) * 0.006 + hit * 0.02;
    rig.root.rotation.x = bodyPitch;
    rig.root.rotation.z = -turnAmount * (0.035 + speedRatio * 0.055);

    const walkOffsets = {
      front_left: 0,
      front_right: Math.PI,
      hind_left: Math.PI * 1.5,
      hind_right: Math.PI * 0.5
    };
    const runOffsets = {
      front_left: 0,
      front_right: 0.1,
      hind_left: Math.PI,
      hind_right: Math.PI + 0.1
    };
    for (const leg of rig.legs) {
      const legName = `${leg.front ? "front" : "hind"}_${leg.side > 0 ? "right" : "left"}`;
      const phaseOffset = THREE.MathUtils.lerp(walkOffsets[legName], runOffsets[legName], runBlend);
      const phase = gaitPhase + phaseOffset;
      const swing = Math.sin(phase) * stride;
      const recovery = Math.max(0, Math.sin(phase + 0.5));
      const swipe = leg.front && leg.side === cat.userData.attackSide ? attack : 0;
      leg.hip.rotation.z = swing * speedRatio * (0.2 + speedRatio * 0.26) + swipe * 0.85 - hit * 0.12;
      leg.knee.rotation.z = -(recovery * speedRatio * (0.1 + speedRatio * 0.5) + swipe * 0.3 + hit * 0.16);
      leg.paw.rotation.z = -(leg.hip.rotation.z * 0.4 + leg.knee.rotation.z * 0.55);
    }

    rig.head.rotation.z = -bodyPitch * 0.5
      + Math.sin(elapsed * 1.35) * (1 - movementWeight) * 0.02
      - attack * 0.1 + hit * 0.08;
    rig.head.rotation.y = -turnAmount * (0.1 + speedRatio * 0.08);
    rig.tail.rotation.y = Math.sin(elapsed * 1.1) * (0.12 + speedRatio * 0.08)
      + Math.sin(gaitPhase * 0.5) * speedRatio * 0.1;
    rig.tail.rotation.z = Math.sin(elapsed * 0.9) * 0.06 - turnAmount * 0.05;
    return;
  }

  cat.userData.legs.forEach((leg, index) => {
    const walkPhase = [0, Math.PI / 2, Math.PI, Math.PI * 1.5][index];
    const trotPhase = index === 0 || index === 3 ? 0 : Math.PI;
    const phaseOffset = THREE.MathUtils.lerp(walkPhase, trotPhase, speedRatio);
    const phase = gaitPhase + phaseOffset;
    const swing = Math.sin(phase) * stride;
    const recovery = Math.max(0, Math.sin(phase + 0.5));
    const swipe = leg.isFrontLeg && leg.side === cat.userData.attackSide ? attack : 0;
    leg.hip.rotation.x = swing * speedRatio * (0.19 + speedRatio * 0.24) + swipe * 0.85 - hit * 0.15;
    leg.hip.rotation.z = leg.side * speedRatio * 0.025;
    leg.knee.rotation.x = recovery * speedRatio * (0.1 + speedRatio * (leg.isFrontLeg ? 0.42 : 0.58))
      + swipe * 0.28 + hit * 0.18;
    leg.paw.rotation.x = -leg.hip.rotation.x * 0.42 - leg.knee.rotation.x * 0.62;
    leg.paw.rotation.z = leg.side * recovery * speedRatio * 0.035;
  });
  const bodyPitch = Math.sin(gaitPhase * 2) * speedRatio * 0.028 + hit * 0.08;
  cat.userData.body.rotation.x = bodyPitch;
  cat.userData.body.scale.y = 1 + Math.sin(elapsed * 2.1) * 0.008;
  cat.userData.head.rotation.x = -bodyPitch * 0.7 - attack * 0.11 + hit * 0.12
    + Math.sin(elapsed * 1.2) * (1 - speedRatio) * 0.018;
  cat.userData.head.rotation.z = -turning * speedRatio * 0.045;
  cat.userData.tail.rotation.z = Math.sin(elapsed * 2.1) * (0.1 + speedRatio * 0.08)
    - turning * speedRatio * 0.12;
  cat.userData.tail.rotation.x = Math.sin(elapsed * 1.4) * 0.06 + speedRatio * 0.1;

  const blinkPhase = (elapsed + cat.userData.blinkOffset) % 4.5;
  const blink = blinkPhase < 0.16 ? Math.sin(Math.PI * blinkPhase / 0.16) : 0;
  for (const detail of cat.userData.eyeDetails) {
    if (detail.userData.openScale === undefined) detail.userData.openScale = detail.scale.y;
    detail.scale.y = detail.userData.openScale * (1 - blink * 0.92);
  }
}

function buildPartsCatModel(source) {
  const parts = new Map();
  source.traverse((object) => {
    if (object.isMesh) parts.set(object.name, object);
  });
  const partBox = (name) => {
    const mesh = parts.get(name);
    if (!mesh) return null;
    mesh.geometry.computeBoundingBox();
    return mesh.geometry.boundingBox;
  };

  const sourceBounds = new THREE.Box3().setFromObject(source);
  const sourceSize = sourceBounds.getSize(new THREE.Vector3());
  const torsoBox = partBox("torso");
  if (!Number.isFinite(sourceSize.y) || sourceSize.y <= 0 || !torsoBox) {
    throw new Error("The low-poly cat model has no measurable body.");
  }

  const furColor = new THREE.Color(0xb9774e);
  const creamColor = new THREE.Color(0xe9c99b);
  const eyeColor = new THREE.Color(0xd6c46b);
  const headParts = new Set([
    "head", "left_eye", "right_eye", "left_eyelid_detail", "right_eyelid_detail",
    "left_whisker_pad_detail", "right_whisker_pad_detail", "muzzle_detail"
  ]);
  const bodyParts = new Set([
    "torso", "neck", "left_haunch", "right_haunch", "left_shoulder", "right_shoulder"
  ]);
  const creamParts = new Set([
    "front_left_paw", "front_right_paw", "hind_left_paw", "hind_right_paw",
    "muzzle_detail", "left_whisker_pad_detail", "right_whisker_pad_detail",
    "left_eyelid_detail", "right_eyelid_detail"
  ]);

  const headBox = partBox("head");
  const headPivot = new THREE.Vector3(
    headBox.min.x + (headBox.max.x - headBox.min.x) * 0.18,
    headBox.min.y + (headBox.max.y - headBox.min.y) * 0.45,
    0
  );
  const tailBox = partBox("tail");
  const tailPivot = new THREE.Vector3(
    tailBox.max.x,
    (tailBox.min.y + tailBox.max.y) / 2,
    0
  );
  const bodyPivot = new THREE.Vector3(
    (torsoBox.min.x + torsoBox.max.x) / 2,
    (torsoBox.min.y + torsoBox.max.y) / 2,
    0
  );

  const legDefs = [
    { name: "front_left", front: true, side: -1 },
    { name: "front_right", front: true, side: 1 },
    { name: "hind_left", front: false, side: -1 },
    { name: "hind_right", front: false, side: 1 }
  ];
  const legPivots = new Map();
  for (const def of legDefs) {
    const upperBox = partBox(`${def.name}_upper_leg`);
    const kneeBox = partBox(`${def.name}_knee`);
    const pawBox = partBox(`${def.name}_paw`);
    if (!upperBox || !kneeBox || !pawBox) continue;
    const hipPivot = new THREE.Vector3(
      (upperBox.min.x + upperBox.max.x) / 2,
      upperBox.max.y,
      (upperBox.min.z + upperBox.max.z) / 2
    );
    const kneePivot = kneeBox.getCenter(new THREE.Vector3());
    const pawPivot = new THREE.Vector3(
      (pawBox.min.x + pawBox.max.x) / 2,
      pawBox.max.y,
      (pawBox.min.z + pawBox.max.z) / 2
    );
    legPivots.set(def.name, { hipPivot, kneePivot, pawPivot });
  }

  // One skeleton instead of separate rigid groups: shared OBJ vertices are
  // welded into single vertices, so no edge can ever pull apart.
  const bones = [];
  const bonesRoot = new THREE.Bone();
  bonesRoot.name = "cat_root";
  bones.push(bonesRoot);
  const addBone = (name, position, parent) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.copy(position);
    parent.add(bone);
    bones.push(bone);
    return bone;
  };
  const bodyBone = addBone("body", bodyPivot.clone(), bonesRoot);
  const headBone = addBone("head", headPivot.clone().sub(bodyPivot), bodyBone);
  const tailBone = addBone("tail", tailPivot.clone().sub(bodyPivot), bodyBone);
  const legBones = new Map();
  for (const def of legDefs) {
    const pivots = legPivots.get(def.name);
    if (!pivots) continue;
    const hip = addBone(`${def.name}_hip`, pivots.hipPivot.clone().sub(bodyPivot), bodyBone);
    const knee = addBone(`${def.name}_knee`, pivots.kneePivot.clone().sub(pivots.hipPivot), hip);
    const paw = addBone(`${def.name}_paw`, pivots.pawPivot.clone().sub(pivots.kneePivot), knee);
    legBones.set(def.name, { hip, knee, paw });
  }
  const boneIndex = new Map(bones.map((bone, index) => [bone.name, index]));
  const boneNameForPart = (name) => {
    if (name === "tail") return "tail";
    if (headParts.has(name)) return "head";
    if (bodyParts.has(name)) return "body";
    for (const def of legDefs) {
      if (name === `${def.name}_upper_leg`) return `${def.name}_hip`;
      if (name === `${def.name}_knee` || name === `${def.name}_lower_leg`) return `${def.name}_knee`;
      if (name === `${def.name}_paw`) return `${def.name}_paw`;
    }
    return "body";
  };
  const colorForPart = (name) => eyePartsHas(name) ? eyeColor : creamParts.has(name) ? creamColor : furColor;
  function eyePartsHas(name) { return name === "left_eye" || name === "right_eye"; }

  const positions = [];
  const colors = [];
  const skinIndices = [];
  const skinWeights = [];
  const indices = [];
  const vertexMap = new Map();
  const vertexParts = [];
  const keyFor = (x, y, z) => `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
  const addVertex = (x, y, z) => {
    const key = keyFor(x, y, z);
    let index = vertexMap.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      vertexMap.set(key, index);
      positions.push(x, y, z);
      colors.push(0, 0, 0);
      skinIndices.push(0, 0, 0, 0);
      skinWeights.push(0, 0, 0, 0);
      vertexParts.push(new Set());
    }
    return index;
  };

  for (const [name, mesh] of parts) {
    if (name === "tail") continue;
    const position = mesh.geometry.attributes.position;
    const indexAttribute = mesh.geometry.index;
    const count = indexAttribute ? indexAttribute.count : position.count;
    for (let i = 0; i < count; i += 3) {
      const triangle = [];
      for (let k = 0; k < 3; k++) {
        const sourceIndex = indexAttribute ? indexAttribute.getX(i + k) : i + k;
        const vertex = addVertex(
          position.getX(sourceIndex),
          position.getY(sourceIndex),
          position.getZ(sourceIndex)
        );
        triangle.push(vertex);
        vertexParts[vertex].add(name);
      }
      indices.push(triangle[0], triangle[1], triangle[2]);
    }
  }

  // Average color and bone weights for welded vertices. A vertex shared by
  // two parts gets the same weights for both, so its edge stays exactly
  // attached while either side animates.
  const partColorCache = new Map();
  for (let vertex = 0; vertex < positions.length / 3; vertex++) {
    const names = [...vertexParts[vertex]];
    if (!names.length) continue;
    const color = new THREE.Color(0, 0, 0);
    const bonesForVertex = new Set();
    for (const name of names) {
      let partColor = partColorCache.get(name);
      if (!partColor) {
        partColor = colorForPart(name);
        partColorCache.set(name, partColor);
      }
      color.add(partColor);
      bonesForVertex.add(boneNameForPart(name));
    }
    color.multiplyScalar(1 / names.length);
    colors[vertex * 3] = color.r;
    colors[vertex * 3 + 1] = color.g;
    colors[vertex * 3 + 2] = color.b;
    const targets = [...bonesForVertex];
    const weight = 1 / targets.length;
    for (let k = 0; k < targets.length; k++) {
      skinIndices[vertex * 4 + k] = boneIndex.get(targets[k]);
      skinWeights[vertex * 4 + k] = weight;
    }
  }

  // The procedural tail tube replaces the original tail mesh. Its root is
  // skinned to the body and fades to the tail bone just outside the rump.
  const tailSlices = 500;
  const tailStretch = 1.08;
  const tailHold = 0.48;
  const tailGentle = 0.1;
  const tailSweep = 2.0;
  const rootFraction = 0.07;
  const tailLength = tailPivot.x - tailBox.min.x;
  const curveLength = tailLength * tailStretch;
  const centers = [new THREE.Vector3(0, 0, 0)];
  const tangents = [new THREE.Vector3(-1, 0, 0)];
  const tubeNormals = [];
  let curveX = 0;
  let curveY = 0;
  for (let slice = 0; slice < tailSlices; slice++) {
    const t = (slice + 0.5) / tailSlices;
    let angle;
    if (t <= rootFraction) {
      angle = Math.PI + (Math.PI / 2) * THREE.MathUtils.smoothstep(t, 0, rootFraction);
    } else if (t <= tailHold) {
      const early = (t - rootFraction) / (tailHold - rootFraction);
      angle = -Math.PI / 2 - tailGentle * Math.sin(early * Math.PI / 2);
    } else {
      const bend = THREE.MathUtils.smoothstep(t, tailHold, 1);
      angle = -Math.PI / 2 - tailGentle - tailSweep * bend;
    }
    const segment = curveLength / tailSlices;
    curveX += Math.cos(angle) * segment;
    curveY += Math.sin(angle) * segment;
    centers.push(new THREE.Vector3(curveX, curveY, 0));
    tangents.push(new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0));
  }

  const radialSegments = 16;
  const baseRadius = (tailBox.max.z - tailBox.min.z) / 2;
  const tipStart = 0.95;
  const radiusAt = (t) => {
    const taper = 1 - 0.24 * t;
    if (t <= tipStart) return baseRadius * taper;
    const cap = Math.sqrt(Math.max(0, 1 - Math.pow((t - tipStart) / (1 - tipStart), 2)));
    return baseRadius * taper * cap;
  };
  const tubeStart = positions.length / 3;
  const side = new THREE.Vector3();
  const addTubeVertex = (x, y, z, nx, ny, nz, tailWeight) => {
    const vertex = addVertex(
      tailPivot.x + x,
      tailPivot.y + y,
      tailPivot.z + z
    );
    tubeNormals[vertex] = [nx, ny, nz];
    colors[vertex * 3] = furColor.r;
    colors[vertex * 3 + 1] = furColor.g;
    colors[vertex * 3 + 2] = furColor.b;
    skinIndices[vertex * 4] = boneIndex.get("body");
    skinIndices[vertex * 4 + 1] = boneIndex.get("tail");
    skinWeights[vertex * 4] = 1 - tailWeight;
    skinWeights[vertex * 4 + 1] = tailWeight;
    return vertex;
  };
  for (let slice = 0; slice < tailSlices; slice++) {
    const center = centers[slice];
    const tangent = tangents[slice];
    side.set(-tangent.y, tangent.x, 0).normalize();
    const radius = radiusAt(slice / tailSlices);
    const tailWeight = THREE.MathUtils.smoothstep(slice / tailSlices, rootFraction, 0.18);
    for (let k = 0; k < radialSegments; k++) {
      const theta = (k / radialSegments) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      addTubeVertex(
        center.x + side.x * sin * radius,
        center.y + side.y * sin * radius,
        center.z + cos * radius,
        side.x * sin, side.y * sin, cos,
        tailWeight
      );
    }
  }
  for (let slice = 0; slice < tailSlices - 1; slice++) {
    const ringA = tubeStart + slice * radialSegments;
    const ringB = tubeStart + (slice + 1) * radialSegments;
    for (let k = 0; k < radialSegments; k++) {
      const next = (k + 1) % radialSegments;
      indices.push(ringA + k, ringB + next, ringA + next);
      indices.push(ringA + k, ringB + k, ringB + next);
    }
  }
  const tip = centers[tailSlices];
  const tipVertex = addTubeVertex(tip.x, tip.y, tip.z, tangents[tailSlices].x, tangents[tailSlices].y, 0, 1);
  const baseVertex = addTubeVertex(0, 0, 0, -tangents[0].x, -tangents[0].y, 0, 0);
  const lastRing = tubeStart + (tailSlices - 1) * radialSegments;
  for (let k = 0; k < radialSegments; k++) {
    const next = (k + 1) % radialSegments;
    indices.push(lastRing + k, tipVertex, lastRing + next);
    indices.push(baseVertex, tubeStart + k, tubeStart + next);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skinIndices, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skinWeights, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normalAttribute = geometry.attributes.normal;
  for (let vertex = tubeStart; vertex < positions.length / 3; vertex++) {
    const normal = tubeNormals[vertex];
    if (normal) normalAttribute.setXYZ(vertex, normal[0], normal[1], normal[2]);
  }
  normalAttribute.needsUpdate = true;

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.94, flatShading: false
  });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const modelScale = 1.72 / sourceSize.y;
  const pivotY = 0.86;
  const pose = new THREE.Group();
  pose.position.y = pivotY;
  const oriented = new THREE.Group();
  oriented.rotation.y = -Math.PI / 2;
  pose.add(oriented);
  const normalized = new THREE.Group();
  normalized.scale.setScalar(modelScale);
  normalized.position.set(
    -((torsoBox.min.x + torsoBox.max.x) / 2) * modelScale,
    -sourceBounds.min.y * modelScale - pivotY,
    0
  );
  oriented.add(normalized);
  normalized.add(mesh);
  mesh.add(bonesRoot);
  normalized.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  mesh.bind(skeleton);

  const rigLegs = [];
  for (const def of legDefs) {
    const bones = legBones.get(def.name);
    if (!bones) continue;
    rigLegs.push({ ...bones, front: def.front, side: def.side });
  }
  pose.userData.rig = {
    root: pose, body: bodyBone, head: headBone, tail: tailBone,
    legs: rigLegs, pivotY, turnAmount: 0
  };
  return pose;
}


export function createCatFromVersion(name = "1.0-procedural", overrides = {}) {
  const preset = CAT_VERSIONS[name];
  if (!preset) throw new Error(`Unknown cat version: ${name}`);
  const opts = { ...preset.defaults, ...overrides };
  const cat = makeCat(opts.furColor, opts.creamColor, opts.eyeColor);
  if (opts.scale && opts.scale !== 1) cat.scale.setScalar(opts.scale);
  cat.userData.catVersion = preset.version;
  cat.userData.catVariant = name;
  return cat;
}

export function loadCatModel(
  url = new URL("./cat-model/lowpolycat/cat-separated.obj", import.meta.url).href
) {
  return new Promise((resolve, reject) => {
    new OBJLoader().load(url, (source) => {
      try {
        resolve(buildPartsCatModel(source));
      } catch (error) {
        reject(error);
      }
    }, undefined, reject);
  });
}

export { makeCat, animateCatPose, buildPartsCatModel, createCatFromVersion };
