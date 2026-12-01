import { Eye, EyeOff, RotateCcw, RotateCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Product, ThreeModelKind } from '../types/store';

export type HeritageFinishId = 'brass' | 'bronze' | 'copper' | 'marble';
export type CameraPresetId = 'three-quarter' | 'front' | 'top';

interface FinishSpec {
  id: HeritageFinishId;
  label: string;
  swatchHex: string;
  primaryColor: number;
  accentColor: number;
  roughness: number;
  metalness: number;
}

const HERITAGE_FINISHES: FinishSpec[] = [
  {
    id: 'brass',
    label: 'Temple Brass',
    swatchHex: '#D4A64A',
    primaryColor: 0xd8a846,
    accentColor: 0x8f2027,
    roughness: 0.24,
    metalness: 0.88,
  },
  {
    id: 'bronze',
    label: 'Aged Bronze',
    swatchHex: '#7A542E',
    primaryColor: 0x7c5733,
    accentColor: 0xb88946,
    roughness: 0.36,
    metalness: 0.82,
  },
  {
    id: 'copper',
    label: 'Pure Copper',
    swatchHex: '#B85D3B',
    primaryColor: 0xc2663f,
    accentColor: 0xdaa85a,
    roughness: 0.26,
    metalness: 0.86,
  },
  {
    id: 'marble',
    label: 'Makrana Marble',
    swatchHex: '#F2ECE1',
    primaryColor: 0xf4eee4,
    accentColor: 0xc99636,
    roughness: 0.42,
    metalness: 0.08,
  },
];

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  'three-quarter': {
    label: '3/4 View',
    pos: [2.5, 2.05, 3.1],
    target: [0, 0.58, 0],
  },
  front: {
    label: 'Front',
    pos: [0, 1.15, 3.7],
    target: [0, 0.58, 0],
  },
  top: {
    label: 'Top',
    pos: [0.01, 3.9, 1.35],
    target: [0, 0.48, 0],
  },
};

// Module-scope reusable vector for zero GC inside render loop
const _tmpVec3 = new THREE.Vector3();

export function resolveThreeModelKind(product: Product): ThreeModelKind {
  const id = product.id.toLowerCase();
  const cat = product.category;
  if (id.includes('ghee') || id.includes('batti') || id.includes('camphor') || id.includes('hawan')) {
    return 'ghee-urn';
  }
  if (id.includes('kalash') || id.includes('lota') || id.includes('gangajal') || id.includes('shankh')) {
    return 'kalash-lota';
  }
  if (id.includes('lantern') || id.includes('jharokha') || id.includes('toran')) {
    return 'jali-lantern';
  }
  if (id.includes('meenakari') || id.includes('box') || id.includes('hamper') || id.includes('chowki')) {
    return 'meenakari-box';
  }
  if (cat === 'Idols & Statues' || id.includes('camel')) {
    return 'idol-shrine';
  }
  if (cat === 'Textiles & More') {
    return 'textile-scroll';
  }
  return 'thali-diya';
}

function getDefaultFinishForProduct(product: Product): HeritageFinishId {
  const id = product.id.toLowerCase();
  if (id.includes('makrana') || id.includes('marble') || id.includes('pottery')) {
    return 'marble';
  }
  if (id.includes('copper') || id.includes('lota') || id.includes('kalash')) {
    return 'copper';
  }
  if (id.includes('hanuman') || id.includes('jali')) {
    return 'bronze';
  }
  return 'brass';
}

