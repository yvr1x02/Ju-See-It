import * as THREE from "three";

// What dresses the lily for Christmas (lily-scene.ts): snow falling and settling on the petals, a red ribbon on
// the stem, a snowy ground and blurred fairy lights behind. All in code, like the flower.

type Keep = <T extends { dispose: () => void }>(thing: T) => T;
type Random = () => number;

/** How deep the settled snow is, from 0 (none) to 1: one value shared by every material that takes snow. */
export type SnowDepth = { value: number };

/**
 * Lets snow settle on a material, on the parts that look up. It is measured on the plant and not on the view, so
 * the snow stays where it fell while the flower turns.
 */
export function takeSnow(material: THREE.MeshStandardMaterial, depth: SnowDepth, amount: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.snowDepth = depth;
    shader.uniforms.snowAmount = { value: amount };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSnowPosition;\nvarying float vSnowUp;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSnowPosition = position;\nvSnowUp = normal.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float snowDepth;
uniform float snowAmount;
varying vec3 vSnowPosition;
varying float vSnowUp;
float snowHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float snowNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(snowHash(i), snowHash(i + vec3(1, 0, 0)), f.x), mix(snowHash(i + vec3(0, 1, 0)), snowHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(snowHash(i + vec3(0, 0, 1)), snowHash(i + vec3(1, 0, 1)), f.x), mix(snowHash(i + vec3(0, 1, 1)), snowHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}`,
      )
      // After the normals and before the light: the colour is still ours to change.
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
float snowUp = vSnowUp * (gl_FrontFacing ? 1.0 : -1.0);
float snowGrain = snowNoise(vSnowPosition * 6.0) * 0.55 + snowNoise(vSnowPosition * 21.0) * 0.27 + snowNoise(vSnowPosition * 85.0) * 0.18;
// More on the curled tips, where it can rest, than in the throat.
float snowRest = 0.55 * snowUp + 0.75 * smoothstep(0.55, 1.35, length(vSnowPosition.xz)) + snowGrain;
float snowLine = 2.1 - snowAmount * snowDepth;
float snow = smoothstep(snowLine, snowLine + 0.34, snowRest) * smoothstep(0.0, 0.3, snowUp) * smoothstep(0.0, 0.15, snowDepth);
// Its edge has a little thickness: it bends the light.
float snowPixel = max(length(dFdx(vViewPosition)), 0.0005);
normal = normalize(normal - clamp(vec3(dFdx(snow), dFdy(snow), 0.0) / snowPixel * 0.035, -0.7, 0.7));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), snow * 0.96);
roughnessFactor = mix(roughnessFactor, 0.95, snow);`,
      );
  };
}

