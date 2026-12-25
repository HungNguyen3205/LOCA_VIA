import type * as Three from 'three';

type ThreeModule = typeof Three;

export interface ComicStyleOptions {
  three: ThreeModule;
  /** 'edges': EdgesGeometry + LineBasicMaterial; 'shell': vỏ ngược BackSide scale 1.02; 'auto': chọn edges cho kiến trúc góc cạnh và shell cho khối cong mịn */
  outline?: 'edges' | 'shell' | 'auto';
  /** Ngưỡng góc (độ) cho EdgesGeometry (mặc định 42° để tránh vẽ dày đặc nét đen trên chi tiết cong khi nhìn từ trên cao) */
  edgeAngle?: number;
  /** Màu mực viền (mặc định #141414) */
  inkColor?: number;
  /** Độ đậm nét mực tối đa khi zoom cận cảnh (mặc định 0.42; tự mờ về 0 khi nhìn từ trên cao) */
  outlineOpacity?: number;
  /** Hệ số phóng vỏ ngược BackSide cho khối cong (mặc định 1.02) */
  shellScale?: number;
  /** Tuỳ chọn: tắt shadowMap và giới hạn pixelRatio <= 1.5 cho renderer */
  renderer?: Three.WebGLRenderer;
  /** Đặt true khi renderer dùng chung canvas với MapLibre để không làm biến dạng canvas.width/height */
  sharedCanvas?: boolean;
}

/** Các bộ phận mảnh / dày đặc đa giác trên cầu không nên phủ kín LineSegments đen (tránh bệt đen khi nhìn từ trên cao) */
const SKIP_FINE_OUTLINE_RE = /^(thanh[_ ]treo|railing|rail(_\d+)?|road[_ ]marking(_\d+)?|dây[_ ]văng|mouth[_ ]shadow|sun[_ ]gold|amber|flag[_ ](red|gold)|light[_ ]gold(_\d+)?|ochre(_\d+)?)$/i;

function shouldSkipOutline(mesh: Three.Mesh) {
  if (SKIP_FINE_OUTLINE_RE.test(mesh.name)) return true;
  const parentName = mesh.parent?.name ?? '';
  return /^(thanh[_ ]treo|dây[_ ]văng|đuôi[_ ]rồng)$/i.test(parentName);
}

/** Tính độ đậm nét mực 3D theo mức zoom: nhìn từ trên cao (<= 14.5) ẩn hoàn toàn để không bị đen công trình, phóng gần mới hiện mảnh tinh tế. */
export function comicInkOpacityForZoom(zoom: number, maxOpacity = 0.42): number {
  if (zoom <= 14.5) return 0;
  if (zoom >= 16.5) return maxOpacity;
  return maxOpacity * ((zoom - 14.5) / 2);
}

/** Đồng bộ độ đậm / hiển thị viền mực 3D theo zoom hiện tại (O(số lượng viền), không cấp phát mới). */
export function updateComicInkForZoom(root: Three.Object3D, zoom: number) {
  root.traverse(obj => {
    if (obj.name === 'comic-outline-edges') {
      const line = obj as Three.LineSegments;
      const mat = line.material as Three.LineBasicMaterial;
      const maxOpacity = typeof mat.userData?.comicInkBaseOpacity === 'number'
        ? mat.userData.comicInkBaseOpacity
        : 0.42;
      const opacity = comicInkOpacityForZoom(zoom, maxOpacity);
      line.visible = opacity > 0.01;
      if (line.visible) mat.opacity = opacity;
    } else if (obj.name === 'comic-outline-shell') {
      obj.visible = zoom >= 15.2;
    }
  });
}

/** Tắt bóng đổ thời gian thực và giới hạn DPR <= 1.5 trên mobile để giữ 60 FPS. */
export function configureComicRenderer(
  renderer: Pick<Three.WebGLRenderer, 'shadowMap' | 'setPixelRatio'>,
  options: { sharedCanvas?: boolean; maxPixelRatio?: number } = {},
) {
  const { sharedCanvas = false, maxPixelRatio = 1.5 } = options;
  renderer.shadowMap.enabled = false;
  if (sharedCanvas) {
    // MapLibre owns the shared canvas backing store (capped at <= 1.5x); keep Three's ratio at 1 so
    // setPixelRatio() doesn't call setSize() and double-scale canvas.width/height.
    renderer.setPixelRatio(1);
  } else {
    const dpr = typeof globalThis.window !== 'undefined' ? (globalThis.window.devicePixelRatio || 1) : 1;
    renderer.setPixelRatio(Math.min(dpr, maxPixelRatio));
  }
}

