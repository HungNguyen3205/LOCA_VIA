// Chạy Locavia bằng 1 lệnh `npm run dev` – giống dự án DatVeXeONL:
// spawn song song backend (NestJS) + frontend (Next.js); frontend proxy /api → backend.
// Một tiến trình dừng hoặc Ctrl+C thì tắt cả hai.
//
//   npm run dev                # backend + frontend
//   npm run dev -- backend     # chỉ chạy backend (hoặc: frontend)
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";

const root = process.cwd();
const env = process.env;
const pg = {
  host: env.POSTGRES_HOST || "localhost",
  port: Number(env.POSTGRES_PORT || 5432),
  user: env.POSTGRES_USER || "locavia",
  pass: env.POSTGRES_PASSWORD || "locavia",
  db: env.POSTGRES_DB || "locavia",
};
const API_PORT = env.API_PORT || "4000";
const AI_PORT = env.AI_PORT || "8000";

function resolveAiPython() {
  const candidates = [
    env.AI_PYTHON,
    join(root, "ml/inference/.venv/Scripts/python.exe"),
    join(root, "ml/inference/.venv/bin/python"),
    "D:\\AI\\AI-locavia\\.venv-inference\\Scripts\\python.exe",
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p)) || null;
}

const AI_PYTHON = resolveAiPython();

const APPS = [
  {
    name: "backend",
    cwd: "backend",
    bin: "node_modules/@nestjs/cli/bin/nest.js",
    args: ["start", "--watch", "--preserveWatchOutput"],
    env: {
      PORT: API_PORT,
      DATABASE_URL: env.DATABASE_URL || `postgresql://${pg.user}:${pg.pass}@${pg.host}:${pg.port}/${pg.db}`,
    },
  },
  {
    name: "frontend",
    cwd: "frontend",
    bin: "node_modules/next/dist/bin/next",
    args: ["dev", "-p", env.WEB_PORT || "3000"],
    env: { BACKEND_URL: env.BACKEND_URL || `http://localhost:${API_PORT}` },
  },
  {
    name: "ai",
    cwd: "ml/inference",
    cmd: AI_PYTHON,
    bin: "inference_api.py",
    args: [],
    optional: true,
    env: { PYTHONUNBUFFERED: "1", PYTHONUTF8: "1" },
  },
];

if (!existsSync(join(root, "node_modules/.pnpm"))) {
  console.error("Chưa cài dependencies. Chạy `npm run setup` trước (xem README.md).");
  process.exit(1);
}

const picked = process.argv.slice(2);
const unknown = picked.filter((p) => !APPS.some((a) => a.name === p));
if (unknown.length) {
  console.error(`Không có: ${unknown.join(", ")}. Chọn: ${APPS.map((a) => a.name).join(", ")}`);
  process.exit(1);
}
const apps = picked.length ? APPS.filter((a) => picked.includes(a.name)) : APPS;

// Cảnh báo nếu chưa bật PostgreSQL (backend vẫn khởi động được)
if (apps.some((a) => a.name === "backend")) {
  await new Promise((resolve) => {
    const sock = createConnection({ host: pg.host, port: pg.port });
    sock.setTimeout(1500);
    const warn = () => {
      console.warn(
        `\x1b[33m[dev] Không kết nối được PostgreSQL tại ${pg.host}:${pg.port}. ` +
          `API cần database sẽ lỗi – xem mục "Database" trong README.md.\x1b[0m`,
      );
      sock.destroy();
      resolve();
    };
    sock.on("connect", () => (sock.end(), resolve()));
    sock.on("error", warn);
    sock.on("timeout", warn);
  });
}

// Build gói dùng chung trước
const tsc = join(root, "shared/node_modules/typescript/bin/tsc");
const build = spawn(process.execPath, [tsc, "-p", "tsconfig.json"], { cwd: join(root, "shared"), stdio: "inherit" });
const buildCode = await new Promise((r) => build.on("exit", r));
if (buildCode !== 0) process.exit(buildCode ?? 1);

const COLORS = { backend: 35, frontend: 36, ai: 32 };
const width = Math.max(...apps.map((a) => a.name.length));
const children = [];
let stopping = false;

function prefixed(stream, out, label) {
  let buf = "";
  stream.on("data", (chunk) => {
    buf += chunk;
    const lines = buf.split(/\r?\n/);
    buf = lines.pop();
    for (const line of lines) out.write(`${label} ${line}\n`);
  });
}

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) c.kill();
  setTimeout(() => process.exit(code), 500).unref();
}

for (const app of apps) {
  const cwd = join(root, app.cwd);
  const bin = join(cwd, app.bin);
  const runner = app.cmd || process.execPath;
  if (app.optional && !app.cmd) {
    console.warn(
      `\x1b[33m[ai] Không tìm thấy Python venv (.venv hoặc D:\\AI\\AI-locavia\\.venv-inference) – bỏ qua AI service.\x1b[0m`,
    );
    continue;
  }
  if (!existsSync(bin)) {
    console.error(`[${app.name}] thiếu ${app.bin} – chạy lại \`npm run setup\`.`);
    process.exit(1);
  }
  const child = spawn(runner, [bin, ...app.args], {
    cwd,
    env: { ...env, NODE_ENV: "development", FORCE_COLOR: "1", ...app.env },
  });
  const label = `\x1b[${COLORS[app.name]}m${app.name.padEnd(width)} |\x1b[0m`;
  prefixed(child.stdout, process.stdout, label);
  prefixed(child.stderr, process.stderr, label);
  child.on("error", (e) => {
    console.error(`${label} ${e.message}`);
    stop(1);
  });
  child.on("exit", (code) => {
    if (!stopping) console.error(`${label} đã dừng (code ${code}) – tắt toàn bộ.`);
    stop(code || 0);
  });
  children.push(child);
}

console.log(`\n[dev] Web: http://localhost:3000  ·  API: http://localhost:${API_PORT}/api/health  ·  AI: http://127.0.0.1:${AI_PORT}/health  ·  Ctrl+C để dừng\n`);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop());
