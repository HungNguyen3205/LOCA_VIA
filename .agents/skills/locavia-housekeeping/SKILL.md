---
name: locavia-housekeeping
description: Giữ repo Locavia gọn, không để rác vào git. Dùng TRƯỚC MỌI commit, khi tạo file mới, khi thấy file lạ trong `git status`, hoặc khi người dùng yêu cầu dọn dẹp dự án.
---

# Locavia housekeeping

Mục tiêu: mỗi file trong git đều thuộc về sản phẩm, tài liệu hoặc cấu hình cần thiết. Không có file nháp, file trùng, file sinh ra tự động.

## Khi tạo file

- Nháp, log, ảnh chụp màn hình, output thử nghiệm, script dùng 1 lần → `.agents/tmp/` (đã ignore) hoặc thư mục tạm hệ điều hành.
- Trước khi tạo file mới: tìm xem đã có file làm việc đó chưa (`rg`, Glob). Có rồi → sửa file cũ.
- Không tạo bản sao kiểu `*.bak`, `*.old`, `*-copy.*`, `*-v2.*`, `test2.ts`. Git đã giữ lịch sử.
- Đặt file đúng chỗ theo bản đồ thư mục trong `.agents/PROJECT.md`. Không thêm file vào gốc repo nếu không thật cần.

## Kiểm tra trước commit (bắt buộc)

Chạy `node scripts/check-clean.mjs` – script báo các file đáng ngờ đang được git theo dõi hoặc sắp commit. Sau đó:

1. `git status --short` – đọc từng dòng `??` (file mới) và `A`.
2. Với mỗi file mới, tự hỏi: *người khác trong nhóm có cần file này không?*
   - Không → xoá, hoặc chuyển vào `.agents/tmp/`.
   - Là file sinh tự động / phụ thuộc máy → thêm pattern vào `.gitignore`.
3. `git diff --cached --stat` – không có file lớn bất thường (ảnh > 1 MB, JSON dữ liệu khổng lồ, model AI).
4. Không có `console.log` debug, code bị comment-out, `TODO` vô nghĩa vừa thêm.
5. Không commit `.env`, khoá API, mật khẩu thật.

## Không bao giờ commit

`node_modules/`, `dist/`, `.next/`, `*.tsbuildinfo`, `.env`, `*.log`, `.agents/tmp/`, `.agents/skills/<skill tải từ GitHub>/`, `.claude/skills/`, `.claude/settings.local.json`, `ml/artifacts/`, `ml/.venv/`, `__pycache__/`, dump database, ảnh chụp màn hình.

## Dọn dẹp khi được yêu cầu

1. Liệt kê ứng viên: file không được import ở đâu (`rg` tên file), module/trang trống không dùng, dependency không dùng trong `package.json`.
2. **Trình danh sách cho người dùng duyệt trước khi xoá** – không tự xoá hàng loạt.
3. Xoá xong → `npm run lint` và `npm run dev` để chắc không gãy.
4. Ghi vào báo cáo (skill `locavia-report`) những gì đã xoá và lý do.
