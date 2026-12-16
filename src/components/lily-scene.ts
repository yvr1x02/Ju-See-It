import * as THREE from "three";

// A stargazer lily drawn with three.js, for the first opening of the app (first-visit-lily.tsx).
// Everything is made here in code: no model or image files. Loaded only when the lily is shown.

const petalSegmentsAcross = 20;
const petalSegmentsAlong = 44;

type PetalShape = {
  length: number;
  width: number;
  /** Angle from the horizontal at the base and at the tip, when fully open (radians). */
  baseAngle: number;
  tipAngle: number;
  cup: number;
};

const outer: PetalShape = { length: 1.35, width: 0.3, baseAngle: 1.2, tipAngle: -0.75, cup: 0.55 };
const inner: PetalShape = { length: 1.3, width: 0.38, baseAngle: 1.28, tipAngle: -0.6, cup: 0.65 };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Pink in the middle with a darker band, white edges, a green-yellow throat and crimson spots. */
function petalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  // v along the petal: base at the bottom of the canvas (uv y = 0), tip at the top.
  const along = ctx.createLinearGradient(0, 512, 0, 0);
  along.addColorStop(0, "#d9e486");
  along.addColorStop(0.12, "#f3a3c0");
  along.addColorStop(0.3, "#e8508a");
  along.addColorStop(0.75, "#ec6a98");
  along.addColorStop(1, "#f8cfe0");
  ctx.fillStyle = along;
  ctx.fillRect(0, 0, 256, 512);

  // The deeper band along the middle.
  const band = ctx.createLinearGradient(0, 0, 256, 0);
  band.addColorStop(0.3, "rgba(176, 16, 79, 0)");
  band.addColorStop(0.5, "rgba(176, 16, 79, 0.55)");
  band.addColorStop(0.7, "rgba(176, 16, 79, 0)");
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = band;
  ctx.fillRect(0, 60, 256, 380);
  ctx.globalAlpha = 1;

  // White edges.
  const edges = ctx.createLinearGradient(0, 0, 256, 0);
  edges.addColorStop(0, "rgba(255, 250, 252, 0.95)");
  edges.addColorStop(0.2, "rgba(255, 250, 252, 0)");
  edges.addColorStop(0.8, "rgba(255, 250, 252, 0)");
  edges.addColorStop(1, "rgba(255, 250, 252, 0.95)");
  ctx.fillStyle = edges;
  ctx.fillRect(0, 0, 256, 512);

  // Spots, thicker near the throat. A fixed sequence, so the lily is always the same.
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.fillStyle = "#7a0a35";
  for (let i = 0; i < 70; i++) {
    const v = 0.1 + Math.pow(random(), 1.6) * 0.5;
    const u = 0.5 + (random() - 0.5) * (0.55 - v * 0.3);
    const r = 2 + random() * 4.5 * (1 - v);
    ctx.beginPath();
    ctx.ellipse(u * 256, 512 - v * 512, r * 0.8, r * 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A soft round dot for the floating pollen. */
function dotTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.35, "rgba(255,255,255,0.45)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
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
        const a = k;
        const b = k + 1;
        const c = k + petalSegmentsAcross + 1;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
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
    // Narrow at the base, widest near the middle, pointed at the tip.
    const half = shape.width * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.72)), 0.85) + 0.025 * (1 - s);
    for (let i = 0; i <= petalSegmentsAcross; i++) {
      const t = (i / petalSegmentsAcross) * 2 - 1;
      const across = t * half;
      // Edges lifted into a channel (less at the tip), a groove along the middle, a light ruffle.
      const lift =
        Math.min(1, s / 0.15) * shape.cup * half * t * t * (1 - 0.55 * s) -
        0.025 * Math.exp(-Math.pow(across / 0.04, 2)) * (1 - s) +
        0.018 * Math.sin(s * 34 + t * 3) * Math.pow(Math.abs(t), 4) * s;
      const k = j * (petalSegmentsAcross + 1) + i;
      position.setXYZ(k, x + nx * lift, y + ny * lift, across);
    }
    x += Math.cos(angle) * step;
    y += Math.sin(angle) * step;
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}

