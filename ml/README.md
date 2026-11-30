# ml/ – Huấn luyện AI (Python)

Tách riêng khỏi `backend/` để người phụ trách AI chuẩn bị dữ liệu và train mà không ảnh hưởng service đang chạy.
`npm run dev` **không** train lại; train là công việc riêng.

| Bài toán | Dữ liệu | Thứ tự |
|---|---|---|
| Hiểu yêu cầu tìm kiếm (`query-understanding`) | Câu hỏi → điều kiện tìm quán (JSON) | Làm trước |
| Tìm & xếp hạng theo ý nghĩa (`place-ranking`) | Câu hỏi → quán phù hợp / không phù hợp | Khi cần cải thiện |

```bash
cd ml
python -m venv .venv && .venv/Scripts/activate   # Windows
pip install -e ".[train]"
python src/prepare_data.py --config configs/query-understanding.lora.yaml
python src/train.py        --config configs/query-understanding.lora.yaml
python src/evaluate.py     --config configs/query-understanding.lora.yaml
python src/export_model.py --config configs/query-understanding.lora.yaml
```

Giá, giờ mở cửa, tọa độ, trạng thái quán **luôn** lấy từ database qua module `places` của backend, không nằm trong mô hình.
