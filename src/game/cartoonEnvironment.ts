import * as THREE from 'three';

export interface BaseplateTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  dispose: () => void;
}

export interface ArchitecturalTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates a vibrant, stylized outdoor sky + warm sun + navy arena ground-bounce
 * environment map via PMREMGenerator so metallic armor, shields, and satin surfaces
 * reflect bright cerulean sky and warm sun highlights rather than flat indoor grey.
 */
export function createCartoonSkyEnvironment(
  renderer: THREE.WebGLRenderer,
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();

  // Gradient sky sphere inside PMREM capture
  const skyGeo = new THREE.SphereGeometry(20, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(46, 28, -110).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float y = d.y;

        vec3 zenith = vec3(0.24, 0.52, 0.90);
        vec3 midSky = vec3(0.46, 0.74, 0.98);
        vec3 horizon = vec3(0.78, 0.90, 1.00);
        vec3 groundRim = vec3(0.16, 0.27, 0.48);
        vec3 groundDeep = vec3(0.08, 0.14, 0.27);

        vec3 col;
        if (y >= 0.0) {
          float t1 = smoothstep(0.0, 0.35, y);
          float t2 = smoothstep(0.30, 0.92, y);
          col = mix(horizon, midSky, t1);
          col = mix(col, zenith, t2);
        } else {
          float g = smoothstep(0.0, -0.55, y);
          col = mix(groundRim, groundDeep, g);
        }

        // Softened sun specular source for crisp metallic glints without white clipping
        float sunDot = max(dot(d, uSunDir), 0.0);
        col += vec3(1.0, 0.92, 0.74) * pow(sunDot, 10.0) * 0.52;
        col += vec3(1.0, 0.98, 0.90) * pow(sunDot, 96.0) * 2.2;

        // Subtle cool sky fill panel opposite the sun for hero rim reflections
        vec3 fillDir = normalize(vec3(-0.6, 0.35, 0.72));
        float fillDot = max(dot(d, fillDir), 0.0);
        col += vec3(0.55, 0.80, 1.0) * pow(fillDot, 5.0) * 0.42;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  envScene.add(skyMesh);

  // Soft studio-outdoor bright key bounce boxes so flat reflective armor catches crisp shapes
  const cloudCardMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff });
  const cardGeo = new THREE.PlaneGeometry(8, 3.2);
  const card1 = new THREE.Mesh(cardGeo, cloudCardMat);
  card1.position.set(8, 7, -10);
  card1.lookAt(0, 0, 0);
  const card2 = new THREE.Mesh(cardGeo, cloudCardMat);
  card2.position.set(-10, 6, 6);
  card2.lookAt(0, 0, 0);
  envScene.add(card1, card2);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromScene(envScene, 0.03);

  skyGeo.dispose();
  skyMat.dispose();
  cardGeo.dispose();
  cloudCardMat.dispose();
  pmrem.dispose();

  return rt;
}

/**
 * Custom stylized atmospheric sky dome shader featuring multi-band cerulean gradients,
 * warm Mie sun halo, subtle drifting high-altitude cirrus wisps, and seamless horizon mist.
 */
