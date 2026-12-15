import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The white clay city (Chicago Loop) behind the landing stage of the home page.
// Light look only, no texts. Red pins on the tallest towers, the event square with
// its violet pin, drag to turn, slow turn by itself. The data comes from two local
// JSON files (OpenStreetMap, baked), nothing is fetched from outside.

const BACKGROUND = 0xeceae6;
const WINDOW_TILES = 4;

const ROAD_WIDTH = {
  motorway: 24,
  trunk: 22,
  primary: 20,
  secondary: 16,
  tertiary: 13,
  residential: 10,
  unclassified: 10,
  pedestrian: 7,
  service: 5,
  unknown: 5,
};

const TREE_COLORS = {
  round: [0x6aa84f, 0x7cb95a, 0x5a9a48, 0x8cc063],
  oval: [0x4f9a55, 0x62ae5d, 0x3f8c4e],
  pine: [0x2f7a45, 0x2a6e3f, 0x3a8650],
  bush: [0x7ab85a, 0x5ea34e, 0x90c46a],
};

// The event square, west of the park.
const SQUARE = { x: -20, y: -85, w: 150, d: 230 };

function seededRandom(seed) {
  let value = seed;
  return () => (value = (value * 16807) % 2147483647) / 2147483647;
}

export function startCityScene(canvas, { buildings, roads, reducedMotion }) {
  const small =
    window.matchMedia("(max-width: 760px)").matches ||
    /Mobi|Android/i.test(navigator.userAgent);
  const disposables = [];
  const keep = (thing) => {
    disposables.push(thing);
    return thing;
  };

  // ---------- Renderer, scene, camera, lights ----------
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !small,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACKGROUND);
  scene.fog = new THREE.Fog(BACKGROUND, 2600, 5200);

  const camera = new THREE.PerspectiveCamera(26, 1, 50, 9000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d6d0, 1.15));

  const sun = new THREE.DirectionalLight(0xfff6ea, 2.1);
  sun.position.set(-700, 900, 500);
  sun.castShadow = true;
  const shadowSize = small ? 1024 : 2048;
  Object.assign(sun.shadow.camera, {
    left: -1100,
    right: 1100,
    top: 1100,
    bottom: -1100,
    near: 100,
    far: 3200,
  });
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -4e-4;
  sun.shadow.normalBias = 1.2;
  sun.shadow.radius = 3;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.55);
  fill.position.set(800, 400, -600);
  scene.add(fill);

  // ---------- Buildings (white walls with a window grid, white roofs) ----------
  const wallTexture = (() => {
    const size = 64 * WINDOW_TILES;
    const paper = document.createElement("canvas");
    paper.width = paper.height = size;
    const pen = paper.getContext("2d");
    pen.fillStyle = "#f7f7f5";
    pen.fillRect(0, 0, size, size);
    for (let a = 0; a < WINDOW_TILES; a++) {
      for (let b = 0; b < WINDOW_TILES; b++) {
        const x = a * 64;
        const y = b * 64;
        pen.fillStyle = "#b2b2ae";
        pen.fillRect(x + 9, y + 14, 46, 36);
        pen.fillStyle = "#dedede";
        pen.fillRect(x + 9, y + 14, 46, 6);
        pen.fillStyle = "#ffffff";
        pen.fillRect(x + 9, y + 50, 46, 3);
      }
    }
    const texture = keep(new THREE.CanvasTexture(paper));
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  })();

  const wallMaterial = keep(
    new THREE.MeshStandardMaterial({
      map: wallTexture,
      roughness: 1,
      metalness: 0,
      vertexColors: true,
    }),
  );
  const roofMaterial = keep(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1,
      metalness: 0,
      vertexColors: true,
    }),
  );

  const walls = [];
  const roofs = [];
  const footprints = [];
  const towers = [];

  for (const building of buildings.buildings) {
    const points = building.p.map(([x, y]) => new THREE.Vector2(x, y));
    if (THREE.ShapeUtils.isClockWise(points)) points.reverse();
    const height = Math.max(6, building.h);
    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];
    let run = 0;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const q = points[(i + 1) % points.length];
      const length = p.distanceTo(q);
      if (length < 0.5) continue;
      const base = positions.length / 3;
      positions.push(p.x, 0, -p.y, q.x, 0, -q.y, q.x, height, -q.y, p.x, height, -p.y);
      const u0 = run / (3.4 * WINDOW_TILES);
      const u1 = (run + length) / (3.4 * WINDOW_TILES);
      const v1 = height / (3.7 * WINDOW_TILES);
      uvs.push(u0, 0, u1, 0, u1, v1, u0, v1);
      const low = 0.74;
      colors.push(low, low, low, low, low, low, 1, 1, 1, 1, 1, 1);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      run += length;
    }
    if (!indices.length) continue;

    const wall = new THREE.BufferGeometry();
    wall.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    wall.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    wall.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    wall.setIndex(indices);
    wall.computeVertexNormals();
    walls.push(wall);

    const roof = new THREE.ShapeGeometry(new THREE.Shape(points));
    roof.rotateX(-Math.PI / 2);
    roof.translate(0, height, 0);
    const roofColors = new Float32Array(roof.attributes.position.count * 3).fill(0.97);
    roof.setAttribute("color", new THREE.BufferAttribute(roofColors, 3));
    roof.deleteAttribute("uv");
    roofs.push(roof);

    let minX = 1e9;
    let maxX = -1e9;
    let minY = 1e9;
    let maxY = -1e9;
    for (const point of points) {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }
    footprints.push([minX - 6, maxX + 6, minY - 6, maxY + 6]);
    towers.push({
      h: height,
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
      a: (maxX - minX) * (maxY - minY),
    });
  }

  for (const [parts, material] of [
    [walls, wallMaterial],
    [roofs, roofMaterial],
  ]) {
    const merged = keep(mergeGeometries(parts));
    parts.forEach((part) => part.dispose());
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // ---------- Ground, park, lake ----------
  const flat = (width, depth, color, x, y, z, roughness = 1) => {
    const mesh = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(width, depth)),
      keep(new THREE.MeshStandardMaterial({ color, roughness })),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  flat(6000, 6000, 0xe4e3df, 0, -0.4, 0);
  flat(520, 760, 0xf1f1ee, 310, -0.2, 380);
  flat(3000, 6000, 0xc9dcee, 2245, -0.1, 0, 0.55);

  // ---------- Roads ----------
  {
    const positions = [];
    const indices = [];
    for (const road of roads) {
      const half = (ROAD_WIDTH[road.c] || 6) / 2;
      for (let i = 0; i < road.p.length - 1; i++) {
        let [x1, y1] = road.p[i];
        let [x2, y2] = road.p[i + 1];
        let dx = x2 - x1;
        let dy = y2 - y1;
        const length = Math.hypot(dx, dy);
        if (length < 0.5) continue;
        dx /= length;
        dy /= length;
        const nx = -dy * half;
        const ny = dx * half;
        const ex = dx * half * 0.9;
        const ey = dy * half * 0.9;
        x1 -= ex;
        y1 -= ey;
        x2 += ex;
        y2 += ey;
        const base = positions.length / 3;
        const lift = 0.05;
        positions.push(
          x1 + nx, lift, -(y1 + ny),
          x1 - nx, lift, -(y1 - ny),
          x2 - nx, lift, -(y2 - ny),
          x2 + nx, lift, -(y2 + ny),
        );
        indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
      }
    }
    const geometry = keep(new THREE.BufferGeometry());
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geometry,
      keep(
        new THREE.MeshStandardMaterial({
          color: 0xc4c3bf,
          roughness: 1,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      ),
    );
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // ---------- Trees (in the park and along the streets) ----------
  {
    const inSquare = (x, y) =>
      Math.abs(x - SQUARE.x) < SQUARE.w / 2 + 6 &&
      Math.abs(y - SQUARE.y) < SQUARE.d / 2 + 6;
    const isFree = (x, y) =>
      !inSquare(x, y) &&
      !footprints.some(([a, b, c, d]) => x > a && x < b && y > c && y < d);
    const random = seededRandom(11);
    const trees = [];
    const taken = new Map();
    const plant = (x, y, kind, r) => {
      const cell = Math.round(x / 9) + "," + Math.round(y / 9);
      if (taken.has(cell) || !isFree(x, y)) return false;
      taken.set(cell, 1);
      trees.push({ x, y, kind, r });
      return true;
    };
    const most = small ? 650 : 1500;

    for (let i = 0; i < 400 && trees.length < most * 0.35; i++) {
      const x = 70 + random() * 470;
      const y = -730 + random() * 700;
      const pick = random();
      plant(
        x,
        y,
        pick < 0.45 ? "round" : pick < 0.72 ? "pine" : pick < 0.9 ? "oval" : "bush",
        4 + random() * 5,
      );
    }

    for (const road of roads.slice().sort(() => random() - 0.5)) {
      if (!["secondary", "tertiary", "residential", "pedestrian", "unclassified"].includes(road.c)) {
        continue;
      }
      const side = (ROAD_WIDTH[road.c] || 8) / 2 + 3.5;
      let start = random() * 20;
      for (let i = 0; i < road.p.length - 1 && trees.length < most; i++) {
        const [x1, y1] = road.p[i];
        const [x2, y2] = road.p[i + 1];
        const length = Math.hypot(x2 - x1, y2 - y1);
        if (length < 1) continue;
        const dx = (x2 - x1) / length;
        const dy = (y2 - y1) / length;
        for (let t = start; t < length; t += 30 + random() * 16) {
          const sign = random() < 0.5 ? -1 : 1;
          const pick = random();
          const kind = pick < 0.5 ? "round" : pick < 0.75 ? "oval" : pick < 0.9 ? "pine" : "bush";
          plant(
            x1 + dx * t - dy * side * sign,
            y1 + dy * t + dx * side * sign,
            kind,
            kind === "bush" ? 2.2 : 3.4 + random() * 2.2,
          );
        }
        start = 0;
      }
    }

    const cone = (radius, height, lift) => {
      const geometry = new THREE.ConeGeometry(radius, height, 9);
      geometry.translate(0, lift, 0);
      return geometry;
    };
    const oval = new THREE.IcosahedronGeometry(1, 1);
    oval.scale(0.7, 1.45, 0.7);
    const bush = new THREE.IcosahedronGeometry(1, 1);
    bush.scale(1.2, 0.7, 1.2);
    const pineParts = [cone(1, 1.9, 0.95), cone(0.72, 1.6, 1.95), cone(0.45, 1.3, 2.9)];
    const crowns = {
      round: keep(new THREE.IcosahedronGeometry(1, 1)),
      oval: keep(oval),
      pine: keep(mergeGeometries(pineParts)),
      bush: keep(bush),
    };
    pineParts.forEach((part) => part.dispose());
    const lift = { round: 1.6, oval: 2.3, pine: 0.9, bush: 0.6 };

    const trunkGeometry = keep(new THREE.CylinderGeometry(0.16, 0.22, 1, 6));
    trunkGeometry.translate(0, 0.5, 0);
    const trunks = new THREE.InstancedMesh(
      trunkGeometry,
      keep(new THREE.MeshStandardMaterial({ color: 0x4f6b3a, roughness: 1 })),
      trees.length,
    );
    const helper = new THREE.Object3D();
    const color = new THREE.Color();
    let trunkCount = 0;

    for (const kind of Object.keys(crowns)) {
      const group = trees.filter((tree) => tree.kind === kind);
      const mesh = new THREE.InstancedMesh(
        crowns[kind],
        keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })),
        group.length,
      );
      group.forEach((tree, index) => {
        const r = kind === "pine" ? tree.r * 0.8 : tree.r;
        const y = lift[kind] * (kind === "pine" ? r * 0.9 : r * 0.55);
        helper.position.set(tree.x, kind === "pine" ? r * 0.55 : y, -tree.y);
        helper.rotation.y = random() * 6;
        helper.scale.set(r, r, r);
        helper.updateMatrix();
        mesh.setMatrixAt(index, helper.matrix);
        const shades = TREE_COLORS[kind];
        color.setHex(shades[Math.floor(random() * shades.length)]);
        color.offsetHSL(0, 0, (random() - 0.5) * 0.06);
        mesh.setColorAt(index, color);
        if (kind !== "bush") {
          helper.position.set(tree.x, 0, -tree.y);
          helper.rotation.y = 0;
          helper.scale.set(r, y + r * 0.3, r);
          helper.updateMatrix();
          trunks.setMatrixAt(trunkCount++, helper.matrix);
        }
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
    trunks.count = trunkCount;
    trunks.castShadow = true;
    scene.add(trunks);
  }

  // ---------- Pins (red glossy teardrops with a white bead) ----------
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment(renderer);
  const environment = keep(pmrem.fromScene(room, 0.04).texture);
  room.dispose();
  pmrem.dispose();

  const redGloss = keep(
    new THREE.MeshPhysicalMaterial({
      color: 0xb4000c,
      roughness: 0.2,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMap: environment,
      envMapIntensity: 1.5,
    }),
  );
  const whiteBead = keep(
    new THREE.MeshPhysicalMaterial({
      color: 0xf2f2f2,
      roughness: 0.3,
      clearcoat: 0.8,
      envMap: environment,
      envMapIntensity: 1,
    }),
  );

  const pinGeometry = keep(
    (() => {
      const angle = Math.acos(0.4);
      const start = -Math.PI / 2 + angle;
      const end = -Math.PI / 2 - angle + 2 * Math.PI;
      const shape = new THREE.Shape();
      shape.moveTo(0, -2.5);
      shape.quadraticCurveTo(Math.cos(start) * 0.42, -2.5 * 0.55, Math.cos(start), Math.sin(start));
      shape.absarc(0, 0, 1, start, end, false);
      shape.quadraticCurveTo(-Math.cos(start) * 0.42, -2.5 * 0.55, 0, -2.5);
      const hole = new THREE.Path();
      hole.absarc(0, 0.02, 0.44, 0, Math.PI * 2, true);
      shape.holes.push(hole);
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.26,
        bevelSize: 0.17,
        bevelSegments: 12,
        curveSegments: 64,
      });
      geometry.translate(0, 0, -0.17);
      geometry.computeVertexNormals();
      return geometry;
    })(),
  );
  const beadGeometry = keep(new THREE.SphereGeometry(0.42, 40, 28));

  const shadowTexture = (() => {
    const paper = document.createElement("canvas");
    paper.width = paper.height = 128;
    const pen = paper.getContext("2d");
    const gradient = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(60,40,40,0.38)");
    gradient.addColorStop(0.5, "rgba(60,40,40,0.14)");
    gradient.addColorStop(1, "rgba(60,40,40,0)");
    pen.fillStyle = gradient;
    pen.fillRect(0, 0, 128, 128);
    return keep(new THREE.CanvasTexture(paper));
  })();
  const shadowMaterial = keep(
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }),
  );
  const shadowPlane = keep(new THREE.PlaneGeometry(1, 1));
  shadowPlane.rotateX(-Math.PI / 2);

  const pins = [];
  const addPin = (x, z, top, size, phase) => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(pinGeometry, redGloss);
    const bead = new THREE.Mesh(beadGeometry, whiteBead);
    bead.position.y = 0.02;
    bead.scale.z = 0.9;
    group.add(body, bead);
    group.scale.setScalar(size);
    const blob = new THREE.Mesh(shadowPlane, shadowMaterial);
    blob.position.set(x, top + 0.6, z);
    blob.renderOrder = 2;
    scene.add(group, blob);
    pins.push({ group, blob, x, z, base: top + size * 2.75 + size * 0.55, size, phase });
  };

  {
    const candidates = towers.filter(
      (t) => t.h >= 30 && t.a > 400 && t.x > -720 && t.x < 640 && t.y > -560 && t.y < 760,
    );
    if (candidates.length) {
      const chosen = [candidates.reduce((best, t) => (t.h > best.h ? t : best))];
      while (chosen.length < Math.min(9, candidates.length)) {
        let next = null;
        let score = -1;
        for (const t of candidates) {
          const value =
            Math.min(...chosen.map((c) => Math.hypot(c.x - t.x, c.y - t.y))) *
            (0.8 + Math.min(t.h, 200) / 500);
          if (value > score) {
            score = value;
            next = t;
          }
        }
        chosen.push(next);
      }
      chosen.forEach((t, index) => {
        const size = 15 + (Math.min(t.h, 260) / 260) * 11 + ((index * 37) % 5);
        addPin(t.x, -t.y, t.h, size, index * 0.83);
      });
    }
  }

  // ---------- The event square (gradient paving, ring, stage, tents, lights, crowd, violet pin) ----------
  const event = {};
  {
    const cx = SQUARE.x;
    const cz = -SQUARE.y;
    const group = new THREE.Group();
    scene.add(group);
    const hw = SQUARE.w / 2;
    const hd = SQUARE.d / 2;
    const corner = 18;
    const outline = new THREE.Shape();
    outline.moveTo(-hw + corner, -hd);
    outline.lineTo(hw - corner, -hd);
    outline.quadraticCurveTo(hw, -hd, hw, -hd + corner);
    outline.lineTo(hw, hd - corner);
    outline.quadraticCurveTo(hw, hd, hw - corner, hd);
    outline.lineTo(-hw + corner, hd);
    outline.quadraticCurveTo(-hw, hd, -hw, hd - corner);
    outline.lineTo(-hw, -hd + corner);
    outline.quadraticCurveTo(-hw, -hd, -hw + corner, -hd);

    const pavingPaper = document.createElement("canvas");
    pavingPaper.width = pavingPaper.height = 512;
    const pavingPen = pavingPaper.getContext("2d");
    const paving = pavingPen.createRadialGradient(256, 200, 10, 256, 256, 330);
    paving.addColorStop(0, "#fff1bd");
    paving.addColorStop(0.4, "#ffd25a");
    paving.addColorStop(0.75, "#ffa63d");
    paving.addColorStop(1, "#3cc9b8");
    pavingPen.fillStyle = paving;
    pavingPen.fillRect(0, 0, 512, 512);
    const pavingTexture = keep(new THREE.CanvasTexture(pavingPaper));
    pavingTexture.colorSpace = THREE.SRGBColorSpace;

    const floorGeometry = keep(new THREE.ShapeGeometry(outline, 12));
    {
      const uv = floorGeometry.attributes.uv;
      const position = floorGeometry.attributes.position;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, position.getX(i) / SQUARE.w + 0.5, position.getY(i) / SQUARE.d + 0.5);
      }
    }
    const floor = new THREE.Mesh(
      floorGeometry,
      keep(
        new THREE.MeshStandardMaterial({
          map: pavingTexture,
          color: 0xffffff,
          roughness: 1,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
      ),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.25, cz);
    floor.receiveShadow = true;
    group.add(floor);

    const glowPaper = document.createElement("canvas");
    glowPaper.width = glowPaper.height = 512;
    const glowPen = glowPaper.getContext("2d");
    const glowGradient = glowPen.createRadialGradient(256, 256, 0, 256, 256, 256);
    glowGradient.addColorStop(0, "rgba(250,199,72,0.95)");
    glowGradient.addColorStop(0.4, "rgba(255,160,50,0.8)");
    glowGradient.addColorStop(0.72, "rgba(46,196,182,0.5)");
    glowGradient.addColorStop(1, "rgba(46,196,182,0)");
    glowPen.fillStyle = glowGradient;
    glowPen.fillRect(0, 0, 512, 512);
    const glowTexture = keep(new THREE.CanvasTexture(glowPaper));
    glowTexture.colorSpace = THREE.SRGBColorSpace;
    const glow = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(SQUARE.w * 1.7, SQUARE.d * 1.5)),
      keep(
        new THREE.MeshBasicMaterial({
          map: glowTexture,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        }),
      ),
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(cx, 0.15, cz);
    group.add(glow);

    const ring = new THREE.Mesh(
      keep(new THREE.RingGeometry(0.92, 1, 64)),
      keep(
        new THREE.MeshBasicMaterial({
          color: 0xffb703,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      ),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cx, 0.7, cz);
    ring.renderOrder = 4;
    group.add(ring);
    event.ring = ring;

    const navy = keep(new THREE.MeshStandardMaterial({ color: 0x1d2f6f, roughness: 0.6 }));
    const gold = keep(
      new THREE.MeshPhysicalMaterial({
        color: 0xfac748,
        roughness: 0.25,
        clearcoat: 1,
        envMap: environment,
      }),
    );
    const stage = new THREE.Mesh(keep(new THREE.BoxGeometry(56, 3, 20)), navy);
    stage.position.set(cx, 1.5, cz - hd + 22);
    stage.castShadow = stage.receiveShadow = true;
    group.add(stage);
    const arch = new THREE.Mesh(
      keep(new THREE.TorusGeometry(24, 1.6, 12, 48, Math.PI)),
      gold,
    );
    arch.position.set(cx, 3, cz - hd + 14);
    arch.castShadow = true;
    group.add(arch);

    const tentBase = keep(new THREE.BoxGeometry(11, 4, 11));
    const tentRoof = keep(new THREE.ConeGeometry(9.5, 7, 4));
    const tentWhite = keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }));
    [0xff7a30, 0x2ec4b6, 0xfac748, 0x3a86ff, 0xe63946, 0x2ec4b6].forEach((tone, index) => {
      const side = index % 2 ? 1 : -1;
      const z = cz - hd + 70 + Math.floor(index / 2) * 55;
      const base = new THREE.Mesh(tentBase, tentWhite);
      base.position.set(cx + side * (hw - 14), 2, z);
      const top = new THREE.Mesh(
        tentRoof,
        keep(new THREE.MeshStandardMaterial({ color: tone, roughness: 0.5 })),
      );
      top.rotation.y = Math.PI / 4;
      top.position.set(cx + side * (hw - 14), 7.5, z);
      base.castShadow = top.castShadow = true;
      group.add(base, top);
    });

    const bulbColors = [0xfac748, 0xffffff, 0x2ec4b6, 0xff7a30, 0x3a86ff];
    const poleGeometry = keep(new THREE.CylinderGeometry(0.4, 0.4, 14, 6));
    const poles = [
      [-hw + 6, -hd + 40],
      [hw - 6, -hd + 40],
      [hw - 6, hd - 8],
      [-hw + 6, hd - 8],
    ];
    poles.forEach(([x, z]) => {
      const pole = new THREE.Mesh(poleGeometry, navy);
      pole.position.set(cx + x, 7, cz + z);
      group.add(pole);
    });
    const bulbs = new THREE.InstancedMesh(
      keep(new THREE.SphereGeometry(0.9, 10, 8)),
      keep(new THREE.MeshBasicMaterial({ toneMapped: false })),
      104,
    );
    const helper = new THREE.Object3D();
    const color = new THREE.Color();
    let count = 0;
    for (const [from, to] of [
      [0, 2],
      [1, 3],
      [0, 1],
      [3, 2],
    ]) {
      const a = poles[from];
      const b = poles[to];
      for (let i = 0; i < 26; i++) {
        const t = (i + 0.5) / 26;
        helper.position.set(
          cx + a[0] + (b[0] - a[0]) * t,
          14 - Math.sin(t * Math.PI) * 4,
          cz + a[1] + (b[1] - a[1]) * t,
        );
        helper.updateMatrix();
        bulbs.setMatrixAt(count, helper.matrix);
        bulbs.setColorAt(count, color.setHex(bulbColors[count % bulbColors.length]));
        count++;
      }
    }
    group.add(bulbs);

    const crowdColors = [0xff7a30, 0xfac748, 0x2ec4b6, 0x3a86ff, 0xe63946, 0x1d2f6f, 0xffffff];
    const crowdSize = small ? 90 : 170;
    const crowd = new THREE.InstancedMesh(
      keep(new THREE.CapsuleGeometry(0.9, 1.6, 3, 8)),
      keep(new THREE.MeshStandardMaterial({ roughness: 0.7 })),
      crowdSize,
    );
    const people = [];
    const random = seededRandom(9);
    for (let i = 0; i < crowdSize; i++) {
      const x = cx + (random() - 0.5) * (SQUARE.w - 46);
      const z = cz - hd + 40 + Math.pow(random(), 1.6) * (SQUARE.d - 60);
      people.push({ x, z, ph: random() * 6.28, sp: 4 + random() * 4 });
      crowd.setColorAt(i, color.setHex(crowdColors[i % crowdColors.length]));
    }
    crowd.castShadow = true;
    group.add(crowd);
    event.crowd = crowd;
    event.people = people;

    const violet = keep(
      new THREE.MeshPhysicalMaterial({
        color: 0x6a1fe0,
        roughness: 0.18,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        envMap: environment,
        envMapIntensity: 1.6,
        emissive: 0x2a0a66,
        emissiveIntensity: 0.4,
      }),
    );
    const eventPin = new THREE.Group();
    eventPin.add(new THREE.Mesh(pinGeometry, violet));
    const eventBead = new THREE.Mesh(beadGeometry, gold);
    eventBead.position.y = 0.02;
    eventPin.add(eventBead);
    eventPin.scale.setScalar(24);
    group.add(eventPin);
    event.pin = eventPin;
    event.cx = cx;
    event.cz = cz;

    const pinShadow = new THREE.Mesh(shadowPlane, shadowMaterial);
    pinShadow.position.set(cx, 1, cz);
    pinShadow.scale.set(70, 1, 70);
    pinShadow.renderOrder = 2;
    group.add(pinShadow);
  }

  // ---------- Camera orbit: drag to turn, slow turn by itself ----------
  const target = new THREE.Vector3(80, 60, -40);
  let tilt = 0.62;
  let turn = 0.62;
  let drag = null;
  let resumeAt = 0;
  let leanX = 0;
  let leanY = 0;
  let mouseX = 0;
  let mouseY = 0;
  let distance = 2400;
  // 0 = first scene (the whole city), 1 = dived into the mist (set by the page scroll).
  let progress = 0;
  let shown = 0;

  canvas.style.cursor = "grab";
  const onDown = (e) => {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture?.(e.pointerId);
    canvas.style.cursor = "grabbing";
  };
  const onUp = () => {
    if (!drag) return;
    drag = null;
    resumeAt = performance.now() + 2500;
    canvas.style.cursor = "grab";
  };
  const onDragMove = (e) => {
    if (!drag) return;
    turn -= (e.clientX - drag.x) * 0.006;
    tilt = Math.min(1.25, Math.max(0.22, tilt + (e.clientY - drag.y) * 0.004));
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  const onMouse = (e) => {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    mouseX = Math.max(-0.5, Math.min(0.5, (e.clientX - box.left) / box.width - 0.5));
    mouseY = Math.max(-0.5, Math.min(0.5, (e.clientY - box.top) / box.height - 0.5));
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointermove", onDragMove);
  window.addEventListener("pointermove", onMouse, { passive: true });

  const resize = () => {
    // Detached (page without the stage): keep the last size, no flash on return.
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const ratio = width / height;
    distance = ratio < 0.8 ? 3600 : ratio < 1.3 ? 2800 : 2400;
    camera.updateProjectionMatrix();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();

  // ---------- The loop (stops when the tab is hidden or the city is off screen) ----------
  let frame = 0;
  let last = performance.now();
  let onScreen = true;
  const pinHelper = new THREE.Object3D();

  const draw = (now) => {
    const step = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reducedMotion) {
      if (!drag && now > resumeAt) turn += step * 0.035;
      leanX += (mouseX - leanX) * 0.04;
      leanY += (mouseY - leanY) * 0.04;
    }
    // The scroll: a gentle push-in and quarter turn while the cards rise over the city.
    shown += (progress - shown) * (reducedMotion ? 1 : 0.08);
    const dive = shown * shown * (3 - 2 * shown);
    const angle = turn + leanX * 0.5 + dive * 0.35;
    const height = tilt - leanY * 0.18 - dive * 0.12;
    const reach = distance * (1 - dive * 0.3);
    camera.position.set(
      target.x + Math.sin(angle) * Math.cos(height) * reach,
      target.y + Math.sin(height) * reach,
      target.z + Math.cos(angle) * Math.cos(height) * reach,
    );
    camera.lookAt(target);

    const time = now / 1000;
    for (const pin of pins) {
      const bob = reducedMotion ? 0 : Math.sin(time * 1.1 + pin.phase);
      pin.group.position.set(pin.x, pin.base + bob * pin.size * 0.16, pin.z);
      pin.group.rotation.y =
        Math.atan2(camera.position.x - pin.x, camera.position.z - pin.z) +
        (reducedMotion ? 0.35 : 0.35 + Math.sin(time * 0.5 + pin.phase) * 0.4);
      const spread = pin.size * (2.3 - bob * 0.25);
      pin.blob.scale.set(spread, 1, spread);
    }

    const bob = reducedMotion ? 0 : Math.sin(time * 1.4);
    event.pin.position.set(event.cx, 105 + bob * 5, event.cz);
    event.pin.rotation.y =
      Math.atan2(camera.position.x - event.cx, camera.position.z - event.cz) +
      (reducedMotion ? 0.3 : Math.sin(time * 0.7) * 0.35);
    const pulse = reducedMotion ? 0.6 : (time * 0.45) % 1;
    event.ring.scale.setScalar(30 + pulse * 110);
    event.ring.material.opacity = 0.9 * (1 - pulse);
    event.people.forEach((person, index) => {
      pinHelper.position.set(
        person.x,
        2.6 + (reducedMotion ? 0 : Math.abs(Math.sin(time * person.sp + person.ph)) * 1.6),
        person.z,
      );
      pinHelper.scale.setScalar(1.7);
      pinHelper.updateMatrix();
      event.crowd.setMatrixAt(index, pinHelper.matrix);
    });
    event.crowd.instanceMatrix.needsUpdate = true;

    renderer.render(scene, camera);
    frame = requestAnimationFrame(draw);
  };

  const play = () => {
    if (frame || document.hidden || !onScreen) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  };
  const pause = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
  const onVisibility = () => (document.hidden ? pause() : play());
  document.addEventListener("visibilitychange", onVisibility);
  const intersection = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) play();
    else pause();
  });
  intersection.observe(canvas);
  play();

  const stop = function stop() {
    pause();
    intersection.disconnect();
    resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pointermove", onMouse);
    canvas.removeEventListener("pointerdown", onDown);
    canvas.removeEventListener("pointerup", onUp);
    canvas.removeEventListener("pointercancel", onUp);
    canvas.removeEventListener("pointermove", onDragMove);
    scene.traverse((object) => {
      if (object.isInstancedMesh) object.dispose();
    });
    disposables.forEach((thing) => thing.dispose());
    renderer.dispose();
  };
  stop.setProgress = (value) => {
    progress = Math.min(1, Math.max(0, value));
  };
  return stop;
}
