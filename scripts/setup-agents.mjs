// Cài skill cho AI + git hook: `npm run skills` (cũng chạy trong `npm run setup`).
// 1. Khôi phục skill từ GitHub theo skills-lock.json vào .agents/skills/ (không đưa lên git)
// 2. Liên kết skill riêng của dự án (.agents/skills/locavia-*) cho Claude Code (.claude/skills/)
// 3. Bật git hook nhắc AI đọc lại .agents/STATUS.md sau mỗi lần pull
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";

const root = process.cwd();
const run = (cmd) => execSync(cmd, { stdio: "inherit", cwd: root });

console.log("[agents] Khôi phục skill từ skills-lock.json…");
try {
  run("npx -y skills experimental_install -a claude-code codex -y");
} catch {
  console.warn("[agents] Không cài được skill từ GitHub (mất mạng?). Bỏ qua, chạy lại `npm run skills` sau.");
}

const src = join(root, ".agents/skills");
const dest = join(root, ".claude/skills");
mkdirSync(dest, { recursive: true });
for (const name of readdirSync(src)) {
  if (!name.startsWith("locavia-")) continue;
  const link = join(dest, name);
  if (existsSync(link)) continue;
  // junction trên Windows không cần quyền admin
  symlinkSync(resolve(src, name), link, process.platform === "win32" ? "junction" : "dir");
  console.log(`[agents] Liên kết ${name} → .claude/skills/`);
}

if (existsSync(join(root, ".git"))) {
  run("git config core.hooksPath .githooks");
  console.log("[agents] Đã bật git hook (.githooks/post-merge).");
}
console.log("[agents] Xong. AI hãy đọc AGENTS.md để bắt đầu.");