export function createStylizedSkyDomeMaterial(
  sunDir: THREE.Vector3,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uTime: { value: 0 },
      uHorizonColor: { value: new THREE.Color(0xc2e0fa) },
      uRitualRed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform vec3 uHorizonColor;
      uniform float uRitualRed;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p * 2.03 + vec2(13.1, 7.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float y = d.y;
        float rMix = clamp(uRitualRed, 0.0, 1.0);

        // Vibrant stylized cartoon sky gradient (shifts to dark crimson during Supreme Ritual)
        vec3 zenithCol = mix(vec3(0.20, 0.45, 0.82), vec3(0.09, 0.01, 0.025), rMix);
        vec3 upperMidCol = mix(vec3(0.36, 0.65, 0.93), vec3(0.26, 0.02, 0.055), rMix);
        vec3 lowerSkyCol = mix(vec3(0.60, 0.81, 0.98), vec3(0.42, 0.035, 0.075), rMix);
        vec3 horizonCol = uHorizonColor;
        vec3 nadirCol = mix(vec3(0.18, 0.28, 0.46), vec3(0.07, 0.008, 0.02), rMix);

        float upperT = smoothstep(0.12, 0.72, max(y, 0.0));
        float midT = smoothstep(0.0, 0.22, max(y, 0.0));
        // Subtle stylized sky banding for cohesive pixel-art atmosphere
        float qMid = floor(midT * 8.0 + 0.5) / 8.0;
        float qUpper = floor(upperT * 8.0 + 0.5) / 8.0;
        vec3 sky = mix(horizonCol, lowerSkyCol, smoothstep(0.0, 0.09, max(y, 0.0)));
        sky = mix(sky, upperMidCol, mix(midT, qMid, 0.45));
        sky = mix(sky, zenithCol, mix(upperT, qUpper, 0.45));

        // Below horizon smooth atmospheric plunge
        float belowT = smoothstep(0.0, -0.45, y);
        sky = mix(sky, nadirCol, belowT);

        // Warm Mie forward-scattering around sun direction
        float sunCos = max(dot(d, uSunDir), 0.0);
        float wideMie = pow(sunCos, 3.0) * 0.24;
        float tightMie = pow(sunCos, 18.0) * 0.34;
        vec3 warmSunTint = mix(vec3(1.0, 0.90, 0.72), vec3(1.0, 0.22, 0.20), rMix);
        sky = mix(sky, sky + warmSunTint * (wideMie + tightMie), smoothstep(-0.08, 0.25, y));

        // Crisp quantized pixel-art cirrus bands on upper dome
        if (y > 0.04) {
          vec2 skyUv = floor((d.xz / (y + 0.24)) * 28.0) / 28.0;
          vec2 wind1 = vec2(uTime * 0.012, uTime * 0.003);
          vec2 wind2 = vec2(uTime * 0.007, -uTime * 0.002);
          float wispA = fbm(skyUv * 1.15 + wind1);
          float wispB = fbm(skyUv * 2.3 - wind2 + vec2(4.2, 1.9));
          float cirrusRaw = smoothstep(0.52, 0.80, wispA * 0.68 + wispB * 0.32);
          float cirrus = floor(cirrusRaw * 3.0 + 0.25) / 3.0;
          float altMask = smoothstep(0.05, 0.24, y) * (1.0 - smoothstep(0.72, 0.98, y));
          vec3 cirrusBase = mix(vec3(0.92, 0.96, 1.0), vec3(0.55, 0.09, 0.13), rMix);
          vec3 cirrusSun = mix(vec3(1.0, 0.96, 0.86), vec3(0.92, 0.24, 0.28), rMix);
          vec3 cirrusCol = mix(cirrusBase, cirrusSun, pow(sunCos, 4.0));
          sky = mix(sky, cirrusCol, cirrus * altMask * 0.3);
        }

        // Clean horizon mist band blending seamlessly into Three.Fog
        float horizonBand = exp(-abs(y) * 14.0);
        vec3 horizonGlow = mix(vec3(0.95, 0.93, 0.88), vec3(0.68, 0.08, 0.14), rMix);
        vec3 sunHorizon = mix(horizonCol, horizonGlow, pow(sunCos, 4.0) * 0.35);
        sky = mix(sky, sunHorizon, horizonBand * 0.55);

        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Upgraded stylized cartoon PBR texture set for the iconic dark-blue square baseplate.
 * Preserves the crisp white grid lines and #182848 dark-blue palette while adding
 * subtle tile bevel normals, satin tile-center roughness contrast, and intersection ticks.
 */
export function createBaseplateSurfaceTextures(
  maxAnisotropy: number,
  repeatCount = 108,
): BaseplateTextureSet {
  const size = 32;

  // 1. Pixel-Art Albedo Map (sRGB)
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  aCtx.imageSmoothingEnabled = false;

  // Stepped pixel baseplate tile with subtle top-left highlight & bottom-right recess
  aCtx.fillStyle = '#182848';
  aCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = '#1D3158';
  aCtx.fillRect(2, 2, size - 4, size - 4);
  aCtx.fillStyle = '#213763';
  aCtx.fillRect(4, 4, size - 8, 2);
  aCtx.fillRect(4, 4, 2, size - 8);
  // Subtle pixel tile micro-dither accents
  aCtx.fillStyle = '#192B4D';
  aCtx.fillRect(10, 10, 4, 4);
  aCtx.fillRect(18, 18, 4, 4);
  aCtx.fillRect(10, 20, 2, 2);
  aCtx.fillRect(20, 10, 2, 2);

  // Crisp 1-pixel square grid border + bright corner intersection crosses
  aCtx.fillStyle = 'rgba(232, 242, 255, 0.44)';
  aCtx.fillRect(0, 0, size, 1);
  aCtx.fillRect(0, 0, 1, size);
  aCtx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  aCtx.fillRect(0, 0, 3, 1);
  aCtx.fillRect(0, 0, 1, 3);
  aCtx.fillRect(size - 2, 0, 2, 1);
  aCtx.fillRect(0, size - 2, 1, 2);

  // 2. Roughness Map (linear) — stepped satin pixel tile interior, matte grout
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.imageSmoothingEnabled = false;
  rCtx.fillStyle = 'rgb(142, 142, 142)';
  rCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(126, 126, 126)';
  rCtx.fillRect(3, 3, size - 6, size - 6);
  rCtx.fillStyle = 'rgb(138, 138, 138)';
  rCtx.fillRect(10, 10, 12, 12);
  rCtx.fillStyle = 'rgb(225, 225, 225)';
  rCtx.fillRect(0, 0, size, 1);
  rCtx.fillRect(0, 0, 1, size);

  // 3. Normal Map (linear) — crisp pixel bevel slope along grid edges
  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext('2d')!;
  nCtx.imageSmoothingEnabled = false;
  nCtx.fillStyle = 'rgb(128, 128, 255)';
  nCtx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128, 162, 248)';
  nCtx.fillRect(1, 1, size - 2, 2);
  nCtx.fillStyle = 'rgb(128, 94, 248)';
  nCtx.fillRect(1, size - 2, size - 2, 2);
  nCtx.fillStyle = 'rgb(94, 128, 248)';
  nCtx.fillRect(1, 1, 2, size - 2);
  nCtx.fillStyle = 'rgb(162, 128, 248)';
  nCtx.fillRect(size - 2, 1, 2, size - 2);

  const configure = (tex: THREE.CanvasTexture, isSrgb: boolean) => {
    if (isSrgb) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatCount, repeatCount);
    if (maxAnisotropy > 0) {
      tex.anisotropy = maxAnisotropy;
    }
    tex.needsUpdate = true;
    return tex;
  };

  const map = configure(new THREE.CanvasTexture(albedoCanvas), true);
  const roughnessMap = configure(new THREE.CanvasTexture(roughCanvas), false);
  const normalMap = configure(new THREE.CanvasTexture(normCanvas), false);

  return {
    map,
    roughnessMap,
    normalMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      normalMap.dispose();
    },
  };
}

