# .agents – không gian làm việc của AI

Thư mục dành cho AI agent của cả nhóm (Claude Code, Codex, Cursor…) đọc để hiểu dự án và làm tiếp công việc của nhau.

| File / thư mục | Nội dung | Khi nào đọc |
|---|---|---|
| [RULES.md](RULES.md) | Nguyên tắc bắt buộc: đọc lại sau pull, báo cáo, không tạo rác | Đầu mỗi phiên |
| [STATUS.md](STATUS.md) | Bảng tiến độ: đã xong, đang làm, việc tiếp theo, quyết định còn mở | Đầu mỗi phiên **và sau mỗi `git pull`** |
| [PROJECT.md](PROJECT.md) | Bối cảnh sản phẩm, kiến trúc, bản đồ thư mục, quy ước code | Đầu mỗi phiên; khi chạm vào phần chưa quen |
| [reports/](reports/) | Báo cáo của từng lần làm việc (mỗi việc 1 file) | Sau `git pull`: đọc các file mới |
| [skills/](skills/) | Skill cho AI. `locavia-*` là skill riêng của dự án (có trong git); còn lại tải từ GitHub qua `skills-lock.json` (không đưa lên git) | Khi việc khớp với mô tả skill |
| `tmp/` | Nháp tạm của AI – đã bị `.gitignore` | Không cần đọc |

## Skill đang dùng

| Skill | Nguồn | Dùng khi |
|---|---|---|
| `locavia-housekeeping` | dự án | Trước mọi commit; khi tạo file mới; dọn dự án |
| `locavia-report` | dự án | Kết thúc mỗi việc – viết báo cáo, cập nhật STATUS |
| `verification-before-completion` | obra/superpowers | Trước khi nói "đã xong" |
| `systematic-debugging` | obra/superpowers | Khi gặp lỗi, test fail |
| `writing-plans`, `executing-plans` | obra/superpowers | Việc nhiều bước |
| `requesting-code-review`, `receiving-code-review` | obra/superpowers | Trước khi merge; khi nhận review |
| `finishing-a-development-branch` | obra/superpowers | Hoàn tất một nhánh |
| `vercel-react-best-practices`, `vercel-composition-patterns` | vercel-labs/agent-skills | Viết/sửa code React, Next.js trong `frontend/` |
| `web-design-guidelines` | vercel-labs/agent-skills | Rà soát UI, accessibility |

Cài/khôi phục: `npm run skills`. Thêm skill mới từ GitHub: xem mục "Thêm skill" trong [RULES.md](RULES.md#5-skill).