function isCurvedGeometry(geometry: Three.BufferGeometry, edgesGeometry: Three.EdgesGeometry) {
  const pos = geometry.getAttribute('position');
  const edgePos = edgesGeometry.getAttribute('position');
  if (!pos || !edgePos) return false;
  const triangles = geometry.index ? geometry.index.count / 3 : pos.count / 3;
  const segments = edgePos.count / 2;
  return triangles >= 48 && segments < triangles * 0.25;
}

function makeShellOffset(T: ThreeModule, geometry: Three.BufferGeometry, shellScale: number) {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const center = geometry.boundingBox
    ? geometry.boundingBox.getCenter(new T.Vector3())
    : new T.Vector3();
  return center.multiplyScalar(1 - shellScale);
}

/** Converts a static landmark once, sharing its palette, 3-step toon gradient, and ink outlines. */
export function applyComicStyle(object3D: Three.Object3D, options: ComicStyleOptions) {
  if (options.renderer) {
    configureComicRenderer(options.renderer, { sharedCanvas: options.sharedCanvas });
  }
  if (object3D.userData.comicStyled) return;
  const T = options.three;
  const mode = options.outline ?? 'auto';
  const edgeAngle = options.edgeAngle ?? 42;
  const inkColor = options.inkColor ?? 0x141414;
  const outlineOpacity = options.outlineOpacity ?? 0.42;
  const shellScale = options.shellScale ?? 1.02;

  const meshes: Three.Mesh[] = [];
  object3D.traverse(node => {
    if (node instanceof T.Mesh && node.visible && !node.userData.waterOverlay) meshes.push(node);
  });
  if (!meshes.length) return;

  const ramp = new T.DataTexture(new Uint8Array([108, 178, 255]), 3, 1, T.RedFormat);
  ramp.minFilter = ramp.magFilter = T.NearestFilter;
  ramp.unpackAlignment = 1;
  ramp.needsUpdate = true;

  const palette = new Map<Three.Material, Three.MeshToonMaterial>();
  const edgesCache = new Map<Three.BufferGeometry, Three.EdgesGeometry>();
  const curvedCache = new Map<Three.BufferGeometry, boolean>();
  let lineMat: Three.LineBasicMaterial | null = null;
  let shellMat: Three.MeshBasicMaterial | null = null;

  function getLineMat() {
    if (!lineMat) {
      lineMat = new T.LineBasicMaterial({
        color: inkColor,
        transparent: true,
        opacity: outlineOpacity,
        depthWrite: false,
      });
      lineMat.userData.comicInkBaseOpacity = outlineOpacity;
    }
    return lineMat;
  }

  function getShellMat() {
    shellMat ??= new T.MeshBasicMaterial({ color: inkColor, side: T.BackSide });
    return shellMat;
  }

  function getEdges(geometry: Three.BufferGeometry) {
    let cached = edgesCache.get(geometry);
    if (!cached) {
      cached = new T.EdgesGeometry(geometry, edgeAngle);
      edgesCache.set(geometry, cached);
    }
    return cached;
  }

  function shouldUseShell(geometry: Three.BufferGeometry) {
    if (mode === 'shell') return true;
    if (mode === 'edges') return false;
    let curved = curvedCache.get(geometry);
    if (curved === undefined) {
      const probe = getEdges(geometry);
      curved = isCurvedGeometry(geometry, probe);
      curvedCache.set(geometry, curved);
      if (curved) {
        probe.dispose();
        edgesCache.delete(geometry);
      }
    }
    return curved;
  }

  function convert(original: Three.Material) {
    const cached = palette.get(original);
    if (cached) return cached;
    const src = original as Three.MeshStandardMaterial;
    const toon = new T.MeshToonMaterial({
      gradientMap: ramp, color: src.color ?? 0xffffff, map: src.map ?? null,
      vertexColors: src.vertexColors, side: src.side, transparent: src.transparent,
      opacity: src.opacity, alphaTest: src.alphaTest, depthWrite: src.depthWrite,
    });
    palette.set(original, toon);
    return toon;
  }

  for (const mesh of meshes) {
    // Keep the rooftop Graffiti mural crisp and unlit so its comic ink colours never dim on shadow sides.
    if (mesh.name === 'LOCAVIA mural') continue;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(convert) : convert(mesh.material);
    if (shouldSkipOutline(mesh)) continue;

    const useShell = shouldUseShell(mesh.geometry);
    if (mesh instanceof T.InstancedMesh) {
      if (useShell || mesh.count > 64) {
        const instShell = new T.InstancedMesh(mesh.geometry, getShellMat(), mesh.count);
        const offset = makeShellOffset(T, mesh.geometry, shellScale);
        const expand = new T.Matrix4()
          .makeTranslation(offset.x, offset.y, offset.z)
          .scale(new T.Vector3(shellScale, shellScale, shellScale));
        const item = new T.Matrix4();
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, item);
          instShell.setMatrixAt(i, item.multiply(expand));
        }
        instShell.instanceMatrix.needsUpdate = true;
        instShell.name = 'comic-outline-shell';
        mesh.add(instShell);
      } else {
        const edgeGeom = getEdges(mesh.geometry);
        const item = new T.Matrix4();
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, item);
          const seg = new T.LineSegments(edgeGeom, getLineMat());
          seg.matrixAutoUpdate = false;
          seg.matrix.copy(item);
          seg.name = 'comic-outline-edges';
          mesh.add(seg);
        }
      }
      continue;
    }

    if (useShell) {
      const shell = new T.Mesh(mesh.geometry, getShellMat());
      shell.scale.setScalar(shellScale);
      shell.position.copy(makeShellOffset(T, mesh.geometry, shellScale));
      shell.name = 'comic-outline-shell';
      mesh.add(shell);
    } else {
      const seg = new T.LineSegments(getEdges(mesh.geometry), getLineMat());
      seg.name = 'comic-outline-edges';
      mesh.add(seg);
    }
  }
  for (const original of palette.keys()) original.dispose();
  object3D.userData.comicStyled = true;
}