/**
 * Generates clean stylized cartoon architectural panel textures (albedo, roughness, AO, normal)
 * for pillars, perimeter walls, elevated platforms, and cover blocks.
 */
export function createArchitecturalPanelTextures(
  maxAnisotropy: number,
  baseHex: string,
  trimHex: string,
  repeatX = 1,
  repeatY = 1,
): ArchitecturalTextureSet {
  const size = 32;

  // 1. Pixel-Art Architectural Panel Albedo
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  aCtx.imageSmoothingEnabled = false;

  const baseCol = new THREE.Color(baseHex);
  const trimCol = new THREE.Color(trimHex);
  const lightCol = baseCol.clone().lerp(new THREE.Color('#ffffff'), 0.16);
  const darkCol = baseCol.clone().multiplyScalar(0.72);

  aCtx.fillStyle = `#${baseCol.getHexString()}`;
  aCtx.fillRect(0, 0, size, size);
  // Stepped pixel sun/shadow bands
  aCtx.fillStyle = `#${lightCol.getHexString()}`;
  aCtx.fillRect(0, 0, size, 5);
  aCtx.fillStyle = `#${darkCol.getHexString()}`;
  aCtx.fillRect(0, size - 5, size, 5);

  // Pixel panel border + crisp trim
  aCtx.fillStyle = `#${trimCol.getHexString()}`;
  aCtx.fillRect(2, 2, size - 4, 1);
  aCtx.fillRect(2, size - 3, size - 4, 1);
  aCtx.fillRect(2, 2, 1, size - 4);
  aCtx.fillRect(size - 3, 2, 1, size - 4);

  // Crisp pixel inner highlight & masonry cross-seam
  aCtx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  aCtx.fillRect(3, 3, size - 6, 1);
  aCtx.fillStyle = 'rgba(5, 10, 24, 0.28)';
  aCtx.fillRect(0, 15, size, 2);
  aCtx.fillRect(15, 3, 2, size - 6);

  // Pixel corner rivets
  aCtx.fillStyle = 'rgba(220, 236, 255, 0.34)';
  for (const [rx, ry] of [
    [4, 4],
    [size - 5, 4],
    [4, size - 5],
    [size - 5, size - 5],
  ]) {
    aCtx.fillRect(rx, ry, 1, 1);
  }

  // 2. Roughness
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.imageSmoothingEnabled = false;
  rCtx.fillStyle = 'rgb(168, 168, 168)';
  rCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(112, 112, 112)';
  rCtx.fillRect(2, 2, size - 4, 1);
  rCtx.fillRect(2, size - 3, size - 4, 1);
  rCtx.fillStyle = 'rgb(218, 218, 218)';
  rCtx.fillRect(0, 15, size, 2);

  // 3. Ambient Occlusion (stepped vertical + seam crevice AO)
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = size;
  aoCanvas.height = size;
  const aoCtx = aoCanvas.getContext('2d')!;
  aoCtx.imageSmoothingEnabled = false;
  aoCtx.fillStyle = 'rgb(252, 252, 252)';
  aoCtx.fillRect(0, 0, size, size);
  aoCtx.fillStyle = 'rgb(220, 220, 220)';
  aoCtx.fillRect(0, 0, size, 4);
  aoCtx.fillStyle = 'rgb(155, 155, 155)';
  aoCtx.fillRect(0, size - 5, size, 5);
  aoCtx.fillStyle = 'rgb(198, 198, 198)';
  aoCtx.fillRect(0, 15, size, 2);

  // 4. Normal map (crisp pixel panel bevel)
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;
  nCtx.imageSmoothingEnabled = false;
  nCtx.fillStyle = 'rgb(128, 128, 255)';
  nCtx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128, 160, 248)';
  nCtx.fillRect(2, 2, size - 4, 1);
  nCtx.fillStyle = 'rgb(128, 96, 248)';
  nCtx.fillRect(2, size - 3, size - 4, 1);
  nCtx.fillStyle = 'rgb(96, 128, 248)';
  nCtx.fillRect(2, 2, 1, size - 4);
  nCtx.fillStyle = 'rgb(160, 128, 248)';
  nCtx.fillRect(size - 3, 2, 1, size - 4);

  const setup = (tex: THREE.CanvasTexture, isSrgb: boolean) => {
    if (isSrgb) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (maxAnisotropy > 0) {
      tex.anisotropy = maxAnisotropy;
    }
    tex.needsUpdate = true;
    return tex;
  };

  const map = setup(new THREE.CanvasTexture(aCanvas), true);
  const roughnessMap = setup(new THREE.CanvasTexture(rCanvas), false);
  const aoMap = setup(new THREE.CanvasTexture(aoCanvas), false);
  const normalMap = setup(new THREE.CanvasTexture(nCanvas), false);

  return {
    map,
    roughnessMap,
    aoMap,
    normalMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      aoMap.dispose();
      normalMap.dispose();
    },
  };
}

