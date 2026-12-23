import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { addWinter, ribbonBow, takeSnow, type SnowDepth } from "./lily-christmas";

// A stargazer lily drawn with three.js, for the first opening of the app (first-visit-lily.tsx).
// Everything is made here in code: no model or image files. Loaded only when the lily is shown.
// Natural rather than glossy: veins and spots in a texture with relief, matte petals with soft light,
// wavy edges, petals that differ a little from each other, and shadows between them.

const petalSegmentsAcross = 28;
const petalSegmentsAlong = 72;

type PetalShape = {
  length: number;
  width: number;
  /** Angle from the horizontal at the base and at the tip, when fully open (radians). */
  baseAngle: number;
  tipAngle: number;
  cup: number;
  /** Small differences between petals: phase of the waves, twist along the petal. */
  phase: number;
  twist: number;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** A fixed sequence of pseudo-random numbers, so the lily is always the same. */
function randomFrom(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void, color = true) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * The petal's colours and its relief, drawn together so veins and spots fall in the same places.
 * u across the petal (0..1), v along it: base at the bottom of the canvas, tip at the top.
 */
function petalTextures() {
  const W = 512;
  const H = 1024;
  const random = randomFrom(11);
  const veins = Array.from({ length: 34 }, (_, i) => {
    const side = i / 33 - 0.5;
    return { side, bend: (random() - 0.5) * 0.06, alpha: 0.12 + random() * 0.14 };
  });
  const spots = Array.from({ length: 95 }, () => {
    const v = 0.08 + Math.pow(random(), 1.7) * 0.5;
    const spread = 0.5 - v * 0.35;
    return {
      u: 0.5 + (random() - 0.5) * spread,
      v,
      r: (1.5 + random() * 5) * (1.1 - v),
      blobs: 1 + Math.floor(random() * 3),
      angle: random() * Math.PI,
    };
  });
  // Papillae: tiny raised bumps in the throat.
  const papillae = Array.from({ length: 160 }, () => {
    const v = 0.05 + random() * 0.28;
    return { u: 0.5 + (random() - 0.5) * 0.3 * (1 - v), v, r: 1 + random() * 2.2 };
  });

  const veinPath = (ctx: CanvasRenderingContext2D, vein: (typeof veins)[number]) => {
    ctx.beginPath();
    ctx.moveTo(W * (0.5 + vein.side * 0.15), H);
    ctx.quadraticCurveTo(W * (0.5 + vein.side * 0.95 + vein.bend), H * 0.55, W * (0.5 + vein.side * 0.35), H * 0.02);
  };
  const spotPath = (ctx: CanvasRenderingContext2D, spot: (typeof spots)[number], grow = 0) => {
    for (let b = 0; b < spot.blobs; b++) {
      ctx.beginPath();
      ctx.ellipse(
        W * spot.u + b * spot.r * 0.7,
        H * (1 - spot.v) - b * spot.r * 0.9,
        spot.r * 0.9 + grow,
        spot.r * 1.6 + grow,
        spot.angle * 0.3,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  };

  const map = canvasTexture(W, H, (ctx) => {
    const along = ctx.createLinearGradient(0, H, 0, 0);
    along.addColorStop(0, "#c9d97e");
    along.addColorStop(0.08, "#e6d3a0");
    along.addColorStop(0.16, "#ef93b4");
    along.addColorStop(0.32, "#d2336f");
    along.addColorStop(0.62, "#d94680");
    along.addColorStop(0.88, "#ef9fbf");
    along.addColorStop(1, "#f9dde8");
    ctx.fillStyle = along;
    ctx.fillRect(0, 0, W, H);

    // The deeper band along the middle, and the green-yellow nectar groove in the throat.
    const band = ctx.createLinearGradient(0, 0, W, 0);
    band.addColorStop(0.28, "rgba(150, 10, 70, 0)");
    band.addColorStop(0.5, "rgba(150, 10, 70, 0.5)");
    band.addColorStop(0.72, "rgba(150, 10, 70, 0)");
    ctx.fillStyle = band;
    ctx.fillRect(0, H * 0.12, W, H * 0.7);
    const groove = ctx.createLinearGradient(0, H, 0, H * 0.55);
    groove.addColorStop(0, "rgba(200, 220, 110, 0.9)");
    groove.addColorStop(1, "rgba(200, 220, 110, 0)");
    ctx.fillStyle = groove;
    ctx.fillRect(W * 0.47, H * 0.45, W * 0.06, H * 0.55);

    // White, slightly uneven edges.
    for (const [from, to] of [
      [0, 0.26],
      [1, 0.74],
    ]) {
      const edge = ctx.createLinearGradient(W * from, 0, W * to, 0);
      edge.addColorStop(0, "rgba(255, 248, 251, 0.97)");
      edge.addColorStop(0.45, "rgba(255, 240, 246, 0.55)");
      edge.addColorStop(1, "rgba(255, 240, 246, 0)");
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.lineCap = "round";
    for (const vein of veins) {
      ctx.strokeStyle = `rgba(120, 8, 55, ${vein.alpha})`;
      ctx.lineWidth = 1.6;
      veinPath(ctx, vein);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(110, 6, 45, 0.95)";
    for (const spot of spots) spotPath(ctx, spot);
    ctx.fillStyle = "rgba(170, 20, 80, 0.8)";
    for (const bump of papillae) {
      ctx.beginPath();
      ctx.arc(W * bump.u, H * (1 - bump.v), bump.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // A fine grain, so the colour is never perfectly flat.
    const grain = ctx.getImageData(0, 0, W, H);
    for (let i = 0; i < grain.data.length; i += 4) {
      const n = (random() - 0.5) * 14;
      grain.data[i] += n;
      grain.data[i + 1] += n;
      grain.data[i + 2] += n;
    }
    ctx.putImageData(grain, 0, 0);
  });

  const bump = canvasTexture(
    W,
    H,
    (ctx) => {
      ctx.fillStyle = "#808080";
      ctx.fillRect(0, 0, W, H);
      // The midrib, a groove along the middle.
      const rib = ctx.createLinearGradient(W * 0.44, 0, W * 0.56, 0);
      rib.addColorStop(0, "rgba(40,40,40,0)");
      rib.addColorStop(0.5, "rgba(40,40,40,0.8)");
      rib.addColorStop(1, "rgba(40,40,40,0)");
      ctx.fillStyle = rib;
      ctx.fillRect(W * 0.44, H * 0.05, W * 0.12, H * 0.95);
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(60,60,60,0.7)";
      ctx.lineWidth = 2.5;
      for (const vein of veins) {
        veinPath(ctx, vein);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(210,210,210,0.9)";
      for (const spot of spots) spotPath(ctx, spot, 0.5);
      ctx.fillStyle = "#ffffff";
      for (const papilla of papillae) {
        ctx.beginPath();
        ctx.arc(W * papilla.u, H * (1 - papilla.v), papilla.r * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    false,
  );
  return { map, bump };
}

/** Green with a lighter midrib and parallel veins, for the leaf. */
function leafTexture() {
  return canvasTexture(256, 512, (ctx) => {
    const across = ctx.createLinearGradient(0, 0, 256, 0);
    across.addColorStop(0, "#2f5418");
    across.addColorStop(0.5, "#557f2c");
    across.addColorStop(1, "#2f5418");
    ctx.fillStyle = across;
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = "rgba(170, 200, 110, 0.35)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(128 + (i - 5) * 6, 512);
      ctx.quadraticCurveTo(128 + (i - 5) * 24, 256, 128 + (i - 5) * 4, 0);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(190, 215, 130, 0.8)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128, 512);
    ctx.lineTo(128, 0);
    ctx.stroke();
  });
}

/** Rust-brown, grainy with pollen, for the anthers. */
function pollenTexture() {
  const random = randomFrom(5);
  return canvasTexture(128, 64, (ctx) => {
    ctx.fillStyle = "#7c2c12";
    ctx.fillRect(0, 0, 128, 64);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = random() > 0.5 ? "rgba(196, 92, 34, 0.9)" : "rgba(70, 22, 8, 0.8)";
      ctx.fillRect(random() * 128, random() * 64, 1.5, 1.5);
    }
  });
}

/** A soft round dot for the floating pollen. */
function dotTexture() {
  return canvasTexture(64, 64, (ctx) => {
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(0.35, "rgba(255,255,255,0.45)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
  });
}

function petalGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const count = (petalSegmentsAcross + 1) * (petalSegmentsAlong + 1);
  const uvs = new Float32Array(count * 2);
  const indices: number[] = [];
  for (let j = 0; j <= petalSegmentsAlong; j++) {
    for (let i = 0; i <= petalSegmentsAcross; i++) {
      const k = j * (petalSegmentsAcross + 1) + i;
      uvs[k * 2] = i / petalSegmentsAcross;
      uvs[k * 2 + 1] = j / petalSegmentsAlong;
      if (i < petalSegmentsAcross && j < petalSegmentsAlong) {
        const c = k + petalSegmentsAcross + 1;
        indices.push(k, c, k + 1, k + 1, c, c + 1);
      }
    }
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * Bends a petal for an opening `bloom` between 0 (closed bud) and 1 (open, tips curling back).
 * Local frame: the petal grows along +x (outwards) and +y (up); z runs across it.
 */
function shapePetal(geometry: THREE.BufferGeometry, shape: PetalShape, bloom: number) {
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const base = lerp(1.5, shape.baseAngle, bloom);
  const tip = lerp(1.45, shape.tipAngle, bloom);
  const step = shape.length / petalSegmentsAlong;
  // Petals start just outside the centre, so their narrow bases don't fold into each other.
  let x = 0.06;
  let y = 0;
  for (let j = 0; j <= petalSegmentsAlong; j++) {
    const s = j / petalSegmentsAlong;
    const angle = lerp(base, tip, Math.pow(s, 1.5));
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    // Narrow at the base, widest near the middle, pointed at the tip, the margin a little wavy.
    const half =
      (shape.width * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.72)), 0.85) + 0.025 * (1 - s)) *
      (1 + 0.045 * Math.sin(s * 26 + shape.phase));
    // The petal turns slowly on itself towards the tip, more as it opens.
    const twist = shape.twist * s * s * bloom;
    const cos = Math.cos(twist);
    const sin = Math.sin(twist);
    for (let i = 0; i <= petalSegmentsAcross; i++) {
      const t = (i / petalSegmentsAcross) * 2 - 1;
      const across = t * half;
      // Edges lifted into a channel (less at the tip), a groove along the middle, waves on the margin.
      const lift =
        Math.min(1, s / 0.15) * shape.cup * half * t * t * (1 - 0.55 * s) -
        0.025 * Math.exp(-Math.pow(across / 0.04, 2)) * (1 - s) +
        0.035 * Math.sin(s * 38 + shape.phase + t * 2) * Math.pow(Math.abs(t), 3) * Math.sqrt(s) * bloom;
      const k = j * (petalSegmentsAcross + 1) + i;
      const along = lift * cos - across * sin;
      const side = across * cos + lift * sin;
      position.setXYZ(k, x + nx * along, y + ny * along, side);
    }
    x += Math.cos(angle) * step;
    y += Math.sin(angle) * step;
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}

/** Pollen drifting up around the flower. */
function addPollen(scene: THREE.Scene, keep: <T extends { dispose: () => void }>(thing: T) => T) {
  const pollenCount = 90;
  const pollenPositions = new Float32Array(pollenCount * 3);
  for (let i = 0; i < pollenCount; i++) {
    pollenPositions[i * 3] = (Math.random() - 0.5) * 5;
    pollenPositions[i * 3 + 1] = (Math.random() - 0.5) * 5;
    pollenPositions[i * 3 + 2] = (Math.random() - 0.5) * 3;
  }
  const pollenGeometry = keep(new THREE.BufferGeometry());
  pollenGeometry.setAttribute("position", new THREE.BufferAttribute(pollenPositions, 3));
  scene.add(
    new THREE.Points(
      pollenGeometry,
      keep(
        new THREE.PointsMaterial({
          map: keep(dotTexture()),
          color: 0xffc9a0,
          size: 0.06,
          transparent: true,
          opacity: 0.6,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    ),
  );
  return {
    draw(seconds: number) {
      if (!seconds) return;
      for (let i = 0; i < pollenCount; i++) {
        let y = pollenPositions[i * 3 + 1] + 0.004;
        if (y > 2.5) y = -2.5;
        pollenPositions[i * 3 + 1] = y;
      }
      pollenGeometry.getAttribute("position").needsUpdate = true;
    },
  };
}

export type LilyScene = { dispose: () => void };

/**
 * Draws the lily on the canvas. With `motion` it opens and turns slowly; without, it is drawn once, open.
 * With `christmas` it stands in the snow, with a ribbon on the stem (lily-christmas.ts).
 */
export function mountLily(canvas: HTMLCanvasElement, { motion, christmas = false }: { motion: boolean; christmas?: boolean }): LilyScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral keeps the pinks saturated (AgX washes them out).
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(thing: T) => {
    disposables.push(thing);
    return thing;
  };

  const scene = new THREE.Scene();
  // Soft light from all around, like a room: what keeps the petals from looking like plastic.
  const pmrem = keep(new THREE.PMREMGenerator(renderer));
  const room = new RoomEnvironment();
  scene.environment = keep(pmrem.fromScene(room, 0.04).texture);
  scene.environmentIntensity = 0.55;
  room.dispose();

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  const target = new THREE.Vector3(0, 0.2, 0);

  scene.add(new THREE.HemisphereLight(0xfff0f5, 0x2a1020, 0.35));
  const key = new THREE.DirectionalLight(christmas ? 0xf4f3ff : 0xfff3e6, 2);
  key.position.set(2, 4.5, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 12 });
  // At Christmas the flower also casts its shadow on the snow below.
  if (christmas) {
    Object.assign(key.shadow.camera, { left: -3, right: 3, top: 2.5, bottom: -4.5, far: 16 });
    key.shadow.mapSize.set(2048, 2048);
  }
  scene.add(key);
  const rim = new THREE.DirectionalLight(christmas ? 0x8fb4ff : 0xf07aa8, christmas ? 2.4 : 1.6);
  rim.position.set(-3, 1.5, -3);
  scene.add(rim);

  // The whole plant, tilted towards the viewer so the inside of the flower shows.
  const plant = new THREE.Group();
  plant.rotation.x = 0.42;
  scene.add(plant);

  const textures = petalTextures();
  keep(textures.map);
  keep(textures.bump);
  const petalMaterial = keep(
    new THREE.MeshPhysicalMaterial({
      map: textures.map,
      bumpMap: textures.bump,
      bumpScale: 2.5,
      side: THREE.DoubleSide,
      roughness: 0.68,
      specularIntensity: 0.3,
      sheen: 0.4,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color(0xffe3ee),
    }),
  );
  const snowDepth: SnowDepth = { value: 0 };
  if (christmas) takeSnow(petalMaterial, snowDepth, 1);
  const petals: { geometry: THREE.BufferGeometry; shape: PetalShape }[] = [];
  const random = randomFrom(3);
  for (let n = 0; n < 6; n++) {
    const outerRing = n % 2 === 0;
    const shape: PetalShape = {
      length: (outerRing ? 1.36 : 1.3) * (0.96 + random() * 0.08),
      width: (outerRing ? 0.3 : 0.38) * (0.94 + random() * 0.1),
      baseAngle: (outerRing ? 1.18 : 1.27) + (random() - 0.5) * 0.08,
      tipAngle: (outerRing ? -0.8 : -0.62) + (random() - 0.5) * 0.25,
      cup: outerRing ? 0.55 : 0.65,
      phase: random() * 6.28,
      twist: (random() - 0.5) * 0.7,
    };
    const geometry = keep(petalGeometry());
    const mesh = new THREE.Mesh(geometry, petalMaterial);
    mesh.rotation.y = (n * Math.PI) / 3 + 0.2 + (random() - 0.5) * 0.12;
    // Inner petals a little higher, so the two rings don't cut through each other.
    mesh.position.y = outerRing ? 0 : 0.03;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    plant.add(mesh);
    petals.push({ geometry, shape });
  }

  // The green base the petals grow from, hiding where they meet the stem.
  const throat = new THREE.Mesh(
    keep(new THREE.CylinderGeometry(0.11, 0.05, 0.22, 24)),
    keep(new THREE.MeshStandardMaterial({ color: 0x7c9c3e, roughness: 0.7 })),
  );
  throat.position.y = -0.04;
  plant.add(throat);

  // Six thin stamens with grainy rust anthers, and the pistil with its three-lobed tip.
  const filamentMaterial = keep(new THREE.MeshStandardMaterial({ color: 0xdfe6b4, roughness: 0.6 }));
  const antherMaterial = keep(new THREE.MeshStandardMaterial({ map: keep(pollenTexture()), roughness: 1 }));
  const stamens: THREE.Group[] = [];
  for (let n = 0; n < 6; n++) {
    const angle = (n * Math.PI) / 3 + 0.7 + (random() - 0.5) * 0.25;
    const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const height = 0.95 + random() * 0.14;
    const reach = 0.38 + random() * 0.1;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0.05, 0),
      new THREE.Vector3(out.x * 0.1, height * 0.62, out.z * 0.1),
      new THREE.Vector3(out.x * reach, height, out.z * reach),
    );
    const group = new THREE.Group();
    const filament = new THREE.Mesh(keep(new THREE.TubeGeometry(curve, 32, 0.0065, 6)), filamentMaterial);
    filament.castShadow = true;
    group.add(filament);
    const anther = new THREE.Mesh(keep(new THREE.CapsuleGeometry(0.02, 0.11, 6, 12)), antherMaterial);
    anther.position.copy(curve.getPoint(1));
    anther.position.y += 0.008;
    anther.rotation.set(0, -angle, Math.PI / 2 + (random() - 0.5) * 0.5);
    anther.castShadow = true;
    group.add(anther);
    plant.add(group);
    stamens.push(group);
  }
  const pistilCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0.05, 0),
    new THREE.Vector3(0.05, 0.7, 0.05),
    new THREE.Vector3(0.18, 1.2, 0.2),
  );
  const pistil = new THREE.Group();
  pistil.add(new THREE.Mesh(keep(new THREE.TubeGeometry(pistilCurve, 32, 0.011, 8)), filamentMaterial));
  const stigmaGeometry = keep(new THREE.SphereGeometry(0.025, 16, 12));
  const stigmaMaterial = keep(new THREE.MeshStandardMaterial({ color: 0x5e7030, roughness: 0.9 }));
  const tip = pistilCurve.getPoint(1);
  for (let lobe = 0; lobe < 3; lobe++) {
    const a = (lobe * Math.PI * 2) / 3;
    const mesh = new THREE.Mesh(stigmaGeometry, stigmaMaterial);
    mesh.position.set(tip.x + Math.cos(a) * 0.02, tip.y + 0.005, tip.z + Math.sin(a) * 0.02);
    pistil.add(mesh);
  }
  plant.add(pistil);

  // The stem going down out of the picture, with a leaf.
  const stemMaterial = keep(new THREE.MeshStandardMaterial({ color: 0x46702a, roughness: 0.65 }));
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.05, 0),
    new THREE.Vector3(0, -0.6, 0.05),
    new THREE.Vector3(0.08, -1.6, 0.1),
    new THREE.Vector3(0.18, -3.4, 0.05),
  ]);
  const stem = new THREE.Mesh(keep(new THREE.TubeGeometry(stemCurve, 48, 0.045, 12)), stemMaterial);
  stem.receiveShadow = true;
  plant.add(stem);
  const leafGeometry = keep(petalGeometry());
  shapePetal(leafGeometry, { length: 1.5, width: 0.12, baseAngle: 1.1, tipAngle: -0.2, cup: 0.6, phase: 1, twist: 0.4 }, 1);
  const leafMaterial = keep(new THREE.MeshStandardMaterial({ map: keep(leafTexture()), roughness: 0.6, side: THREE.DoubleSide }));
  if (christmas) takeSnow(leafMaterial, snowDepth, 1.1);
  const leaf = new THREE.Mesh(leafGeometry, leafMaterial);
  leaf.position.copy(stemCurve.getPoint(0.42));
  leaf.rotation.y = 2.4;
  leaf.scale.setScalar(0.8);
  leaf.castShadow = true;
  plant.add(leaf);

  // In the air: snow at Christmas, otherwise pollen drifting up in the light.
  const winter = christmas ? addWinter(scene, random, keep) : undefined;
  const air = winter ?? addPollen(scene, keep);
  if (christmas) {
    const bow = ribbonBow(keep);
    bow.position.copy(stemCurve.getPoint(0.5));
    bow.position.z += 0.06;
    plant.add(bow);
  }

  function setBloom(bloom: number) {
    for (const petal of petals) shapePetal(petal.geometry, petal.shape, bloom);
    // Stamens and pistil rise as the flower opens.
    const rise = Math.max(0.35, bloom);
    for (const stamen of stamens) stamen.scale.setScalar(rise);
    pistil.scale.setScalar(rise);
  }

  function resize() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Keep the whole flower (about 1.3 around the centre) in view, on a tall phone too.
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = 1.3 / Math.min(half, half * camera.aspect);
    camera.position.set(0, distance * 0.32, distance);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    winter?.fit(camera);
  }

  let lastBloom = -1;
  function draw(time: number) {
    const seconds = time / 1000;
    const bloom = motion ? easeOut(Math.min(1, Math.max(0, (seconds - 0.2) / 2.8))) : 1;
    // Once open, the petals keep their shape: no need to bend them again at every frame.
    if (bloom !== lastBloom) setBloom(bloom);
    lastBloom = bloom;
    plant.rotation.y = motion ? seconds * 0.28 : 0.6;
    plant.position.y = motion ? Math.sin(seconds * 0.9) * 0.04 : 0;
    // The snow settles little by little once the flower is open.
    if (christmas) snowDepth.value = motion ? Math.min(1, Math.max(0, (seconds - 2.5) / 9)) : 1;
    air.draw(seconds);
    renderer.render(scene, camera);
  }

  let frame = 0;
  let start = 0;
  const loop = (now: number) => {
    if (!start) start = now;
    draw(now - start);
    frame = requestAnimationFrame(loop);
  };

  const observer = new ResizeObserver(() => {
    resize();
    if (!motion) draw(0);
  });
  observer.observe(canvas);
  resize();
  if (motion) frame = requestAnimationFrame(loop);
  else draw(0);

  return {
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const thing of disposables) thing.dispose();
      renderer.dispose();
    },
  };
}
