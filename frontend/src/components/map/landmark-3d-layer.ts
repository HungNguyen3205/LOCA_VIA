import maplibregl, { type CustomLayerInterface, type CustomRenderMethodInput, type Map as MapLibreMap } from 'maplibre-gl';
import { createRegionalBridges, type DeckExtent } from './regional-bridges';
import bridgeWays from './da-nang-bridges.json';
import type * as THREE_NS from 'three';
import type { Landmark, Landmark3DModel } from './landmarks';
import { adjustDeckClearance, bindHillside, fitRiverCrossing } from './landmark-grounding';

import {
  applyComicStyle,
  configureComicRenderer,
  setupHanBridgeSwing,
  styleDragonBridgeComic,
  styleHanBridgeComic,
  updateComicInkForZoom,
  type HanBridgeSwingController,
} from './comic-3d';
import { createModelShadows } from './model-shadows';

type ThreeModule = typeof THREE_NS;

type Placement = Pick<Landmark, 'id' | 'lng' | 'lat' | 'model3d'> & { extent?: [number, number, number, number] };

export interface LandmarkWith3D extends Placement {
  model3d: Landmark3DModel;
}

interface ModelEntry {
  landmark: LandmarkWith3D;
  scene: THREE_NS.Scene;
  modelMatrix: THREE_NS.Matrix4;
  minZoom: number;
  extent: maplibregl.LngLatBounds;
  loaded: boolean;
  requestModel?: () => void;
  updateRelief?: (zoom: number) => void;
  swing?: HanBridgeSwingController | null;
}

export interface Landmarks3DLayer extends CustomLayerInterface {
  /** Mở (90°) hoặc đóng (0°) nhịp giữa Cầu Sông Hàn bằng Tween/Lerp */
  triggerHanBridgeSwing: (open: boolean) => boolean;
}

const DEFAULT_MIN_ZOOM = 12;
/** Đệm ~650 m quanh khung nhìn để cầu dài (700 m) ở góc nghiêng lớn không bị ẩn sớm ở mép màn hình */
const CULL_PADDING_DEG = 0.006;

/**
 * Tạo một Custom WebGL Layer duy nhất trên MapLibre v5 để vẽ các cột mốc 3D (glTF/GLB)
 * bằng Three.js dùng chung ngữ cảnh WebGL của bản đồ:
 * - Lazy-load `three` + `GLTFLoader` ở client để không làm phình bundle khởi tạo và không chạy khi SSR.
 * - Mỗi mô hình được giữ ở hệ toạ độ cục bộ quanh (0,0,0) và nhân ma trận Mercator phía CPU → không rung hình ở zoom lớn.
 * - Không gọi `triggerRepaint()` liên tục trong `render()` (mô hình tĩnh chỉ vẽ lại khi camera đổi hoặc tải xong) để tiết kiệm pin di động.
 */
