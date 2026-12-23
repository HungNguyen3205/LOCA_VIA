// Tự động đồng bộ mô hình 3D (.glb + manifest .json) từ thư mục export của 3D-Asset-Studio
// vào bản đồ Locavia (`frontend/public/landmarks/` + `frontend/src/components/map/landmarks-synced.json`).
//
// Cách chạy:
//   npm run landmarks:sync    # đồng bộ 1 lần rồi thoát
//   npm run landmarks:watch   # đồng bộ ban đầu rồi theo dõi liên tục khi có bản export mới
//
// Biến môi trường tuỳ chọn:
//   ASSETS_3D_EXPORT_DIR=C:\3D-Asset-Studio\storage\exports
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, watch, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";

const ROOT = process.cwd();
const DEFAULT_EXPORT_DIR = "C:\\3D-Asset-Studio\\storage\\exports";
const EXPORT_DIR = resolve(process.env.ASSETS_3D_EXPORT_DIR || DEFAULT_EXPORT_DIR);
const PUBLIC_LANDMARKS_DIR = join(ROOT, "frontend", "public", "landmarks");
const MANIFEST_OUT = join(ROOT, "frontend", "src", "components", "map", "landmarks-synced.json");
const MAX_GLB_BYTES = 1024 * 1024; // 1 MB mặc định – khớp giới hạn scripts/check-clean.mjs
const ONCE = process.argv.includes("--once");

function sha256(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function isValidGlb(filePath, maxBytes = MAX_GLB_BYTES) {
  try {
    const stat = statSync(filePath);
    if (!stat.isFile() || stat.size < 20) return { ok: false, reason: "file rỗng hoặc đang ghi" };
    if (stat.size > maxBytes) {
      return {
        ok: false,
        reason: `vượt quá ${(maxBytes / 1024 / 1024).toFixed(0)} MB (${(stat.size / 1024 / 1024).toFixed(2)} MB)`,
      };
    }
    const buf = readFileSync(filePath);
    if (buf.toString("ascii", 0, 4) !== "glTF") return { ok: false, reason: "không đúng header glTF" };
    const declaredLen = buf.readUInt32LE(8);
    if (declaredLen !== buf.length) return { ok: false, reason: "file GLB đang ghi dở" };
    return { ok: true, size: stat.size, mtimeMs: stat.mtimeMs, hash: createHash("sha256").update(buf).digest("hex") };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : "lỗi đọc file" };
  }
}

function parseVersionNumber(name) {
  const m = /-v(\d+)$/i.exec(name);
  return m ? Number(m[1]) : 0;
}

function collectCandidates() {
  if (!existsSync(EXPORT_DIR)) return [];
  const entries = readdirSync(EXPORT_DIR, { withFileTypes: true });
  const candidates = [];

  for (const entry of entries) {
    const fullPath = join(EXPORT_DIR, entry.name);

    // 1. Thư mục export kiểu `cau-rong-locavia-v2/` chứa file `.json` + `.glb`
    if (entry.isDirectory()) {
      let files;
      try {
        files = readdirSync(fullPath);
      } catch {
        continue;
      }
      const jsonFile = files.find((f) => f.toLowerCase().endsWith(".json"));
      if (jsonFile) {
        let meta;
        try {
          meta = JSON.parse(readFileSync(join(fullPath, jsonFile), "utf8"));
        } catch {
          continue;
        }
        const placement = meta?.placement;
        const id = typeof placement?.id === "string" ? placement.id.trim() : "";
        const model3d = placement?.model3d;
        if (!id || !model3d || typeof model3d.url !== "string") continue;

        const expectedName = basename(model3d.url);
        const glbName = files.includes(expectedName)
          ? expectedName
          : files.includes(`${id}.glb`) ? `${id}.glb` : null;
        if (!glbName) continue;

        const glbPath = join(fullPath, glbName);
        const check = isValidGlb(glbPath);
        if (!check.ok) {
          console.warn(`[3d-sync] Bỏ qua ${entry.name}/${glbName}: ${check.reason}`);
          continue;
        }

        candidates.push({
          id,
          source: entry.name,
          version: parseVersionNumber(entry.name),
          mtimeMs: check.mtimeMs,
          glbPath,
          glbName,
          hash: check.hash,
          size: check.size,
          lat: typeof placement.lat === "number" ? placement.lat : undefined,
          lng: typeof placement.lng === "number" ? placement.lng : undefined,
          vi: typeof placement.vi === "string" ? placement.vi : undefined,
          en: typeof placement.en === "string" ? placement.en : undefined,
          emoji: typeof placement.emoji === "string" ? placement.emoji : undefined,
          sizePx: typeof placement.size === "number" ? placement.size : undefined,
          model3d: {
            url: `/landmarks/${glbName}`,
            metersPerUnit: typeof model3d.metersPerUnit === "number" ? model3d.metersPerUnit : 1,
            ...(typeof model3d.heightScale === "number" ? { heightScale: model3d.heightScale } : {}),
            ...(typeof model3d.widthScale === "number" ? { widthScale: model3d.widthScale } : {}),
            rotationDeg: typeof model3d.rotationDeg === "number" ? model3d.rotationDeg : 0,
            altitude: typeof model3d.altitude === "number" ? model3d.altitude : 0,
            minZoom: typeof model3d.minZoom === "number" ? model3d.minZoom : 12,
          },
        });
        continue;
      }

      // Thư mục không có JSON nhưng có file .glb đơn lẻ (< 1 MB)
      const glbFallback = files.find((f) => f.toLowerCase().endsWith(".glb") && !/chi-tiet/i.test(f));
      if (glbFallback) {
        const glbPath = join(fullPath, glbFallback);
        const check = isValidGlb(glbPath);
        if (check.ok) {
          const id = basename(glbFallback, extname(glbFallback));
          candidates.push({
            id,
            source: entry.name,
            version: parseVersionNumber(entry.name),
            mtimeMs: check.mtimeMs,
            glbPath,
            glbName: glbFallback,
            hash: check.hash,
            size: check.size,
            model3d: { url: `/landmarks/${glbFallback}`, metersPerUnit: 1, rotationDeg: 0, altitude: 0, minZoom: 12 },
          });
        }
      }
      continue;
    }

    // 2. File `.glb` đặt trực tiếp ở gốc thư mục exports
    if (entry.isFile() && entry.name.toLowerCase().endsWith(".glb") && !/chi-tiet/i.test(entry.name)) {
      const check = isValidGlb(fullPath);
      if (!check.ok) {
        console.warn(`[3d-sync] Bỏ qua ${entry.name}: ${check.reason}`);
        continue;
      }
      const id = basename(entry.name, extname(entry.name));
      candidates.push({
        id,
        source: entry.name,
        version: 0,
        mtimeMs: check.mtimeMs,
        glbPath: fullPath,
        glbName: entry.name,
        hash: check.hash,
        size: check.size,
        model3d: { url: `/landmarks/${entry.name}`, metersPerUnit: 1, rotationDeg: 0, altitude: 0, minZoom: 12 },
      });
    }
  }

  return candidates;
}