type Stamen = { mesh: THREE.Group; out: THREE.Vector3; height: number };

export type LilyScene = { dispose: () => void };

/** Draws the lily on the canvas. With `motion` it opens and turns slowly; without, it is drawn once, open. */
export function mountLily(canvas: HTMLCanvasElement, { motion }: { motion: boolean }): LilyScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  const target = new THREE.Vector3(0, 0.2, 0);

  scene.add(new THREE.HemisphereLight(0xffe8f1, 0x2a1020, 1.1));
  const key = new THREE.DirectionalLight(0xfff1e0, 2.2);
  key.position.set(2.5, 4, 3.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xee5a92, 2.4);
  rim.position.set(-3, 1.5, -3);
  scene.add(rim);
  const fill = new THREE.PointLight(0xffc6dc, 6, 6);
  fill.position.set(0, 1.6, 1.2);
  scene.add(fill);

  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(thing: T) => {
    disposables.push(thing);
    return thing;
  };

  // The whole plant, tilted towards the viewer so the inside of the flower shows.
  const plant = new THREE.Group();
  plant.rotation.x = 0.42;
  scene.add(plant);

  const petalMaterial = keep(
    new THREE.MeshPhysicalMaterial({
      map: keep(petalTexture()),
      side: THREE.DoubleSide,
      roughness: 0.5,
      sheen: 0.8,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(0xffd6e6),
      // A faint glow of its own: the backs of the petals, turned away from the lights, stay pink.
      emissive: new THREE.Color(0x5a1030),
      emissiveIntensity: 0.35,
    }),
  );
  const petals: { geometry: THREE.BufferGeometry; shape: PetalShape }[] = [];
  for (let n = 0; n < 6; n++) {
    const shape = n % 2 === 0 ? outer : inner;
    const geometry = keep(petalGeometry());
    const mesh = new THREE.Mesh(geometry, petalMaterial);
    mesh.rotation.y = (n * Math.PI) / 3 + 0.2;
    // Inner petals a little higher, so the two rings don't cut through each other.
    mesh.position.y = n % 2 === 0 ? 0 : 0.03;
    plant.add(mesh);
    petals.push({ geometry, shape });
  }

  // The green base the petals grow from, hiding where they meet the stem.
  const throat = new THREE.Mesh(
    keep(new THREE.CylinderGeometry(0.11, 0.05, 0.22, 24)),
    keep(new THREE.MeshStandardMaterial({ color: 0x7c9c3e, roughness: 0.6 })),
  );
  throat.position.y = -0.04;
  plant.add(throat);

  // Six stamens with rust anthers, and the pistil with its three-lobed tip.
  const filamentMaterial = keep(new THREE.MeshStandardMaterial({ color: 0xd8e2a0, roughness: 0.5 }));
  const antherMaterial = keep(new THREE.MeshStandardMaterial({ color: 0x8a3216, roughness: 0.85 }));
  const stamens: Stamen[] = [];
  for (let n = 0; n < 6; n++) {
    const angle = (n * Math.PI) / 3 + 0.7;
    const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const height = 0.95 + (n % 3) * 0.06;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0.05, 0),
      new THREE.Vector3(out.x * 0.12, height * 0.6, out.z * 0.12),
      new THREE.Vector3(out.x * 0.42, height, out.z * 0.42),
    );
    const group = new THREE.Group();
    group.add(new THREE.Mesh(keep(new THREE.TubeGeometry(curve, 24, 0.011, 6)), filamentMaterial));
    const anther = new THREE.Mesh(keep(new THREE.CapsuleGeometry(0.03, 0.14, 4, 10)), antherMaterial);
    anther.position.copy(curve.getPoint(1));
    anther.position.y += 0.01;
    anther.rotation.set(0, -angle, Math.PI / 2);
    group.add(anther);
    plant.add(group);
    stamens.push({ mesh: group, out, height });
  }
  const pistilCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0.05, 0),
    new THREE.Vector3(0.05, 0.7, 0.05),
    new THREE.Vector3(0.18, 1.18, 0.2),
  );
  const pistil = new THREE.Group();
  pistil.add(new THREE.Mesh(keep(new THREE.TubeGeometry(pistilCurve, 24, 0.016, 8)), filamentMaterial));
  const stigma = new THREE.Mesh(
    keep(new THREE.IcosahedronGeometry(0.05, 2)),
    keep(new THREE.MeshStandardMaterial({ color: 0x5a6e2a, roughness: 0.7 })),
  );
  stigma.position.copy(pistilCurve.getPoint(1));
  stigma.scale.set(1, 0.7, 1);
  pistil.add(stigma);
  plant.add(pistil);

  // The stem going down out of the picture, with a leaf.
  const greenMaterial = keep(
    new THREE.MeshStandardMaterial({
      color: 0x4f7a2e,
      roughness: 0.55,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0x14240a),
    }),
  );
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.05, 0),
    new THREE.Vector3(0, -0.6, 0.05),
    new THREE.Vector3(0.08, -1.6, 0.1),
    new THREE.Vector3(0.18, -3.4, 0.05),
  ]);
  plant.add(new THREE.Mesh(keep(new THREE.TubeGeometry(stemCurve, 40, 0.045, 10)), greenMaterial));
  const leafGeometry = keep(petalGeometry());
  shapePetal(leafGeometry, { length: 1.5, width: 0.12, baseAngle: 1.1, tipAngle: -0.2, cup: 0.6 }, 1);
  const leaf = new THREE.Mesh(leafGeometry, greenMaterial);
  leaf.position.copy(stemCurve.getPoint(0.42));
  leaf.rotation.y = 2.4;
  leaf.scale.setScalar(0.8);
  plant.add(leaf);

  // Pollen drifting up in the light.
  const pollenCount = 90;
  const pollenPositions = new Float32Array(pollenCount * 3);
  for (let i = 0; i < pollenCount; i++) {
    pollenPositions[i * 3] = (Math.random() - 0.5) * 5;
    pollenPositions[i * 3 + 1] = (Math.random() - 0.5) * 5;
    pollenPositions[i * 3 + 2] = (Math.random() - 0.5) * 3;
  }
  const pollenGeometry = keep(new THREE.BufferGeometry());
  pollenGeometry.setAttribute("position", new THREE.BufferAttribute(pollenPositions, 3));
  const pollen = new THREE.Points(
    pollenGeometry,
    keep(
      new THREE.PointsMaterial({
        map: keep(dotTexture()),
        color: 0xffc9a0,
        size: 0.07,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
  );
  scene.add(pollen);

  function setBloom(bloom: number) {
    for (const petal of petals) shapePetal(petal.geometry, petal.shape, bloom);
    // Stamens and pistil rise as the flower opens.
    const rise = Math.max(0.35, bloom);
    for (const stamen of stamens) stamen.mesh.scale.set(rise, rise, rise);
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
  }

  function draw(time: number) {
    const seconds = time / 1000;
    const bloom = motion ? easeOut(Math.min(1, Math.max(0, (seconds - 0.2) / 2.8))) : 1;
    setBloom(bloom);
    plant.rotation.y = motion ? seconds * 0.28 : 0.6;
    plant.position.y = motion ? Math.sin(seconds * 0.9) * 0.04 : 0;
    if (motion) {
      for (let i = 0; i < pollenCount; i++) {
        let y = pollenPositions[i * 3 + 1] + 0.004;
        if (y > 2.5) y = -2.5;
        pollenPositions[i * 3 + 1] = y;
      }
      pollenGeometry.getAttribute("position").needsUpdate = true;
    }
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