export function createLandmarks3DLayer(
  landmarks: Placement[],
  onModelReady?: (landmarkId: string) => void,
  comic = false,
  onDecks?: (decks: readonly DeckExtent[]) => void,
): Landmarks3DLayer | null {
  const targets = landmarks.filter((lm): lm is LandmarkWith3D => Boolean(lm.model3d));
  if (targets.length === 0) return null;

  let disposed = false;
  let map: MapLibreMap | null = null;
  let three: ThreeModule | null = null;
  let renderer: THREE_NS.WebGLRenderer | null = null;
  let camera: THREE_NS.Camera | null = null;
  let mapMatrix: THREE_NS.Matrix4 | null = null;
  let regional: ReturnType<typeof createRegionalBridges> | undefined;
  let entries: ModelEntry[] = [];
  let shadows: ReturnType<typeof createModelShadows> | undefined;
  // Change vector filters only after navigation and lazy geometry creation settle.
  function syncDecks() { onDecks?.(regional?.visible ?? []); }
  let lastWidth = 0;
  let lastHeight = 0;
  let lastSwingTick = 0;
  let pendingSwingOpen = false;

  function buildModelMatrix(THREE: ThreeModule, lm: LandmarkWith3D): THREE_NS.Matrix4 {
    const { metersPerUnit, heightScale = 1, widthScale = 1, rotationDeg, altitude = 0 } = lm.model3d;
    const merc = maplibregl.MercatorCoordinate.fromLngLat([lm.lng, lm.lat], altitude);
    const m2merc = merc.meterInMercatorCoordinateUnits();
    // Scale theo hệ trục cục bộ của model (X: chiều dài, Y: chiều cao, Z: chiều rộng) TRƯỚC khi xoay để không bị méo xiên;
    // xoay +90° quanh X đưa Y-up → Z-up (ENU), xoay Z theo hướng cầu, rồi đổi sang Mercator (+Y Nam).
    const localScale = new THREE.Matrix4().makeScale(
      metersPerUnit,
      metersPerUnit * heightScale,
      metersPerUnit * widthScale,
    );
    const rotX = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    const rotZ = new THREE.Matrix4().makeRotationZ((rotationDeg * Math.PI) / 180);
    return new THREE.Matrix4()
      .makeTranslation(merc.x, merc.y, merc.z)
      .scale(new THREE.Vector3(m2merc, -m2merc, m2merc))
      .multiply(rotZ)
      .multiply(rotX)
      .multiply(localScale);
  }

  function createLighting(THREE: ThreeModule, scene: THREE_NS.Scene) {
    // Ánh sáng ấm khớp bảng màu vàng kem + sông xanh pastel của bản đồ Locavia (thang cường độ vật lý Three r155+)
    const hemi = new THREE.HemisphereLight(0xfff9ec, 0x9ec5e6, 1.5);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff2d6, 2.1);
    sun.position.set(160, 260, 140);
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0xd9ecff, 0.7);
    fill.position.set(-140, 110, -120);
    scene.add(fill);
  }

  function disposeObject(root: THREE_NS.Object3D) {
    root.traverse((obj) => {
      const mesh = obj as THREE_NS.Mesh;
      if ('isInstancedMesh' in mesh) (mesh as THREE_NS.InstancedMesh).dispose();
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (three && 'map' in m && m.map instanceof three.Texture) m.map.dispose();
          if (three && m instanceof three.MeshToonMaterial) m.gradientMap?.dispose();
          m.dispose();
        }
      }
    });
  }

  async function init(mapInstance: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    try {
      const [THREE, { GLTFLoader }] = await Promise.all([
        import('three'),
        import('three/examples/jsm/loaders/GLTFLoader.js'),
      ]);
      if (disposed) return;

      three = THREE;
      camera = new THREE.Camera();
      mapMatrix = new THREE.Matrix4();
      renderer = new THREE.WebGLRenderer({
        canvas: mapInstance.getCanvas(),
        context: gl,
        antialias: !comic,
      });
      renderer.autoClear = false;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      configureComicRenderer(renderer, { sharedCanvas: true });
      mapInstance.on('idle', syncDecks);
      regional = createRegionalBridges(THREE, bridgeWays, point => maplibregl.MercatorCoordinate.fromLngLat(point));
      mapInstance.triggerRepaint();
      if (mapInstance.getPixelRatio() > 1.5) mapInstance.setPixelRatio(1.5);

      shadows = createModelShadows(THREE);
      const loader = new GLTFLoader();
      const waterLayer = mapInstance.getStyle().layers.find(
        layer => layer.type === 'fill' && 'source-layer' in layer && layer['source-layer'] === 'water',
      );
      const waterPaint = waterLayer?.type === 'fill' ? waterLayer.paint?.['fill-color'] : undefined;
      const waterColor = typeof waterPaint === 'string' ? waterPaint : undefined;
      entries = targets.map((landmark) => {
        const scene = new THREE.Scene();
        createLighting(THREE, scene);
        return {
          landmark,
          scene,
          modelMatrix: buildModelMatrix(THREE, landmark),
          minZoom: landmark.model3d.minZoom ?? DEFAULT_MIN_ZOOM,
          extent: new maplibregl.LngLatBounds(landmark.extent ?? [
            landmark.lng - CULL_PADDING_DEG, landmark.lat - CULL_PADDING_DEG,
            landmark.lng + CULL_PADDING_DEG, landmark.lat + CULL_PADDING_DEG,
          ]),
          loaded: false,
        };
      });

      for (const entry of entries) {
        const load = () => loader.load(
          entry.landmark.model3d.url,
          (gltf) => {
            if (disposed) {
              disposeObject(gltf.scene);
              return;
            }
            if (entry.landmark.model3d.lowerDeck) {
              const { deckBottomY, targetClearanceY } = entry.landmark.model3d.lowerDeck;
              adjustDeckClearance(gltf.scene, deckBottomY, targetClearanceY);
            }
            fitRiverCrossing(THREE, gltf.scene, entry.landmark.id, entry.landmark.model3d, waterColor);
            const updateRelief = bindHillside(gltf.scene);
            if (updateRelief) entry.updateRelief = updateRelief;
            gltf.scene.traverse((obj) => {
              obj.frustumCulled = comic || Boolean(entry.landmark.extent);
            });
            const model = entry.landmark.model3d;
            // A single bounding-box shadow would darken the entire interchange, hillside or river bend.
            if (!updateRelief && entry.landmark.id !== 'cau-vuot-nga-ba-hue'
              && entry.landmark.id !== 'cau-tinh-yeu') {
              // The exhibition gate and hall have separate footprints across the forecourt.
              const perInstance = entry.landmark.id === 'nhu-nguyet-carts'
                || entry.landmark.id === 'trung-tam-trien-lam';
              shadows?.attach(entry.scene, gltf.scene, perInstance,
                model.metersPerUnit * (model.heightScale ?? 1));
            }
            if (comic && !model.bakedComic) {
              if (entry.landmark.id === 'cau-song-han') styleHanBridgeComic(THREE, gltf.scene);
              if (entry.landmark.id === 'cau-rong') styleDragonBridgeComic(THREE, gltf.scene);
              applyComicStyle(gltf.scene, { three: THREE, outline: 'auto' });
            }
            if (entry.landmark.id === 'cau-song-han') {
              entry.swing = setupHanBridgeSwing(THREE, gltf.scene);
              if (pendingSwingOpen && entry.swing) entry.swing.setTargetAngle(Math.PI / 2);
            }
            entry.scene.add(gltf.scene);
            entry.loaded = true;
            onModelReady?.(entry.landmark.id);
            map?.triggerRepaint();
          },
          undefined,
          () => {
            // Tải lỗi → giữ nguyên icon SVG 2D dự phòng, không làm hỏng bản đồ
          },
        );
        entry.requestModel = load;

      }
      mapInstance.triggerRepaint();
    } catch {
      // Trình duyệt không khởi tạo được WebGLRenderer → bỏ qua lớp 3D, giữ SVG 2D
    }
  }

  return {
    id: 'locavia-landmarks-3d',
    type: 'custom',
    renderingMode: '3d',

    triggerHanBridgeSwing(open: boolean) {
      pendingSwingOpen = open;
      const han = entries.find(e => e.landmark.id === 'cau-song-han');
      if (!han?.swing) return false;
      han.swing.setTargetAngle(open ? Math.PI / 2 : 0);
      lastSwingTick = performance.now();
      map?.triggerRepaint();
      return true;
    },

    onAdd(mapInstance, gl) {
      map = mapInstance;
      void init(mapInstance, gl);
    },

    render(gl, options: CustomRenderMethodInput) {
      if (disposed || !map || !three || !renderer || !camera || !mapMatrix) return;

      const zoom = map.getZoom();
      const bounds = map.getBounds();
      const inView = entries.filter(entry => zoom >= entry.minZoom && bounds.intersects(entry.extent));
      const decks = regional?.prepare(bounds, zoom, () => map?.triggerRepaint());
      if (inView.length === 0 && !decks) return;
      for (const entry of inView) {
        if (!entry.requestModel) continue;
        entry.requestModel();
        entry.requestModel = undefined;
      }


      // Đồng bộ viewport khi cửa sổ đổi kích thước hoặc xoay màn hình (không chạm canvas.width/height của MapLibre)
      if (gl.drawingBufferWidth !== lastWidth || gl.drawingBufferHeight !== lastHeight) {
        lastWidth = gl.drawingBufferWidth;
        lastHeight = gl.drawingBufferHeight;
        renderer.setViewport(0, 0, lastWidth, lastHeight);
      }

      mapMatrix.fromArray(options.defaultProjectionData.mainMatrix);
      renderer.resetState();
      if (decks) regional?.render(renderer, camera, mapMatrix);

      const now = performance.now();
      const dtMs = lastSwingTick ? now - lastSwingTick : 16;
      let animating = false;

      for (const entry of inView) {
        if (!entry.loaded) continue;
        entry.updateRelief?.(zoom);
        if (comic && !entry.landmark.model3d.bakedComic) updateComicInkForZoom(entry.scene, zoom);
        if (entry.swing?.step(dtMs)) animating = true;
        camera.projectionMatrix.multiplyMatrices(mapMatrix, entry.modelMatrix);
        renderer.render(entry.scene, camera);
      }

      if (animating) {
        lastSwingTick = now;
        map.triggerRepaint();
      } else {
        lastSwingTick = 0;
      }
    },

    onRemove() {
      disposed = true;
      for (const entry of entries) disposeObject(entry.scene);
      entries = [];
      map?.off('idle', syncDecks);
      regional?.dispose();
      regional = undefined;
      shadows?.dispose();
      renderer?.dispose();
      renderer = null;
      camera = null;
      mapMatrix = null;
      three = null;
      map = null;
    },
  };
}
