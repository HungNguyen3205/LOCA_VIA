import type { CustomLayerInterface, CustomRenderMethodInput, Map } from 'maplibre-gl';
import type { Camera, Group, Matrix4, Scene, WebGLRenderer } from 'three';
import type { Landmark3D } from './landmarks';

export const LANDMARK_3D_LAYER = 'landmarks-3d';

/** Số mô hình vẽ cùng lúc tối đa (gần tâm màn hình nhất) */
const MAX_VISIBLE = 8;
/** Số mô hình giữ trong bộ nhớ tối đa; quá thì giải phóng mô hình xa nhất */
const MAX_CACHED = 24;
/** Tải song song tối đa */
const MAX_LOADING = 3;
/** Nới khung nhìn (độ) khi xét mô hình "ở gần" – đủ cho cầu dài ~2 km */
const VIEW_PAD_DEG = 0.02;

export interface Landmark3DLayer extends CustomLayerInterface {
  /** Danh sách mô hình trong khu vực đang xem (từ GET /api/landmarks) */
  setModels(models: Landmark3D[]): void;
  isLoaded(url: string): boolean;
}

interface Entry {
  cfg: Landmark3D;
  scene: Scene;
}

/**
 * Lớp MapLibre vẽ mô hình GLB tỉ lệ thật (1 đơn vị = 1 m, trục Y hướng lên) tại toạ độ thật.
 * - three.js chỉ tải (dynamic import) khi lớp được thêm vào bản đồ → trang đầu không nặng thêm.
 * - Chỉ tải GLB khi mô hình nằm gần khung nhìn và zoom ≥ minZoom − 0,5; chỉ vẽ ≤ MAX_VISIBLE mô hình gần tâm nhất.
 * - Tải xong gọi `onLoaded(url)` để MapView ẩn ảnh SVG thay thế; giải phóng thì `onUnloaded(url)`. Tải lỗi → giữ ảnh SVG.
 */
export function createLandmark3DLayer(onLoaded: (url: string) => void, onUnloaded: (url: string) => void): Landmark3DLayer {
  let map: Map;
  let three: typeof import('three') | null = null;
  let loader: { load: (url: string, ok: (g: { scene: Group }) => void, p: undefined, fail: () => void) => void } | null = null;
  let renderer: WebGLRenderer | null = null;
  let camera: Camera | null = null;
  let projection: Matrix4 | null = null;
  let modelMatrix: Matrix4 | null = null;
  const known = new globalThis.Map<string, Landmark3D>();
  const loaded = new globalThis.Map<string, Entry>();
  const loading = new Set<string>();
  const failed = new Set<string>();
  let removed = false;

  const near = (cfg: Landmark3D, pad = VIEW_PAD_DEG) => {
    const b = map.getBounds();
    return cfg.lng >= b.getWest() - pad && cfg.lng <= b.getEast() + pad && cfg.lat >= b.getSouth() - pad && cfg.lat <= b.getNorth() + pad;
  };
  const distToCenter = (cfg: Landmark3D) => {
    const c = map.getCenter();
    return Math.hypot(cfg.lng - c.lng, cfg.lat - c.lat);
  };

  function pump() {
    if (!three || !loader || removed) return;
    const zoom = map.getZoom();
    const wanted = [...known.values()]
      .filter((cfg) => !loaded.has(cfg.url) && !loading.has(cfg.url) && !failed.has(cfg.url) && zoom >= cfg.minZoom - 0.5 && near(cfg))
      .sort((a, b) => distToCenter(a) - distToCenter(b));
    for (const cfg of wanted) {
      if (loading.size >= MAX_LOADING) break;
      loading.add(cfg.url);
      loader.load(
        cfg.url,
        (gltf) => {
          loading.delete(cfg.url);
          if (removed || !three) return;
          loaded.set(cfg.url, { cfg, scene: buildScene(three, gltf.scene, cfg) });
          onLoaded(cfg.url);
          evict();
          map.triggerRepaint();
          pump();
        },
        undefined,
        () => {
          loading.delete(cfg.url);
          failed.add(cfg.url); // không thử lại trong phiên này → giữ ảnh SVG
          pump();
        },
      );
    }
  }

  /** Giữ tối đa MAX_CACHED mô hình: giải phóng mô hình xa tâm màn hình nhất */
  function evict() {
    if (loaded.size <= MAX_CACHED) return;
    const far = [...loaded.values()].sort((a, b) => distToCenter(b.cfg) - distToCenter(a.cfg));
    for (const e of far.slice(0, loaded.size - MAX_CACHED)) {
      disposeScene(e.scene);
      loaded.delete(e.cfg.url);
      onUnloaded(e.cfg.url);
    }
  }

  const onMoveEnd = () => pump();

  return {
    id: LANDMARK_3D_LAYER,
    type: 'custom',
    renderingMode: '3d',

    setModels(models) {
      for (const m of models) known.set(m.url, m);
      pump();
    },

    isLoaded(url) {
      return loaded.has(url);
    },

    onAdd(m, gl) {
      map = m;
      map.on('moveend', onMoveEnd);
      void (async () => {
        try {
          const [THREE, { GLTFLoader }] = await Promise.all([import('three'), import('three/examples/jsm/loaders/GLTFLoader.js')]);
          if (removed) return;
          three = THREE;
          camera = new THREE.Camera();
          projection = new THREE.Matrix4();
          modelMatrix = new THREE.Matrix4();
          renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
          renderer.autoClear = false;
          loader = new GLTFLoader();
          pump();
        } catch {
          /* Không tạo được renderer (WebGL hạn chế) → giữ ảnh SVG */
        }
      })();
    },

    render(_gl, args: CustomRenderMethodInput) {
      if (!renderer || !camera || !projection || !modelMatrix || loaded.size === 0) return;
      const zoom = map.getZoom();
      const visible = [...loaded.values()]
        .filter(({ cfg }) => zoom >= cfg.minZoom && near(cfg))
        .sort((a, b) => distToCenter(a.cfg) - distToCenter(b.cfg))
        .slice(0, MAX_VISIBLE);
      if (visible.length === 0) return;
      projection.fromArray(args.defaultProjectionData.mainMatrix);
      for (const { cfg, scene } of visible) {
        modelMatrix.fromArray(map.transform.getMatrixForModel([cfg.lng, cfg.lat], cfg.altitude));
        camera.projectionMatrix.copy(projection).multiply(modelMatrix);
        renderer.resetState();
        renderer.render(scene, camera);
      }
    },

    onRemove() {
      removed = true;
      map.off('moveend', onMoveEnd);
      for (const { scene } of loaded.values()) disposeScene(scene);
      loaded.clear();
      renderer?.dispose();
      renderer = null;
    },
  };
}

/** Cảnh riêng cho 1 mô hình: đèn trời + nắng chéo (mô hình không có texture, chỉ màu vật liệu) */
function buildScene(THREE: typeof import('three'), model: Group, cfg: Landmark3D): Scene {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcdb892, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(-0.6, 1, 0.8);
  scene.add(sun);
  const root = new THREE.Group();
  root.rotation.y = (cfg.rotationDeg * Math.PI) / 180; // xoay quanh trục đứng (Y của glTF)
  root.add(model);
  scene.add(root);
  return scene;
}

function disposeScene(scene: Scene) {
  scene.traverse((obj) => {
    const mesh = obj as { geometry?: { dispose(): void }; material?: { dispose(): void } | { dispose(): void }[] };
    mesh.geometry?.dispose();
    (Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []).forEach((mat) => mat.dispose());
  });
}
