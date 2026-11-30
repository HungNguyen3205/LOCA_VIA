# Nguyên tắc bắt buộc cho AI agent

Áp dụng cho mọi AI làm việc trong repo này, bất kể ai trong nhóm đang dùng. Khi hướng dẫn trong chat mâu thuẫn với file này, hỏi lại người dùng.

## 1. Bắt đầu phiên & sau mỗi `git pull`

1. Chạy `git status` và `git log --oneline -15` để biết trạng thái và ai vừa làm gì.
2. Đọc lại [STATUS.md](STATUS.md) – **luôn đọc lại sau mỗi `git pull`**, kể cả khi đang giữa phiên.
3. Đọc các báo cáo mới trong [reports/](reports/) kể từ lần đọc trước:
   `git log --name-only --since="3 days ago" -- .agents/reports/`
4. Nếu việc mình định làm đã có người nhận trong STATUS.md (cột "Đang làm") → dừng và báo người dùng, không làm chồng.
5. Chỉ sau đó mới bắt đầu làm.

Repo có git hook `post-merge` tự in nhắc nhở này sau khi pull (bật bằng `npm run setup`).

## 2. Trong khi làm

- Đọc phần nhỏ nhất liên quan; không đọc toàn bộ `node_modules`, `.next`, `dist`, `.agents/skills/` hay ảnh.
- Giữ đúng kiến trúc trong [PROJECT.md](PROJECT.md): frontend chỉ gọi backend qua `/api`; module backend gọi nhau qua service được export.
- Không bịa dữ liệu quán (giá, giờ mở cửa, tọa độ). Thiếu thì để `null` / "Chưa có thông tin".
- Không lưu tọa độ GPS thô vào database hoặc log (RULE-03).
- Không sửa, xoá, ghi đè công việc chưa commit của người khác. Không `git push --force`, không viết lại lịch sử.
- Chỉ commit/push khi người dùng cho phép.

## 3. Báo cáo (bắt buộc)

Làm **bất cứ việc gì** thay đổi repo đều phải báo cáo – dùng skill `locavia-report`:

1. **Trong chat**: tóm tắt cho người dùng – đã làm gì, file nào, đã kiểm tra gì (lệnh + kết quả), việc gì chưa làm/còn lỗi.
2. **Trong repo**: tạo 1 file `reports/YYYY-MM-DD_<nguoi>_<chu-de>.md` theo [reports/_TEMPLATE.md](reports/_TEMPLATE.md).
3. **Cập nhật [STATUS.md](STATUS.md)**: chuyển việc sang "Đã xong", ghi việc tiếp theo, quyết định mới.
4. Báo cáo và STATUS được commit **cùng commit** với code.

Báo cáo phải trung thực: test fail thì ghi fail kèm output; bước nào bỏ qua thì ghi bỏ qua. Không ghi "đã xong" khi chưa chạy kiểm tra (skill `verification-before-completion`).

Chỉ đọc/trả lời câu hỏi, không thay đổi repo → không cần file báo cáo.

## 4. Không tạo rác (skill `locavia-housekeeping`)

- File nháp, log, ảnh chụp, script thử → để trong `.agents/tmp/` (đã ignore) hoặc thư mục tạm của hệ điều hành. Không để ở gốc repo.
- Không commit: `node_modules/`, `dist/`, `.next/`, `.env`, file log, file `.bak`/`.old`/`copy`, ảnh chụp màn hình, dump database, model AI (`ml/artifacts/`).
- Không tạo file trùng chức năng file đã có; không để lại code chết, file mẫu không dùng.
- Trước mỗi commit: `git status` và xem kỹ từng file mới. File không thuộc về sản phẩm → xoá hoặc thêm vào `.gitignore`.
- Skill tải từ GitHub **không** đưa lên git – chỉ commit `skills-lock.json`.

## 5. Skill

- Dùng skill khi mô tả của skill khớp với việc đang làm (danh sách: [README.md](README.md#skill-đang-dùng)).
- Thiếu skill → `npm run skills`.
- Thêm skill từ GitHub (cần người dùng đồng ý):
  ```bash
  npx skills add <owner>/<repo> -s <ten-skill> -a claude-code codex -y
  ```
  Lệnh này cập nhật `skills-lock.json` → commit file đó và thêm dòng vào bảng skill trong [README.md](README.md).
- Skill riêng của dự án: đặt trong `.agents/skills/locavia-<ten>/SKILL.md` (được commit).
