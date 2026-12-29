# ml/inference – dịch vụ Trợ lý AI (Python, tuỳ chọn)

Dịch vụ chat của Locavia (`inference_api.py`, cổng 8000). **Chỉ backend gọi dịch vụ này** qua `INFERENCE_URL`
(`POST /api/assistant/chat` → `POST {INFERENCE_URL}/chat`). Trình duyệt không gọi trực tiếp, dịch vụ chỉ nghe `127.0.0.1`
và không bật CORS.

- **Dữ liệu quán:** backend gửi kèm mỗi request danh mục quán **đang công khai trong database** (`catalog`).
  Dịch vụ không đọc file quán nào → AI không gợi ý quán / giá / giờ chưa duyệt.
- **Vị trí người dùng** (`user_location`) chỉ dùng để tính khoảng cách trong request đó, không lưu, không ghi log (RULE-03).
- **Đăng nhập + hạn mức** (`AI_DAILY_QUOTA_PER_USER`) do backend kiểm tra.

## Cài đặt

```bash
cd ml/inference
python -m venv .venv
.venv/Scripts/activate            # Windows  (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
```

**Mô hình:** base `Qwen/Qwen2.5-1.5B-Instruct` tự tải từ Hugging Face lần đầu (~3 GB).
**Adapter LoRA** (đã train) **không nằm trong git** (`ml/inference/adapter/` bị ignore – file lớn): xin người phụ trách AI
thư mục adapter (gồm `adapter_config.json`, `adapter_model.safetensors`, file tokenizer) rồi chép vào `ml/inference/adapter/`.
Thiếu adapter → dịch vụ vẫn chạy nhưng `/health` báo `degraded` và `/chat` trả 503 `MODEL_NOT_LOADED`
(khung chat trên web báo "Trợ lý AI chưa sẵn sàng").

## Chạy

- Cùng web + backend: `npm run dev` ở gốc repo tự bật dịch vụ AI nếu tìm thấy Python trong `ml/inference/.venv`
  (hoặc đặt `AI_PYTHON=<đường dẫn python.exe>` trong `.env`).
- Riêng dịch vụ AI: `npm run ai:serve`.
- Kiểm tra: `http://127.0.0.1:8000/health`. Test: `cd ml/inference && python -m unittest test_nearby_search`.

`test_fixtures/catalog.sample.json` là **dữ liệu mẫu cho test**, không phải dữ liệu quán thật đã xác minh.
