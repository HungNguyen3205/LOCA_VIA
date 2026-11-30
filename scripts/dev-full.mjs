// Chạy toàn bộ Locavia bằng 1 lệnh `npm run dev` – không cần Docker.
// Cách làm giống dự án DatVeXeONL: script Node spawn các tiến trình con song song,
// một tiến trình chết hoặc Ctrl+C thì tắt hết.
//
//   npm run dev                          # web + gateway + 6 service
//   npm run dev -- places-service web    # chỉ chạy các phần được chọn
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";

const root = process.cwd();
const env = process.env;
const pgHost = env.POSTGRES_HOST || "localhost";
const pgPort = Number(env.POSTGRES_PORT || 5432);
const pgUser = env.POSTGRES_USER || "locavia";
const pgPass = env.POSTGRES_PASSWORD || "locavia";
const dbUrl = (db) => `postgresql://${pgUser}:${pgPass}@${pgHost}:${pgPort}/${db}`;
const url = (port) => `http://localhost:${port}`;

const nest = (name, port, db, extra = {}) => ({
  name,
  cwd: `services/${name}`,
  bin: "node_modules/@nestjs/cli/bin/nest.js",
  args: ["start", "--watch", "--preserveWatchOutput"],
  env: { PORT: String(port), DATABASE_URL: db ? dbUrl(db) : undefined, ...extra },
});

const APPS = [
  {
    name: "web",
    cwd: "apps/web",
    bin: "node_modules/next/dist/bin/next",
    args: ["dev", "-p", "3000"],
    env: { NEXT_PUBLIC_API_URL: env.NEXT_PUBLIC_API_URL || url(4000) },
  },
  nest("api-gateway", 4000, null, {
    AUTH_SERVICE_URL: url(4001),
    PLACES_SERVICE_URL: url(4002),
    CHECKIN_SERVICE_URL: url(4003),
    FEEDBACK_SERVICE_URL: url(4004),
    GUIDE_SERVICE_URL: url(4005),
    ASSISTANT_SERVICE_URL: url(4006),
  }),
  nest("auth-service", 4001, "auth_db"),
  nest("places-service", 4002, "places_db"),
  nest("checkin-service", 4003, "checkin_db", { PLACES_SERVICE_URL: url(4002) }),
  nest("feedback-service", 4004, "feedback_db", { CHECKIN_SERVICE_URL: url(4003) }),
  nest("guide-service", 4005, "guide_db"),
  nest("assistant-service", 4006, "assistant_db", { PLACES_SERVICE_URL: url(4002) }),
];

// ---- 1. Kiểm tra đã cài dependencies chưa ----
if (!existsSync(join(root, "node_modules/.pnpm"))) {
  console.error("Chưa cài dependencies. Chạy `npm run setup` trước (xem README.md).");
  process.exit(1);
}

// ---- 2. Chọn phần cần chạy ----
const picked = process.argv.slice(2);
const unknown = picked.filter((p) => !APPS.some((a) => a.name === p));
if (unknown.length) {
  console.error(`Không có: ${unknown.join(", ")}. Có thể chọn: ${APPS.map((a) => a.name).join(", ")}`);
  process.exit(1);
}
const apps = picked.length ? APPS.filter((a) => picked.includes(a.name)) : APPS;

// ---- 3. Cảnh báo nếu chưa bật PostgreSQL (service vẫn khởi động được) ----
await new Promise((resolve) => {
  const sock = createConnection({ host: pgHost, port: pgPort });
  sock.setTimeout(1500);
  const warn = () => {
    console.warn(
      `\x1b[33m[dev] Không kết nối được PostgreSQL tại ${pgHost}:${pgPort}. ` +
        `Các API cần database sẽ lỗi – xem mục "Cài PostgreSQL" trong README.md.\x1b[0m`,
    );
    sock.destroy();
    resolve();
  };
  sock.on("connect", () => (sock.end(), resolve()));
  sock.on("error", warn);
  sock.on("timeout", warn);
});

// ---- 4. Build gói dùng chung (@locavia/shared) ----
const tsc = join(root, "packages/shared/node_modules/typescript/bin/tsc");
const build = spawn(process.execPath, [tsc, "-p", "tsconfig.json"], {
  cwd: join(root, "packages/shared"),
  stdio: "inherit",
});
const buildCode = await new Promise((r) => build.on("exit", r));
if (buildCode !== 0) process.exit(buildCode ?? 1);

// ---- 5. Spawn các tiến trình, gắn tiền tố tên vào log ----
const COLORS = [36, 35, 32, 33, 34, 91, 92, 93, 94, 95];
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

apps.forEach((app, i) => {
  const cwd = join(root, app.cwd);
  const bin = join(cwd, app.bin);
  if (!existsSync(bin)) {
    console.error(`[${app.name}] thiếu ${app.bin} – chạy lại \`npm run setup\`.`);
    process.exit(1);
  }
  const childEnv = { ...env, NODE_ENV: "development", FORCE_COLOR: "1" };
  for (const [k, v] of Object.entries(app.env)) if (v !== undefined) childEnv[k] = v;

  const child = spawn(process.execPath, [bin, ...app.args], { cwd, env: childEnv });
  const label = `\x1b[${COLORS[i % COLORS.length]}m${app.name.padEnd(width)} |\x1b[0m`;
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
});

console.log(`\n[dev] Web: http://localhost:3000  ·  API: http://localhost:4000/health  ·  Ctrl+C để dừng\n`);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop());