/** Tô 3 sắc Comic Zine tươi sáng cho cụm 3 tòa văn phòng Thuận Phước trước khi chạy applyComicStyle. */
export function styleThuanPhuocOfficesComic(T: ThreeModule, root: Three.Object3D) {
  const accents = [0x74C8F2, 0xFFD859, 0xFF8A7A];
  let idx = 0;
  root.traverse(node => {
    if (!(node instanceof T.Mesh) || !node.userData.contactShadow) return;
    const accent = accents[idx % accents.length];
    idx++;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    const tinted = mats.map(m => {
      const clone = m.clone();
      if ('color' in clone && clone.color instanceof T.Color) clone.color.setHex(accent);
      return clone;
    });
    node.material = Array.isArray(node.material) ? tinted : tinted[0];
  });
}

/** Tạo điểm nhấn dải màu hồng (#FF2E7E) và vàng (#FFE033) comic trên hệ dây văng Cầu Sông Hàn trước khi áp applyComicStyle. */
export function styleHanBridgeComic(T: ThreeModule, root: Three.Object3D) {
  const cables = root.getObjectByName('Dây_văng') ?? root.getObjectByName('Dây văng');
  if (!cables) return;
  cables.traverse(node => {
    if (!(node instanceof T.Mesh)) return;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    const isOuter = /amber/i.test(node.name) || mats.some(m => /amber/i.test(m.name));
    const accent = isOuter ? 0xFF2E7E : 0xFFE033;
    const tinted = mats.map(m => {
      const clone = m.clone();
      if ('color' in clone && clone.color instanceof T.Color) clone.color.setHex(accent);
      return clone;
    });
    node.material = Array.isArray(node.material) ? tinted : tinted[0];
  });
}

/** Giữ bảng màu Comic Zine chuẩn cho Cầu Rồng 3D trước khi áp applyComicStyle: thân vàng rực #FFC928, vỉa hè đỏ san hô, lan can xanh ngọc. */
export function styleDragonBridgeComic(T: ThreeModule, root: Three.Object3D) {
  const paletteByName: Array<[RegExp, number]> = [
    [/^(gold|face[_ ]gold)$/i, 0xFFC928],
    [/^light[_ ]gold$/i, 0xFFE066],
    [/^ochre$/i, 0xE08C14],
    [/^red[_ ]paving$/i, 0xEC5B49],
    [/^railing$/i, 0x27B59B],
  ];
  root.traverse(node => {
    if (!(node instanceof T.Mesh) || node.userData.waterOverlay) return;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    let changed = false;
    const next = mats.map(m => {
      const matName = m.name || node.name;
      const hit = paletteByName.find(([re]) => re.test(matName));
      if (!hit) return m;
      changed = true;
      const clone = m.clone();
      if ('color' in clone && clone.color instanceof T.Color) clone.color.setHex(hit[1]);
      return clone;
    });
    if (changed) node.material = Array.isArray(node.material) ? next : next[0];
  });
}

/** Tọa độ đầu & miệng rồng Cầu Rồng (hướng phía Tây về Đường Nguyễn Văn Linh sau fitRiverCrossing + rotationDeg 181.9°). */
export const DRAGON_HEAD_COORDS: readonly [number, number] = [108.2252, 16.06109];

/** Kiểm tra người dùng có chạm vào phần đầu rồng của Cầu Rồng không (đệm chạm vừa tay trên mobile). */
export function isDragonHeadHit(lngLat: { lng: number; lat: number }, zoom: number): boolean {
  const mPerDegLat = 111_195;
  const mPerDegLng = mPerDegLat * Math.cos((DRAGON_HEAD_COORDS[1] * Math.PI) / 180);
  const dx = (lngLat.lng - DRAGON_HEAD_COORDS[0]) * mPerDegLng;
  const dy = (lngLat.lat - DRAGON_HEAD_COORDS[1]) * mPerDegLat;
  const radius = Math.max(40, 48 * 2 ** (15 - zoom));
  return Math.hypot(dx, dy) <= radius;
}

