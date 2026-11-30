# Thiết lập thư mục .agents cho AI của nhóm

- **Ngày:** 2026-12-01
- **Người / AI:** hung / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

Tạo chỗ để AI của mọi thành viên đọc hiểu dự án, bắt buộc báo cáo sau mỗi việc, đọc lại tiến độ sau mỗi `git pull`, và có skill giữ repo gọn. Skill lấy từ GitHub, không đưa vào git.

## Đã làm

- `AGENTS.md` (gốc) + `CLAUDE.md`: điểm vào cho mọi công cụ AI, trỏ tới `.agents/`.
- `.agents/RULES.md`: nguyên tắc – đọc lại sau pull, báo cáo, không tạo rác, cách thêm skill.
- `.agents/STATUS.md`: bảng tiến độ + việc tiếp theo + quyết định còn mở.
- `.agents/PROJECT.md`: bối cảnh sản phẩm, quy tắc nghiệp vụ, bản đồ thư mục, lệnh, quy ước.
- `.agents/reports/_TEMPLATE.md`: mẫu báo cáo.
- Skill riêng: `locavia-housekeeping`, `locavia-report` (trong git).
- Skill từ GitHub (chỉ `skills-lock.json` trong git): 7 skill của `obra/superpowers`, 3 skill của `vercel-labs/agent-skills`.
- `scripts/setup-agents.mjs` (`npm run skills`): khôi phục skill, liên kết skill riêng cho Claude Code, bật git hook.
- `.githooks/post-merge`: sau mỗi pull in nhắc đọc lại STATUS + liệt kê báo cáo mới.
- `scripts/check-clean.mjs` (`npm run check:clean`): phát hiện file rác.
- `.gitignore`: loại `.agents/skills/*` (trừ `locavia-*`), `.agents/tmp/`, `.claude/skills/`, `.claude/settings.local.json`.
- Xoá `infra/compose.dev.yaml` cũ (đã được `infra/compose.yaml` thay thế).

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run skills` | ✅ 10 skill đã cài, 2 skill riêng liên kết vào `.claude/skills/`, `core.hooksPath=.githooks` |
| `npm run check:clean` | ✅ không thấy rác |
| `git status` sau `git add -A` | ✅ chỉ 16–17 file, không có thư mục skill tải về |
| `sh .githooks/post-merge` | ✅ in đúng lời nhắc |

## Chưa xong / vấn đề

- Mỗi thành viên phải chạy `npm run setup` (hoặc `npm run skills`) một lần sau khi clone để có skill và git hook.
- Lệnh `skills experimental_install` của CLI `skills` còn ở mức thử nghiệm.

## Việc tiếp theo cho người sau

- Làm theo mục "Việc tiếp theo" trong `.agents/STATUS.md` (chọn ORM, kết nối PostGIS).
