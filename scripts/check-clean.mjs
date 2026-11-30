// Kiểm tra repo không có rác trước khi commit: `node scripts/check-clean.mjs`
// Xét file đang được git theo dõi + file mới chưa ignore. Thoát mã 1 nếu có vấn đề.
import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).split("\n").filter(Boolean);

const files = [...new Set([...git("ls-files"), ...git("ls-files", "--others", "--exclude-standard")])];

const RULES = [
  [/(^|\/)node_modules\//, "thư mục node_modules"],
  [/(^|\/)(dist|build|\.next|out|coverage)\//, "thư mục build"],
  [/(^|\/)\.env(\..+)?$/, "file .env (có thể chứa bí mật)", (f) => !f.endsWith(".env.example")],
  [/\.(log|tmp|bak|old|orig|swp)$/i, "file tạm / log / bản sao"],
  [/(^|\/)[^/]*(copy|-old|_old|\(\d\))\.[^/]+$/i, "tên file giống bản sao"],
  [/\.tsbuildinfo$/, "file build TypeScript"],
  [/(^|\/)(Thumbs\.db|\.DS_Store)$/, "file hệ điều hành"],
  [/(^|\/)__pycache__\/|\.py[cod]$/, "cache Python"],
  [/^ml\/artifacts\//, "model AI đã train"],
  [/^\.agents\/tmp\//, "nháp của AI"],
  [/^\.claude\/(skills\/|settings\.local\.json)/, "file cục bộ của Claude Code"],
  [/^\.agents\/skills\/(?!locavia-)/, "skill tải từ GitHub (chỉ commit skills-lock.json)"],
  [/(^|\/)(screenshot|ảnh chụp|capture)[^/]*\.(png|jpe?g)$/i, "ảnh chụp màn hình"],
  [/\.(sql\.gz|dump|sqlite|db)$/i, "dump / file database"],
  [/(^|\/)(Dockerfile[^/]*|\.dockerignore|(docker-)?compose[^/]*\.ya?ml)$/i, "dự án không dùng Docker"],
  [/^backend\/uploads\//, "file người dùng upload khi dev"],
];
const ROOT_ALLOWED = new Set([
  ".editorconfig", ".env.example", ".gitattributes", ".gitignore", "AGENTS.md", "CLAUDE.md",
  "README.md", "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "skills-lock.json", "tsconfig.base.json",
]);
const MAX_BYTES = 1024 * 1024;

const problems = [];
for (const f of files) {
  for (const [re, why, extra] of RULES) {
    if (re.test(f) && (!extra || extra(f))) problems.push([f, why]);
  }
  if (!f.includes("/") && !ROOT_ALLOWED.has(f)) problems.push([f, "file mới ở gốc repo – có cần thiết không?"]);
  try {
    if (statSync(f).size > MAX_BYTES && !f.endsWith("pnpm-lock.yaml")) problems.push([f, "file > 1 MB"]);
  } catch {
    /* file đã xoá khỏi ổ đĩa */
  }
}

if (!problems.length) {
  console.log(`✓ Repo gọn: ${files.length} file, không thấy rác.`);
} else {
  console.log(`✗ ${problems.length} vấn đề:`);
  for (const [f, why] of problems) console.log(`  ${f}  ←  ${why}`);
  console.log("\nXoá file, chuyển vào .agents/tmp/, hoặc thêm vào .gitignore. Xem skill locavia-housekeeping.");
  process.exit(1);
}
