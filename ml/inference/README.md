# ml/inference (Python, tuỳ chọn)

Phục vụ mô hình đã huấn luyện trong `ml/` khi tự host (cổng 8000).
Module `assistant` của backend gọi service này qua biến `INFERENCE_URL`.

```bash
cd ml/inference
python -m venv .venv && .venv/Scripts/activate   # Windows
pip install -r requirements.txt
cd ../.. && npm run ai:serve
```