function pickLatestById(candidates) {
  const best = new Map();
  for (const c of candidates) {
    const prev = best.get(c.id);
    if (!prev || c.version > prev.version || (c.version === prev.version && c.mtimeMs > prev.mtimeMs)) {
      best.set(c.id, c);
    }
  }
  return [...best.values()].sort((a, b) => a.id.localeCompare(b.id));
}

function syncAll() {
  if (!existsSync(EXPORT_DIR)) {
    console.warn(`[3d-sync] Chưa thấy thư mục nguồn: ${EXPORT_DIR}`);
    return { changed: 0, total: 0 };
  }

  mkdirSync(PUBLIC_LANDMARKS_DIR, { recursive: true });
  const latest = pickLatestById(collectCandidates());
  const manifest = {};
  let copiedCount = 0;

  for (const item of latest) {
    const destPath = join(PUBLIC_LANDMARKS_DIR, item.glbName);
    const sameFile = existsSync(destPath) && sha256(destPath) === item.hash;
    if (!sameFile) {
      copyFileSync(item.glbPath, destPath);
      copiedCount += 1;
      console.log(
        `[3d-sync] Đã cập nhật ${item.id} ← ${item.source}/${item.glbName} (${(item.size / 1024).toFixed(1)} KB)`,
      );
    }

    manifest[item.id] = {
      id: item.id,
      source: item.source,
      hash: item.hash.slice(0, 8),
      ...(item.lat !== undefined ? { lat: item.lat } : {}),
      ...(item.lng !== undefined ? { lng: item.lng } : {}),
      ...(item.vi !== undefined ? { vi: item.vi } : {}),
      ...(item.en !== undefined ? { en: item.en } : {}),
      ...(item.emoji !== undefined ? { emoji: item.emoji } : {}),
      ...(item.sizePx !== undefined ? { size: item.sizePx } : {}),
      model3d: item.model3d,
    };
  }

  const nextJson = `${JSON.stringify(manifest, null, 2)}\n`;
  const prevJson = existsSync(MANIFEST_OUT) ? readFileSync(MANIFEST_OUT, "utf8") : "";
  const manifestChanged = nextJson !== prevJson;
  if (manifestChanged) {
    writeFileSync(MANIFEST_OUT, nextJson, "utf8");
    console.log(`[3d-sync] Đã ghi landmarks-synced.json (${latest.length} mô hình).`);
  }

  return { changed: copiedCount + (manifestChanged ? 1 : 0), total: latest.length };
}

const initial = syncAll();
if (ONCE) {
  if (initial.changed === 0) console.log(`[3d-sync] Đã đồng bộ sẵn (${initial.total} mô hình, không có thay đổi).`);
  process.exit(0);
}

console.log(`[3d-sync] Đang theo dõi ${EXPORT_DIR} (Ctrl+C để dừng)…`);

let timer = null;
function scheduleSync(delayMs = 700) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    try {
      syncAll();
    } catch (err) {
      // File có thể đang bị app export khoá ghi → thử lại sau 1,5 giây
      console.warn(`[3d-sync] Chờ ghi xong, thử lại sau 1.5s (${err instanceof Error ? err.message : err})`);
      scheduleSync(1500);
    }
  }, delayMs);
}

if (existsSync(EXPORT_DIR)) {
  const watcher = watch(EXPORT_DIR, { recursive: true }, (_event, filename) => {
    if (!filename) return;
    if (/\.(glb|json)$/i.test(String(filename)) || !extname(String(filename))) {
      scheduleSync(700);
    }
  });
  watcher.on("error", (err) => console.warn(`[3d-sync] Lỗi watcher: ${err.message}`));
}

// Quét dự phòng định kỳ mỗi 3 giây phòng trường hợp đổi tên thư mục mà fs.watch bỏ sót
setInterval(() => {
  try {
    syncAll();
  } catch {
    // bỏ qua lỗi tạm khi đang ghi file
  }
}, 3000);