function createProceduralTexture(kind: 'radial-shadow' | 'carved-grain', maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    if (kind === 'radial-shadow') {
      const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 120);
      grad.addColorStop(0, 'rgba(38, 16, 10, 0.55)');
      grad.addColorStop(0.55, 'rgba(38, 16, 10, 0.22)');
      grad.addColorStop(1, 'rgba(38, 16, 10, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    } else {
      ctx.fillStyle = '#E6D6BC';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(130, 88, 30, 0.22)';
      ctx.lineWidth = 2;
      for (let r = 20; r < 126; r += 16) {
        ctx.beginPath();
        ctx.arc(128, 128, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let i = 0; i < 24; i += 1) {
        const ang = (i / 24) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(ang) * 26, 128 + Math.sin(ang) * 26);
        ctx.lineTo(128 + Math.cos(ang) * 120, 128 + Math.sin(ang) * 120);
        ctx.stroke();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAniso);
  return texture;
}

function tagExplodable(obj: THREE.Object3D, explodeVec: [number, number, number]): void {
  obj.userData.basePos = obj.position.clone();
  obj.userData.explodeVec = new THREE.Vector3(explodeVec[0], explodeVec[1], explodeVec[2]);
}

function buildCompositeHeritageGroup(
  kind: ThreeModelKind,
  mats: {
    primary: THREE.MeshPhysicalMaterial;
    accent: THREE.MeshPhysicalMaterial;
    trim: THREE.MeshStandardMaterial;
    glow: THREE.MeshStandardMaterial;
  }
): THREE.Group {
  const root = new THREE.Group();

  const registerMesh = (mesh: THREE.Mesh, explodeVec?: [number, number, number]) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (explodeVec) tagExplodable(mesh, explodeVec);
    root.add(mesh);
    return mesh;
  };

  if (kind === 'thali-diya') {
    const profile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.95, 0.0),
      new THREE.Vector2(1.08, 0.05),
      new THREE.Vector2(1.16, 0.14),
      new THREE.Vector2(1.11, 0.16),
      new THREE.Vector2(0.96, 0.07),
      new THREE.Vector2(0.0, 0.065),
    ];
    const plateGeo = new THREE.LatheGeometry(profile, 48);
    registerMesh(new THREE.Mesh(plateGeo, mats.primary), [0, -0.1, 0]);

    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.028, 14, 48), mats.trim);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.15;
    registerMesh(rimRing, [0, 0.12, 0]);

    // Central mandala medallion
    const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.02, 32), mats.accent);
    medallion.position.y = 0.075;
    registerMesh(medallion, [0, 0.04, 0]);

    // Three katori bowls + Pancharti diya around center
    const katoriProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.11, 0.0),
      new THREE.Vector2(0.16, 0.12),
      new THREE.Vector2(0.145, 0.12),
      new THREE.Vector2(0.1, 0.02),
      new THREE.Vector2(0.0, 0.02),
    ];
    const katoriGeo = new THREE.LatheGeometry(katoriProfile, 28);
    [
      [0.52, 0.07, 0.25],
      [-0.52, 0.07, 0.25],
      [0, 0.07, -0.54],
    ].forEach(([x, y, z]) => {
      const k = new THREE.Mesh(katoriGeo, mats.primary);
      k.position.set(x, y, z);
      registerMesh(k, [x * 0.65, 0.35, z * 0.65]);
    });

    // Diya pedestal & oil lamp bowl + glowing flame
    const diyaPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 0.28, 24), mats.primary);
    diyaPedestal.position.set(0, 0.21, 0);
    registerMesh(diyaPedestal, [0, 0.28, 0]);

    const diyaCup = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.08, 0.11, 24), mats.trim);
    diyaCup.position.set(0, 0.38, 0);
    registerMesh(diyaCup, [0, 0.45, 0]);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.16, 16), mats.glow);
    flame.position.set(0, 0.49, 0);
    registerMesh(flame, [0, 0.6, 0]);

    // Ghanti bell resting on plate side
    const bellDome = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 24), mats.accent);
    bellDome.position.set(0.42, 0.19, -0.35);
    registerMesh(bellDome, [0.45, 0.38, -0.35]);
    const bellHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 12), mats.trim);
    bellHandle.position.set(0.42, 0.36, -0.35);
    registerMesh(bellHandle, [0.45, 0.52, -0.35]);
  } else if (kind === 'idol-shrine') {
    // Tiered lotus pedestal base pivoted at y = 0
    const baseStep1 = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.14, 32), mats.trim);
    baseStep1.position.y = 0.07;
    registerMesh(baseStep1, [0, -0.1, 0]);

    const lotusBase = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.72, 0.18, 24), mats.primary);
    lotusBase.position.y = 0.23;
    registerMesh(lotusBase, [0, 0.02, 0]);

    // Prabhavali Torana arch extruded with beveled edge
    const archShape = new THREE.Shape();
    archShape.absarc(0, 0.75, 0.66, 0, Math.PI, false);
    archShape.lineTo(-0.56, 0.75);
    archShape.absarc(0, 0.75, 0.54, Math.PI, 0, true);
    archShape.closePath();
    const archGeo = new THREE.ExtrudeGeometry(archShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.015,
      bevelThickness: 0.015,
    });
    const archMesh = new THREE.Mesh(archGeo, mats.trim);
    archMesh.position.set(0, 0.12, -0.24);
    registerMesh(archMesh, [0, 0.25, -0.45]);

    // Left & right Torana pillars
    [-0.58, 0.58].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.76, 16), mats.primary);
      pillar.position.set(px, 0.56, -0.2);
      registerMesh(pillar, [px * 0.45, 0.15, -0.42]);
    });

    // Kalash finial atop Prabhavali arch
    const kalashTop = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 16), mats.glow);
    kalashTop.position.set(0, 1.56, -0.2);
    registerMesh(kalashTop, [0, 0.65, -0.45]);

    // Sculpted Deity Silhouette (torso + garments + halo + crown)
    const lowerDhoti = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.46, 24), mats.primary);
    lowerDhoti.position.set(0, 0.55, 0.02);
    registerMesh(lowerDhoti, [0, 0.15, 0]);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.34, 24), mats.primary);
    torso.position.set(0, 0.92, 0.02);
    registerMesh(torso, [0, 0.32, 0]);

    const garland = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.032, 12, 24), mats.accent);
    garland.rotation.x = Math.PI * 0.35;
    garland.position.set(0, 0.94, 0.06);
    registerMesh(garland, [0, 0.35, 0.22]);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 24, 20), mats.primary);
    head.position.set(0, 1.18, 0.03);
    registerMesh(head, [0, 0.52, 0]);

    const mukut = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 16), mats.trim);
    mukut.position.set(0, 1.38, 0.02);
    registerMesh(mukut, [0, 0.72, 0]);

    const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 12), mats.accent);
    flute.rotation.z = Math.PI * 0.42;
    flute.position.set(0.06, 1.07, 0.17);
    registerMesh(flute, [0.16, 0.45, 0.38]);
  } else if (kind === 'jali-lantern') {
    const baseHex = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.12, 6), mats.trim);
    baseHex.position.y = 0.06;
    registerMesh(baseHex, [0, -0.1, 0]);

    // Six filigree corner columns around lantern chamber
    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2;
      const cx = Math.cos(ang) * 0.52;
      const cz = Math.sin(ang) * 0.52;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.92, 12), mats.primary);
      col.position.set(cx, 0.58, cz);
      registerMesh(col, [cx * 0.6, 0.18, cz * 0.6]);

      // Mid-panel brass lattice ring bars
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.035), mats.accent);
      slat.position.set(Math.cos(ang + Math.PI / 6) * 0.45, 0.58, Math.sin(ang + Math.PI / 6) * 0.45);
      slat.rotation.y = -(ang + Math.PI / 6) + Math.PI / 2;
      registerMesh(slat, [Math.cos(ang + Math.PI / 6) * 0.45, 0.22, Math.sin(ang + Math.PI / 6) * 0.45]);
    }

    // Inner glowing diya candle core
    const candleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 20), mats.accent);
    candleBase.position.y = 0.24;
    registerMesh(candleBase, [0, 0.05, 0]);

    const innerGlow = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 16), mats.glow);
    innerGlow.scale.set(0.85, 1.45, 0.85);
    innerGlow.position.y = 0.46;
    registerMesh(innerGlow, [0, 0.28, 0]);

    // Dome canopy & ring hanger
    const cornice = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.6, 0.11, 6), mats.trim);
    cornice.position.y = 1.09;
    registerMesh(cornice, [0, 0.45, 0]);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.54, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), mats.primary);
    dome.position.y = 1.14;
    registerMesh(dome, [0, 0.65, 0]);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 12, 24), mats.trim);
    ring.position.y = 1.76;
    registerMesh(ring, [0, 0.85, 0]);
  } else if (kind === 'meenakari-box') {
    // Chest feet (4 corner studs)
    [
      [-0.64, -0.42],
      [0.64, -0.42],
      [-0.64, 0.42],
      [0.64, 0.42],
    ].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), mats.trim);
      foot.position.set(fx, 0.07, fz);
      registerMesh(foot, [fx * 0.3, -0.15, fz * 0.3]);
    });

    const boxBody = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.46, 1.02), mats.primary);
    boxBody.position.y = 0.33;
    registerMesh(boxBody, [0, 0, 0]);

    const enamelBand = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 1.06), mats.accent);
    enamelBand.position.y = 0.34;
    registerMesh(enamelBand, [0, 0.08, 0]);

    const interiorVelvet = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.9), mats.accent);
    interiorVelvet.position.y = 0.56;
    registerMesh(interiorVelvet, [0, 0.18, 0]);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 1.06), mats.primary);
    lid.position.y = 0.66;
    registerMesh(lid, [0, 0.45, 0]);

    const lidCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.08, 24), mats.trim);
    lidCrest.position.y = 0.78;
    registerMesh(lidCrest, [0, 0.58, 0]);

    const jewelClasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), mats.glow);
    jewelClasp.position.set(0, 0.56, 0.54);
    registerMesh(jewelClasp, [0, 0.32, 0.35]);
  } else if (kind === 'kalash-lota' || kind === 'ghee-urn') {
    const vesselProfile =
      kind === 'ghee-urn'
        ? [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.42, 0.0),
            new THREE.Vector2(0.56, 0.18),
            new THREE.Vector2(0.62, 0.46),
            new THREE.Vector2(0.56, 0.72),
            new THREE.Vector2(0.44, 0.84),
            new THREE.Vector2(0.48, 0.92),
            new THREE.Vector2(0.42, 0.94),
            new THREE.Vector2(0.42, 0.1),
            new THREE.Vector2(0.0, 0.1),
          ]
        : [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.34, 0.0),
            new THREE.Vector2(0.44, 0.08),
            new THREE.Vector2(0.64, 0.36),
            new THREE.Vector2(0.58, 0.68),
            new THREE.Vector2(0.32, 0.84),
            new THREE.Vector2(0.46, 1.02),
            new THREE.Vector2(0.42, 1.04),
            new THREE.Vector2(0.26, 0.84),
            new THREE.Vector2(0.0, 0.18),
          ];

    const vesselMesh = new THREE.Mesh(new THREE.LatheGeometry(vesselProfile, 44), mats.primary);
    registerMesh(vesselMesh, [0, 0, 0]);

    const neckBand = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.035, 14, 36), mats.accent);
    neckBand.rotation.x = Math.PI / 2;
    neckBand.position.y = 0.84;
    registerMesh(neckBand, [0, 0.25, 0]);

    const lidDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.06, 32), mats.trim);
    lidDisc.position.y = kind === 'ghee-urn' ? 0.97 : 1.06;
    registerMesh(lidDisc, [0, 0.48, 0]);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), mats.accent);
    finial.position.y = kind === 'ghee-urn' ? 1.09 : 1.19;
    registerMesh(finial, [0, 0.65, 0]);

    const ladleStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.85, 12), mats.trim);
    ladleStem.rotation.z = -0.35;
    ladleStem.position.set(0.66, 0.44, 0.22);
    registerMesh(ladleStem, [0.42, 0.35, 0.2]);
  } else {
    // Textile Scroll / Bandhani Chunri & Velvet Aasan presentation
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 1.12), mats.trim);
    plinth.position.y = 0.06;
    registerMesh(plinth, [0, -0.08, 0]);

    const foldedBase = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.18, 0.88), mats.accent);
    foldedBase.position.y = 0.21;
    registerMesh(foldedBase, [0, 0.15, 0]);

    const zariBorder = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.05, 0.92), mats.primary);
    zariBorder.position.y = 0.31;
    registerMesh(zariBorder, [0, 0.28, 0]);

    const scrollCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.12, 24), mats.accent);
    scrollCylinder.rotation.z = Math.PI / 2;
    scrollCylinder.position.set(0, 0.5, 0);
    registerMesh(scrollCylinder, [0, 0.48, 0]);

    const ribbonRing = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.026, 12, 24), mats.primary);
    ribbonRing.rotation.y = Math.PI / 2;
    ribbonRing.position.set(0, 0.5, 0);
    registerMesh(ribbonRing, [0, 0.62, 0]);

    [-0.58, 0.58].forEach((tx) => {
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 12), mats.glow);
      tassel.rotation.z = tx > 0 ? Math.PI / 2 : -Math.PI / 2;
      tassel.position.set(tx, 0.5, 0);
      registerMesh(tassel, [tx * 0.45, 0.48, 0]);
    });
  }

  return root;
}