let cachedGroundAoTex: THREE.CanvasTexture | null = null;

/**
 * Soft rectangular/radial ground-contact ambient occlusion decal texture used to
 * ground pillars, walls, platforms, ramps, and blocks seamlessly to the floor.
 */
export function createGroundAoDecalTexture(): THREE.CanvasTexture {
  if (cachedGroundAoTex) return cachedGroundAoTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Soft rectangular edge-falloff AO box
  const pad = 22;
  const inner = size - pad * 2;
  ctx.save();
  ctx.shadowColor = 'rgba(4, 8, 22, 0.72)';
  ctx.shadowBlur = 20;
  ctx.fillStyle = 'rgba(4, 8, 22, 0.72)';
  ctx.fillRect(pad, pad, inner, inner);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedGroundAoTex = tex;
  return tex;
}

export interface CityGroundTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates a single crisp, zero-lag 1024x1024 ground texture + roughness map for the
 * expanded City Plaza island: open building-free central square plaza, inner & outer ring
 * boulevards + 4 cardinal avenues with crosswalks & lane stripes, clean sidewalks, outer
 * waterfront corner parks with stone cross-paths, and green city-block lawns.
 */
export function createCityGroundTextures(
  maxAnisotropy: number,
  halfInner: number,
  plazaHalf: number,
): CityGroundTextureSet {
  const size = 1024;
  const worldSpan = halfInner * 2;
  const toPx = (worldCoord: number) => ((worldCoord + halfInner) / worldSpan) * size;
  const scaleLen = (worldLen: number) => (worldLen / worldSpan) * size;

  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rCtx = rough.getContext('2d')!;

  // 1. Base outer sidewalk concrete promenade (#C9D2DF)
  ctx.fillStyle = '#C9D2DF';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(198, 198, 198)';
  rCtx.fillRect(0, 0, size, size);

  // Subtle seawall edge trim band around the waterfront promenade
  const rimPx = scaleLen(3.2);
  ctx.strokeStyle = '#B2BFCE';
  ctx.lineWidth = rimPx;
  ctx.strokeRect(rimPx * 0.5, rimPx * 0.5, size - rimPx, size - rimPx);

  // Helper to draw a curbed cartoon green lawn pad + crisp pixel grass speckles (no getImageData)
  const paintLawnPad = (wx0: number, wz0: number, wx1: number, wz1: number) => {
    const x0 = toPx(Math.min(wx0, wx1));
    const x1 = toPx(Math.max(wx0, wx1));
    const z0 = toPx(Math.min(wz0, wz1));
    const z1 = toPx(Math.max(wz0, wz1));
    const bw = x1 - x0;
    const bh = z1 - z0;
    const curb = 3.5;

    ctx.fillStyle = '#B4C0D0';
    ctx.fillRect(x0 - curb, z0 - curb, bw + curb * 2, bh + curb * 2);

    ctx.fillStyle = '#62B85C';
    ctx.fillRect(x0, z0, bw, bh);
    rCtx.fillStyle = 'rgb(228, 228, 228)';
    rCtx.fillRect(x0, z0, bw, bh);

    // Deterministic pixel lawn speckles inside this pad
    const step = 11;
    const startX = Math.ceil((x0 + 4) / step) * step;
    const startZ = Math.ceil((z0 + 4) / step) * step;
    for (let gx = startX; gx <= x1 - 6; gx += step) {
      for (let gz = startZ; gz <= z1 - 6; gz += step) {
        if ((gx * 7 + gz * 13) % 5 === 0) {
          ctx.fillStyle = (gx + gz) % 2 === 0 ? '#74CC68' : '#50A44B';
          ctx.fillRect(gx, gz, 3, 3);
        }
      }
    }
  };

  // Paint organized lawn pads in all 4 quadrants
  const quadrants: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (const [sx, sz] of quadrants) {
    // Inner Wing Lawns (between inner ring ±46 and outer ring ±76)
    paintLawnPad(sx * 10.5, sz * 49.5, sx * 40.5, sz * 72.5);
    paintLawnPad(sx * 49.5, sz * 49.5, sx * 72.5, sz * 72.5);
    paintLawnPad(sx * 49.5, sz * 10.5, sx * 72.5, sz * 40.5);

    // Outer Boulevard Lawns (beyond outer ring ±88 up to waterfront promenade ±110.5)
    paintLawnPad(sx * 10.5, sz * 91.5, sx * 72.5, sz * 110.5);
    paintLawnPad(sx * 91.5, sz * 10.5, sx * 110.5, sz * 72.5);

    // Outer Corner Parks (where NPCs & AI Heroes patrol in every corner)
    paintLawnPad(sx * 91.5, sz * 91.5, sx * 111.5, sz * 111.5);

    // Tidy stone park cross-pathways intersecting each corner park center (±101.5)
    const parkMid = 101.5;
    const hPathX0 = toPx(sx > 0 ? 90.5 : -112.0);
    const hPathX1 = toPx(sx > 0 ? 112.0 : -90.5);
    const hPathZ0 = toPx(sz * parkMid - 2.4);
    const hPathH = scaleLen(4.8);
    ctx.fillStyle = '#D5DFEC';
    ctx.fillRect(hPathX0, hPathZ0, hPathX1 - hPathX0, hPathH);
    rCtx.fillStyle = 'rgb(175, 175, 175)';
    rCtx.fillRect(hPathX0, hPathZ0, hPathX1 - hPathX0, hPathH);

    const vPathX0 = toPx(sx * parkMid - 2.4);
    const vPathW = scaleLen(4.8);
    const vPathZ0 = toPx(sz > 0 ? 90.5 : -112.0);
    const vPathZ1 = toPx(sz > 0 ? 112.0 : -90.5);
    ctx.fillStyle = '#D5DFEC';
    ctx.fillRect(vPathX0, vPathZ0, vPathW, vPathZ1 - vPathZ0);
    rCtx.fillStyle = 'rgb(175, 175, 175)';
    rCtx.fillRect(vPathX0, vPathZ0, vPathW, vPathZ1 - vPathZ0);

    // Circular stone park courtyard pad at corner park center
    ctx.beginPath();
    ctx.arc(toPx(sx * parkMid), toPx(sz * parkMid), scaleLen(5.2), 0, Math.PI * 2);
    ctx.fillStyle = '#DFE6F2';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#9EB0CA';
    ctx.stroke();
  }

  // 2. Asphalt Streets: Inner Ring (32..46) + Outer Ring (76..88) + 4 Cardinal Avenues (-7..+7)
  const innerRingIn = plazaHalf; // 32
  const innerRingOut = 46;
  const outerRingIn = 76;
  const outerRingOut = 88;
  const avenueHalf = 7;

  const paintRoadRect = (wx0: number, wz0: number, wx1: number, wz1: number) => {
    const px = toPx(wx0);
    const pz = toPx(wz0);
    const pw = scaleLen(wx1 - wx0);
    const ph = scaleLen(wz1 - wz0);
    ctx.fillStyle = '#2E3545';
    ctx.fillRect(px, pz, pw, ph);
    rCtx.fillStyle = 'rgb(168, 168, 168)';
    rCtx.fillRect(px, pz, pw, ph);
  };

  // Outer Ring Boulevard (4 strips forming square ring 76..88)
  paintRoadRect(-outerRingOut, -outerRingOut, outerRingOut, -outerRingIn);
  paintRoadRect(-outerRingOut, outerRingIn, outerRingOut, outerRingOut);
  paintRoadRect(-outerRingOut, -outerRingIn, -outerRingIn, outerRingIn);
  paintRoadRect(outerRingIn, -outerRingIn, outerRingOut, outerRingIn);

  // Inner Ring Boulevard square shell (32..46)
  paintRoadRect(-innerRingOut, -innerRingOut, innerRingOut, innerRingOut);

  // 4 Cardinal Avenues spanning entire island (stopping slightly inside seawall curb)
  const aveEnd = halfInner - 3.5;
  paintRoadRect(-avenueHalf, -aveEnd, avenueHalf, aveEnd);
  paintRoadRect(-aveEnd, -avenueHalf, aveEnd, avenueHalf);

  // Dashed lane lines on Inner Ring (±39), Outer Ring (±82), and Cardinal Avenues
  const centerPx = toPx(0);
  const drawDashLine = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  ctx.save();
  ctx.setLineDash([10, 9]);
  ctx.strokeStyle = 'rgba(244, 248, 255, 0.72)';
  ctx.lineWidth = 2.0;

  const innerRingMid = 39;
  const irMin = toPx(-innerRingMid);
  const irSpan = scaleLen(innerRingMid * 2);
  ctx.strokeRect(irMin, irMin, irSpan, irSpan);

  const outerRingMid = 82;
  const orMin = toPx(-outerRingMid);
  const orSpan = scaleLen(outerRingMid * 2);
  ctx.strokeRect(orMin, orMin, orSpan, orSpan);

  // Cardinal avenue centerlines between inner & outer rings, and outer ring & seawall
  drawDashLine(centerPx, toPx(-outerRingIn + 2), centerPx, toPx(-innerRingOut - 2));
  drawDashLine(centerPx, toPx(innerRingOut + 2), centerPx, toPx(outerRingIn - 2));
  drawDashLine(toPx(-outerRingIn + 2), centerPx, toPx(-innerRingOut - 2), centerPx);
  drawDashLine(toPx(innerRingOut + 2), centerPx, toPx(outerRingIn - 2), centerPx);

  drawDashLine(centerPx, toPx(-aveEnd + 2), centerPx, toPx(-outerRingOut - 2));
  drawDashLine(centerPx, toPx(outerRingOut + 2), centerPx, toPx(aveEnd - 2));
  drawDashLine(toPx(-aveEnd + 2), centerPx, toPx(-outerRingOut - 2), centerPx);
  drawDashLine(toPx(outerRingOut + 2), centerPx, toPx(aveEnd - 2), centerPx);
  ctx.restore();

  // Crisp White Crosswalk Stripes at Inner Ring & Outer Ring avenue intersections
  ctx.fillStyle = '#F2F6FF';
  const cwStripeCount = 5;
  const cwStripeW = scaleLen(1.3);
  const cwStripeGap = scaleLen(1.3);
  const cwLen = scaleLen(3.6);
  const drawCrosswalkHoriz = (wz: number) => {
    const startX = toPx(-5.2);
    const py = toPx(wz) - cwLen * 0.5;
    for (let i = 0; i < cwStripeCount; i++) {
      ctx.fillRect(startX + i * (cwStripeW + cwStripeGap), py, cwStripeW, cwLen);
    }
  };
  const drawCrosswalkVert = (wx: number) => {
    const startZ = toPx(-5.2);
    const px = toPx(wx) - cwLen * 0.5;
    for (let i = 0; i < cwStripeCount; i++) {
      ctx.fillRect(px, startZ + i * (cwStripeW + cwStripeGap), cwLen, cwStripeW);
    }
  };
  // Inner Ring crosswalks
  drawCrosswalkHoriz(-innerRingOut + 2.4);
  drawCrosswalkHoriz(innerRingOut - 2.4);
  drawCrosswalkVert(-innerRingOut + 2.4);
  drawCrosswalkVert(innerRingOut - 2.4);
  // Outer Ring crosswalks
  drawCrosswalkHoriz(-outerRingOut + 2.4);
  drawCrosswalkHoriz(outerRingOut - 2.4);
  drawCrosswalkVert(-outerRingOut + 2.4);
  drawCrosswalkVert(outerRingOut - 2.4);

  // 3. Central Open Square Plaza (building-free PvP center!)
  const plazaMin = toPx(-plazaHalf);
  const plazaPxSpan = scaleLen(plazaHalf * 2);

  // Raised stone sidewalk border framing the central square
  ctx.fillStyle = '#AEB9CA';
  ctx.fillRect(plazaMin - 4, plazaMin - 4, plazaPxSpan + 8, plazaPxSpan + 8);

  // Warm crisp light stone plaza interior
  ctx.fillStyle = '#DFE5F0';
  ctx.fillRect(plazaMin, plazaMin, plazaPxSpan, plazaPxSpan);
  rCtx.fillStyle = 'rgb(148, 148, 148)';
  rCtx.fillRect(plazaMin, plazaMin, plazaPxSpan, plazaPxSpan);

  // Clean architectural tile grid lines inside the central square plaza
  ctx.strokeStyle = 'rgba(130, 146, 174, 0.34)';
  ctx.lineWidth = 1.0;
  const tileStep = 4; // 4m plaza tiles
  for (let w = -plazaHalf + tileStep; w < plazaHalf; w += tileStep) {
    const p = toPx(w);
    ctx.beginPath();
    ctx.moveTo(p, plazaMin);
    ctx.lineTo(p, plazaMin + plazaPxSpan);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(plazaMin, p);
    ctx.lineTo(plazaMin + plazaPxSpan, p);
    ctx.stroke();
  }

  // Decorative inner square frame & central medallion inlay
  const insetPx = scaleLen(4.5);
  ctx.strokeStyle = '#97A8C2';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(
    plazaMin + insetPx,
    plazaMin + insetPx,
    plazaPxSpan - insetPx * 2,
    plazaPxSpan - insetPx * 2,
  );
  ctx.beginPath();
  ctx.arc(centerPx, centerPx, scaleLen(8.5), 0, Math.PI * 2);
  ctx.fillStyle = '#CFD9E8';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#8EA0BE';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(centerPx, centerPx, scaleLen(3.0), 0, Math.PI * 2);
  ctx.fillStyle = '#B8C6DC';
  ctx.fill();

  const configure = (tex: THREE.CanvasTexture, isSrgb: boolean) => {
    if (isSrgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (maxAnisotropy > 0) tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  };

  const map = configure(new THREE.CanvasTexture(albedo), true);
  const roughnessMap = configure(new THREE.CanvasTexture(rough), false);

  return {
    map,
    roughnessMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Crisp pixel-art building facade texture (painted concrete blocks + stepped sky glass
 * windows + pixel brick/ledge trim).
 */
export function createCityBuildingFacadeTextures(
  maxAnisotropy: number,
  wallHex: string,
  accentHex: string,
): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const size = 32;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  aCtx.imageSmoothingEnabled = false;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.imageSmoothingEnabled = false;

  // Painted wall base + subtle pixel concrete blocks
  aCtx.fillStyle = wallHex;
  aCtx.fillRect(0, 0, size, size);
  aCtx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  aCtx.fillRect(0, 1, size, 1);
  aCtx.fillRect(0, 17, size, 1);
  rCtx.fillStyle = 'rgb(196, 196, 196)';
  rCtx.fillRect(0, 0, size, size);

  // Floor separation ledge band
  aCtx.fillStyle = accentHex;
  aCtx.fillRect(0, 0, size, 2);
  aCtx.fillRect(0, 15, size, 2);

  // Two clean stylized pixel window rows (2 columns x 2 rows)
  const cols = [4, 18];
  const rows = [4, 19];
  const winW = 10;
  const winH = 9;

  for (const wx of cols) {
    for (const wy of rows) {
      // Frame border
      aCtx.fillStyle = accentHex;
      aCtx.fillRect(wx - 1, wy - 1, winW + 2, winH + 2);

      // Stepped pixel sky glass bands
      aCtx.fillStyle = '#7FD0FF';
      aCtx.fillRect(wx, wy, winW, 3);
      aCtx.fillStyle = '#4B9CE2';
      aCtx.fillRect(wx, wy + 3, winW, 4);
      aCtx.fillStyle = '#2F68A4';
      aCtx.fillRect(wx, wy + 7, winW, 2);

      // Crisp pixel window glint diagonal
      aCtx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      aCtx.fillRect(wx + 2, wy + 1, 2, 2);
      aCtx.fillRect(wx + 1, wy + 3, 2, 3);
      aCtx.fillRect(wx + 1, wy + 6, 1, 2);

      // Glossy glass roughness
      rCtx.fillStyle = 'rgb(44, 44, 44)';
      rCtx.fillRect(wx, wy, winW, winH);
    }
  }

  const setup = (tex: THREE.CanvasTexture, isSrgb: boolean) => {
    if (isSrgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (maxAnisotropy > 0) tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  };

  const map = setup(new THREE.CanvasTexture(aCanvas), true);
  const roughnessMap = setup(new THREE.CanvasTexture(rCanvas), false);

  return {
    map,
    roughnessMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Lightweight animated cartoon ocean ShaderMaterial surrounding the City Plaza island.
 * Features bright turquoise shallow shore water, deeper cerulean sea, gentle animated sun
 * sparkles, and clean shoreline foam around the square city seawall perimeter.
 */
export function createStylizedOceanMaterial(islandHalfExtent: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIslandHalf: { value: islandHalfExtent },
      uFogColor: { value: new THREE.Color(0xc2e0fa) },
      uFogNear: { value: 42 },
      uFogFar: { value: 215 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIslandHalf;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      varying vec3 vWorldPos;

      float wavePattern(vec2 p, float t) {
        float w1 = sin(p.x * 0.24 + t * 1.15) * cos(p.y * 0.22 - t * 0.9);
        float w2 = sin((p.x + p.y) * 0.36 - t * 1.45);
        return w1 * 0.6 + w2 * 0.4;
      }

      void main() {
        // Snap world coordinates slightly into stylized pixel-art wave texels
        vec2 pRaw = vWorldPos.xz;
        vec2 p = floor(pRaw * 2.5) * 0.4;
        float boxDist = max(abs(p.x), abs(p.y)) - uIslandHalf;

        // Shallow turquoise near island seawall -> deeper vibrant ocean further out
        vec3 shallowCol = vec3(0.14, 0.72, 0.92);
        vec3 deepCol = vec3(0.08, 0.47, 0.80);
        float depthT = floor(smoothstep(0.0, 42.0, max(0.0, boxDist)) * 5.0 + 0.5) / 5.0;
        vec3 waterCol = mix(shallowCol, deepCol, depthT);

        // Stepped pixel wave shimmer bands
        float w = wavePattern(p, uTime);
        float highlight = step(0.56, w) * 0.16;
        waterCol += vec3(0.48, 0.88, 1.0) * highlight;

        // Crisp pixel shoreline foam hugging the island seawall
        float foamDist = 2.2 + floor(sin(uTime * 1.8 + (p.x + p.y) * 0.2) * 2.0) * 0.35;
        float foamEdge = step(max(0.0, boxDist), foamDist);
        waterCol = mix(waterCol, vec3(0.86, 0.96, 1.0), foamEdge * 0.62);

        // Soft distance fog blend into stylized horizon
        float distCam = length(cameraPosition - vWorldPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, distCam);
        vec3 finalCol = mix(waterCol, uFogColor, fogFactor);

        gl_FragColor = vec4(finalCol, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