function dot(draw: (glow: CanvasGradient) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  draw(glow);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/** A strip of ribbon along a curve; `width` and `across` say how wide it is and which way it faces at each point. */
function ribbonGeometry(curve: THREE.Curve<THREE.Vector3>, width: (s: number) => number, across: (s: number) => THREE.Vector3) {
  const steps = 48;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const centre = curve.getPoint(s);
    const side = across(s).normalize().multiplyScalar(width(s) / 2);
    positions.push(...centre.clone().sub(side).toArray(), ...centre.clone().add(side).toArray());
    if (i < steps) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A red velvet bow: two loops, two tails and the knot. */
export function ribbonBow(keep: Keep): THREE.Group {
  const bow = new THREE.Group();
  const velvet = keep(
    new THREE.MeshPhysicalMaterial({
      color: 0xb3122e,
      roughness: 0.75,
      sheen: 1,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(0xff8a94),
      side: THREE.DoubleSide,
    }),
  );
  const add = (geometry: THREE.BufferGeometry) => {
    const mesh = new THREE.Mesh(keep(geometry), velvet);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    bow.add(mesh);
    return mesh;
  };
  for (const side of [-1, 1]) {
    const loop = new THREE.CatmullRomCurve3(
      [
        [0, 0, 0],
        [0.16, 0.05, 0.1],
        [0.34, 0.09, 0.08],
        [0.4, 0.09, 0],
        [0.32, 0.07, -0.07],
        [0.15, 0.03, -0.05],
        [0, 0, 0],
      ].map(([x, y, z]) => new THREE.Vector3(x * side, y, z)),
    );
    add(
      ribbonGeometry(
        loop,
        (s) => 0.05 + 0.15 * Math.pow(Math.sin(Math.PI * s), 0.8),
        () => new THREE.Vector3(-0.25 * side, 1, 0),
      ),
    );
    const tail = new THREE.CatmullRomCurve3(
      [
        [0, 0, 0.02],
        [0.08, -0.16, 0.07],
        [0.13, -0.34, 0.03],
        [0.22, side > 0 ? -0.55 : -0.48, 0.07],
      ].map(([x, y, z]) => new THREE.Vector3(x * side, y, z)),
    );
    add(
      ribbonGeometry(
        tail,
        (s) => 0.05 + 0.07 * Math.min(1, s * 3),
        (s) => new THREE.Vector3(1, 0.3 * side, 0.5 * Math.sin(s * 5)),
      ),
    );
  }
  const knot = add(new THREE.SphereGeometry(0.06, 20, 16));
  knot.scale.set(0.9, 1.05, 0.8);
  knot.position.z = 0.03;
  return bow;
}



/** Snow in the air, the snowy ground and the fairy lights, added to the scene. `draw` moves them. */
export function addWinter(scene: THREE.Scene, random: Random, keep: Keep) {
  // Two veils of snow: many small flakes around the flower, a few large and blurred ones close to the eye.
  const flake = keep(
    dot((glow) => {
      glow.addColorStop(0, "rgba(255,255,255,1)");
      glow.addColorStop(0.4, "rgba(255,255,255,0.75)");
      glow.addColorStop(1, "rgba(255,255,255,0)");
    }),
  );
  const height = 8;
  const veils = [
    { count: 460, size: 0.08, opacity: 0.95, near: -3.5, far: 2, speed: 0.34 },
    { count: 40, size: 0.2, opacity: 0.4, near: 2, far: 3.6, speed: 0.55 },
  ].map(({ count, size, opacity, near, far, speed }) => {
    const flakes = Array.from({ length: count }, () => ({
      x: (random() - 0.5) * 9,
      y: random() * height,
      z: near + random() * (far - near),
      speed: speed * (0.7 + random() * 0.6),
      sway: 0.05 + random() * 0.14,
      phase: random() * 6.28,
    }));
    const geometry = keep(new THREE.BufferGeometry());
    const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    geometry.setAttribute("position", position);
    const material = keep(
      new THREE.PointsMaterial({ map: flake, color: 0xeaf1ff, size, transparent: true, opacity, depthWrite: false }),
    );
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);
    return { flakes, position };
  });

  // The ground: night snow, lit around the stem and lost in the dark further away,
  // gathered in a soft heap at the foot of the stem.
  const groundGeometry = keep(new THREE.PlaneGeometry(14, 9, 160, 110));
  groundGeometry.rotateX(-Math.PI / 2);
  const ground = groundGeometry.getAttribute("position");
  const shades: number[] = [];
  const lit = new THREE.Color(0x9db0e2);
  const bright = new THREE.Color(0xf0f4ff);
  const dark = new THREE.Color(0x1d2350);
  for (let i = 0; i < ground.count; i++) {
    const x = ground.getX(i);
    const z = ground.getZ(i);
    const far = Math.hypot(x * 1.1, z * 0.75);
    const drift = 0.2 * Math.exp(-(x * x + z * z) / 1.6);
    const heap = Math.exp(-(x * x * 0.7 + Math.pow(z - 0.22, 2)) / 0.13);
    ground.setY(i, drift + 0.34 * heap + 0.07 * Math.sin(x * 1.7 + 1) * Math.cos(z * 1.3) + 0.015 * Math.sin(x * 7 + z * 4) + 0.012 * random());
    shades.push(...dark.clone().lerp(lit, Math.exp(-(far * far) / 3.2)).lerp(bright, 0.75 * heap).toArray());
  }
  groundGeometry.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  groundGeometry.computeVertexNormals();
  const snowfield = new THREE.Mesh(groundGeometry, keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
  snowfield.position.set(0, -2.85, -1.2);
  snowfield.receiveShadow = true;
  scene.add(snowfield);

  // Fairy lights far behind, out of focus.
  const bokeh = keep(
    dot((glow) => {
      glow.addColorStop(0, "rgba(255,255,255,0.55)");
      glow.addColorStop(0.78, "rgba(255,255,255,0.7)");
      glow.addColorStop(0.9, "rgba(255,255,255,0.35)");
      glow.addColorStop(1, "rgba(255,255,255,0)");
    }),
  );
  const palette = [0xffb45c, 0xffcf8a, 0xe0364f, 0x5fae62, 0xffb45c].map((hex) => new THREE.Color(hex));
  const lights = Array.from({ length: 64 }, (_, i) => ({ color: palette[i % palette.length], phase: random() * 6.28 }));
  const lightsGeometry = keep(new THREE.BufferGeometry());
  // Two strings hanging in a curve, one above the other.
  lightsGeometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      lights.flatMap((_, i) => {
        const row = i % 2;
        const x = (Math.floor(i / 2) / 31 - 0.5) * 13 + (random() - 0.5) * 0.35;
        const sag = Math.cos(x * 1.1 + row * 2) * 0.35;
        return [x, row * 0.75 - sag + (random() - 0.5) * 0.2, -row * 0.6];
      }),
      3,
    ),
  );
  const lightColors = new THREE.BufferAttribute(new Float32Array(lights.length * 3), 3);
  lightsGeometry.setAttribute("color", lightColors);
  const garland = new THREE.Points(
    lightsGeometry,
    keep(
      new THREE.PointsMaterial({
        map: bokeh,
        size: 0.5,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
  );
  garland.position.z = -4;
  scene.add(garland);

  return {
    /** Hangs the lights near the top of the picture, whatever the shape of the screen. */
    fit(camera: THREE.PerspectiveCamera) {
      camera.updateMatrixWorld();
      const ray = new THREE.Vector3(0, 0.8, 0.5).unproject(camera).sub(camera.position);
      garland.position.y = camera.position.y + (ray.y / ray.z) * (garland.position.z - camera.position.z);
    },
    draw(seconds: number) {
      for (const { flakes, position } of veils) {
        flakes.forEach((f, i) => {
          const y = (((f.y - f.speed * seconds) % height) + height) % height;
          position.setXYZ(i, f.x + Math.sin(seconds * 0.8 + f.phase) * f.sway, y - height / 2, f.z);
        });
        position.needsUpdate = true;
      }
      lights.forEach(({ color, phase }, i) => {
        const glow = 0.55 + 0.45 * Math.sin(seconds * 1.1 + phase);
        lightColors.setXYZ(i, color.r * glow, color.g * glow, color.b * glow);
      });
      lightColors.needsUpdate = true;
    },
  };
}