interface Product3DViewerProps {
  product: Product;
}

export function Product3DViewer({ product }: Product3DViewerProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [finishId, setFinishId] = useState<HeritageFinishId>(() =>
    getDefaultFinishForProduct(product)
  );
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('three-quarter');
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [autoSpin, setAutoSpin] = useState(false);
  const [hudExpanded, setHudExpanded] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  const modelKind = resolveThreeModelKind(product);
  const finishRef = useRef<HeritageFinishId>(finishId);
  const explodeRef = useRef<number>(explodeAmount);
  const spinRef = useRef<boolean>(autoSpin);
  const presetTriggerRef = useRef<{ preset: CameraPresetId; active: boolean }>({
    preset: 'three-quarter',
    active: false,
  });

  finishRef.current = finishId;
  explodeRef.current = explodeAmount;
  spinRef.current = autoSpin;

  const requestRenderCallbackRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const defaultFin = getDefaultFinishForProduct(product);
    setFinishId(defaultFin);
    setExplodeAmount(0);
    setCameraPreset('three-quarter');
  }, [product]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    // Detect software WebGL via renderer string only (per threejs SKILL)
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) ?? '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(240, container.clientWidth || 420);
    const height = Math.max(240, container.clientHeight || 380);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4e7d0);
    scene.fog = new THREE.Fog(0xf4e7d0, 7, 16);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    const initPreset = CAMERA_PRESETS['three-quarter'];
    camera.position.set(...initPreset.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    // Mandatory studio reflection environment on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3-point warm key + cool fill studio lighting
    const hemiLight = new THREE.HemisphereLight(0xf6f7ff, 0x7e5435, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.9);
    keyLight.position.set(3.4, 5.2, 3.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 2.2;
    keyLight.shadow.camera.bottom = -2.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd9e8ff, 0.9);
    rimLight.position.set(-3.2, 2.4, -3.5);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createProceduralTexture('radial-shadow', maxAniso);
    const grainTex = createProceduralTexture('carved-grain', maxAniso);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.5,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.005;
    scene.add(contactShadow);

    const plinthDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.52, 1.62, 0.05, 48),
      new THREE.MeshStandardMaterial({
        map: grainTex,
        color: 0xe6d4b5,
        roughness: 0.72,
        metalness: 0.06,
      })
    );
    plinthDisc.position.y = -0.025;
    plinthDisc.receiveShadow = true;
    scene.add(plinthDisc);

    const activeSpec =
      HERITAGE_FINISHES.find((f) => f.id === finishRef.current) ?? HERITAGE_FINISHES[0];

    const materials = {
      primary: new THREE.MeshPhysicalMaterial({
        color: activeSpec.primaryColor,
        roughness: activeSpec.roughness,
        metalness: activeSpec.metalness,
        clearcoat: 0.35,
        clearcoatRoughness: 0.25,
      }),
      accent: new THREE.MeshPhysicalMaterial({
        color: activeSpec.accentColor,
        roughness: Math.min(0.9, activeSpec.roughness + 0.26),
        metalness: Math.max(0.1, activeSpec.metalness - 0.35),
      }),
      trim: new THREE.MeshStandardMaterial({
        color: activeSpec.primaryColor,
        roughness: Math.min(0.85, activeSpec.roughness + 0.28),
        metalness: activeSpec.metalness * 0.75,
      }),
      glow: new THREE.MeshStandardMaterial({
        color: 0xffc65c,
        emissive: 0xff8a1c,
        emissiveIntensity: 0.9,
        roughness: 0.3,
        metalness: 0.1,
      }),
    };

    const subjectGroup = buildCompositeHeritageGroup(modelKind, materials);
    scene.add(subjectGroup);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(...initPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 1.85;
    controls.maxDistance = 6.2;
    controls.maxPolarAngle = Math.PI * 0.49;

    const cancelPresetTransition = () => {
      presetTriggerRef.current.active = false;
    };

    const clock = new THREE.Clock();
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let currentExplode = explodeRef.current;

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!sync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        gl.flush();
        const poll = () => {
          if (disposed) {
            gl.deleteSync(sync);
            return;
          }
          const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } catch {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const stepScene = (delta: number): boolean => {
      let needsAnotherFrame = false;

      // Update material finish seamlessly
      const spec =
        HERITAGE_FINISHES.find((f) => f.id === finishRef.current) ?? HERITAGE_FINISHES[0];
      materials.primary.color.setHex(spec.primaryColor);
      materials.primary.roughness = spec.roughness;
      materials.primary.metalness = spec.metalness;
      materials.accent.color.setHex(spec.accentColor);
      materials.trim.color.setHex(spec.primaryColor);
      materials.trim.metalness = spec.metalness * 0.75;

      // Damped Explode factor
      const targetExplode = explodeRef.current;
      if (Math.abs(currentExplode - targetExplode) > 0.002) {
        currentExplode = THREE.MathUtils.damp(currentExplode, targetExplode, 9, delta);
        needsAnotherFrame = true;
      } else {
        currentExplode = targetExplode;
      }

      subjectGroup.traverse((child) => {
        if (child.userData.basePos && child.userData.explodeVec) {
          _tmpVec3
            .copy(child.userData.explodeVec as THREE.Vector3)
            .multiplyScalar(currentExplode);
          child.position.copy(child.userData.basePos as THREE.Vector3).add(_tmpVec3);
        }
      });

      // Damped camera preset glide
      if (presetTriggerRef.current.active) {
        const cfg = CAMERA_PRESETS[presetTriggerRef.current.preset];
        camera.position.x = THREE.MathUtils.damp(camera.position.x, cfg.pos[0], 7, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, cfg.pos[1], 7, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, cfg.pos[2], 7, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, cfg.target[0], 7, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, cfg.target[1], 7, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, cfg.target[2], 7, delta);

        const dist = camera.position.distanceTo(
          _tmpVec3.set(cfg.pos[0], cfg.pos[1], cfg.pos[2])
        );
        if (dist < 0.02) {
          presetTriggerRef.current.active = false;
        } else {
          needsAnotherFrame = true;
        }
      }

      if (spinRef.current) {
        subjectGroup.rotation.y += delta * 0.65;
        needsAnotherFrame = true;
      }

      controls.update();
      return needsAnotherFrame;
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const delta = Math.min(0.05, clock.getDelta() || 0.016);
        const keepGoing = stepScene(delta);
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || keepGoing)) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderCallbackRef.current = requestRender;

    const onControlChange = () => requestRender();
    controls.addEventListener('change', onControlChange);
    controls.addEventListener('start', cancelPresetTransition);

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.round(entry.contentRect.width));
        const h = Math.max(240, Math.round(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', onControlChange);
      controls.removeEventListener('start', cancelPresetTransition);
      controls.dispose();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      shadowTex.dispose();
      grainTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      requestRenderCallbackRef.current = null;
    };
  }, [modelKind]);

  // Trigger coalesced re-render when finish, explode, or spin changes
  useEffect(() => {
    requestRenderCallbackRef.current?.();
  }, [finishId, explodeAmount, autoSpin]);

  const handleSelectPreset = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    presetTriggerRef.current = { preset, active: true };
    requestRenderCallbackRef.current?.();
  };

  const handleReset = () => {
    setExplodeAmount(0);
    setAutoSpin(false);
    setFinishId(getDefaultFinishForProduct(product));
    handleSelectPreset('three-quarter');
  };

  return (
    <div className="relative h-full min-h-[340px] w-full overflow-hidden bg-[#F4E7D0]">
      {/* Dedicated Canvas Mount (empty container isolated from React HUD overlays) */}
      <div
        ref={canvasMountRef}
        data-testid="product-3d-canvas-container"
        aria-label={`Interactive 360 degree 3D craft viewer for ${product.name}`}
        className="h-full min-h-[340px] w-full cursor-grab active:cursor-grabbing"
      />

      {/* Top-left subtle badge */}
      <div className="pointer-events-none absolute left-3 top-3 rounded border border-[#C9AD82] bg-[#FCF8F0]/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[#5C141B] shadow-xs">
        Drag to Orbit · Scroll to Zoom
      </div>

      {contextLost ? (
        <div className="absolute inset-0 flex items-center justify-center bg-[#F4E7D0]/95 p-4 text-center">
          <p className="text-xs font-semibold text-[#5C141B]">
            3D studio paused while browser GPU resets. Click Reset View to resume.
          </p>
        </div>
      ) : null}

      {/* Single Compact Collapsible Bottom Control Dock (solid/rgba surface — no backdrop-blur over WebGL) */}
      <div className="pointer-events-auto absolute bottom-3 left-1/2 z-10 w-[94%] max-w-[430px] -translate-x-1/2">
        <div className="mb-1 flex justify-center">
          <button
            type="button"
            onClick={() => setHudExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-full border border-[#D4A64A]/70 bg-[#2D1610]/90 px-3 py-0.5 text-[10px] font-semibold text-[#F6EBDA] hover:bg-[#5C141B] cursor-pointer"
          >
            {hudExpanded ? (
              <>
                <EyeOff className="h-3 w-3" aria-hidden="true" />
                <span>Hide Controls</span>
              </>
            ) : (
              <>
                <Eye className="h-3 w-3" aria-hidden="true" />
                <span>Show 3D Controls</span>
              </>
            )}
          </button>
        </div>

        {hudExpanded ? (
          <div className="space-y-2 rounded-xl border border-[#D4A64A]/65 bg-[#2D1610]/92 px-3 py-2.5 text-[#FFF7E8] shadow-lg">
            {/* Row 1: Material Finish Swatches + Camera Presets */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5" role="group" aria-label="Craft finish">
                {HERITAGE_FINISHES.map((fin) => {
                  const active = finishId === fin.id;
                  return (
                    <button
                      key={fin.id}
                      type="button"
                      title={fin.label}
                      aria-label={`Finish: ${fin.label}`}
                      aria-pressed={active}
                      onClick={() => setFinishId(fin.id)}
                      className={`h-5 w-5 rounded-full border-2 transition-transform cursor-pointer ${
                        active ? 'scale-110 border-[#FFF7E8]' : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: fin.swatchHex }}
                    />
                  );
                })}
                <span className="ml-1 text-[10px] font-medium text-[#F2D58B]">
                  {HERITAGE_FINISHES.find((f) => f.id === finishId)?.label}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {(['three-quarter', 'front', 'top'] as CameraPresetId[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                      cameraPreset === preset
                        ? 'bg-[#D4A64A] text-[#2D1610]'
                        : 'bg-[#422219] text-[#F6EBDA] hover:bg-[#5C141B]'
                    }`}
                  >
                    {CAMERA_PRESETS[preset].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2: Explode Layer Slider + Spin + Reset */}
            <div className="flex items-center gap-2.5 border-t border-[#D4A64A]/25 pt-2">
              <label
                htmlFor="viewer-explode-slider"
                className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[#E8C070]"
              >
                Layers
              </label>
              <input
                id="viewer-explode-slider"
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={explodeAmount}
                onChange={(e) => setExplodeAmount(Number(e.target.value))}
                className="h-1.5 flex-1 accent-[#D4A64A] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setAutoSpin((s) => !s)}
                aria-pressed={autoSpin}
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                  autoSpin ? 'bg-[#6D1B23] text-[#FFF7E8]' : 'bg-[#422219] text-[#EED9BA]'
                }`}
              >
                <RotateCw className="h-3 w-3" aria-hidden="true" />
                <span>Spin</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                title="Reset 3D view"
                aria-label="Reset 3D view"
                className="inline-flex items-center gap-1 rounded bg-[#422219] px-2 py-0.5 text-[10px] font-semibold text-[#EED9BA] hover:bg-[#5C141B] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