export interface HanBridgeSwingController {
  /** Góc xoay hiện tại của nhịp giữa (rad): 0 = đóng, Math.PI / 2 = mở 90° */
  getAngle: () => number;
  /** Đặt góc mục tiêu (rad) */
  setTargetAngle: (rad: number) => void;
  /** Tiến 1 bước Tween/Lerp theo dtMs; trả true nếu còn đang chuyển động */
  step: (dtMs: number) => boolean;
}

/** Tách pivot đúng tâm trụ xoay của Cầu Sông Hàn sau fitRiverCrossing để xoay mượt nhịp giữa 90°. */
export function setupHanBridgeSwing(T: ThreeModule, root: Three.Object3D): HanBridgeSwingController | null {
  let swingSpan: Three.Object3D | undefined = root.getObjectByName('Nhịp_quay') ?? root.getObjectByName('Nhịp quay');
  if (!swingSpan) {
    root.traverse(obj => {
      if (!swingSpan && /nhịp[_ ]quay/i.test(obj.name)) swingSpan = obj;
    });
  }
  if (!swingSpan || !swingSpan.parent) return null;

  root.updateMatrixWorld(true);
  const tower = root.getObjectByName('Tháp_và_cabin_điều_khiển')
    ?? root.getObjectByName('Tháp và cabin điều khiển')
    ?? swingSpan;
  const pivotCenter = new T.Box3().setFromObject(tower, true).getCenter(new T.Vector3());
  const parent = swingSpan.parent;
  const pivot = new T.Group();
  pivot.name = 'HanBridgeSwingPivot';
  pivot.position.set(pivotCenter.x, 0, pivotCenter.z);
  parent.add(pivot);
  pivot.add(swingSpan);
  swingSpan.position.set(-pivotCenter.x, 0, -pivotCenter.z);

  let current = 0;
  let target = 0;
  const EPS = 0.002;
  const SPEED = 3.8;

  return {
    getAngle: () => current,
    setTargetAngle(rad: number) {
      target = rad;
    },
    step(dtMs: number) {
      const diff = target - current;
      if (Math.abs(diff) <= EPS) {
        if (current !== target) {
          current = target;
          pivot.rotation.y = current;
        }
        return false;
      }
      const clampedSec = Math.min(Math.max(dtMs, 0), 100) / 1000;
      const alpha = 1 - Math.exp(-SPEED * clampedSec);
      current += diff * alpha;
      if (Math.abs(target - current) <= EPS) current = target;
      pivot.rotation.y = current;
      return current !== target;
    },
  };
}

const HAN_BRIDGE_CENTER = { lng: 108.22684, lat: 16.07215 };
const HAN_BRIDGE_ROT_RAD = (7.8 * Math.PI) / 180;

/** Kiểm tra điểm bấm trên bản đồ có nằm trên thân Cầu Sông Hàn không (có đệm chạm cho mobile). */
export function isHanBridgeHit(lngLat: { lng: number; lat: number }, zoom: number): boolean {
  const mPerDegLat = 111_195;
  const mPerDegLng = mPerDegLat * Math.cos((HAN_BRIDGE_CENTER.lat * Math.PI) / 180);
  const dx = (lngLat.lng - HAN_BRIDGE_CENTER.lng) * mPerDegLng;
  const dy = (lngLat.lat - HAN_BRIDGE_CENTER.lat) * mPerDegLat;
  const cos = Math.cos(HAN_BRIDGE_ROT_RAD);
  const sin = Math.sin(HAN_BRIDGE_ROT_RAD);
  const along = dx * cos + dy * sin;
  const across = -dx * sin + dy * cos;
  const halfWidth = Math.max(32, 36 * 2 ** (15 - zoom));
  return along >= -195 && along <= 185 && Math.abs(across) <= halfWidth;
}

/** Bộ đếm số lần bấm liên tiếp trong cửa sổ thời gian (mặc định 5 lần, mỗi lần cách nhau <= 1.5s). */
export function createTapCombo(requiredTaps = 5, windowMs = 1500, nowFn: () => number = () => performance.now()) {
  let hits = 0;
  let lastAt = -Infinity;
  return {
    tap(): boolean {
      const now = nowFn();
      hits = now - lastAt <= windowMs ? hits + 1 : 1;
      lastAt = now;
      if (hits >= requiredTaps) {
        hits = 0;
        lastAt = -Infinity;
        return true;
      }
      return false;
    },
    count: () => hits,
    reset() {
      hits = 0;
      lastAt = -Infinity;
    },
  };
}
