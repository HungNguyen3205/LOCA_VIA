# api-gateway

Cổng vào duy nhất cho web: xác thực JWT, phân quyền RBAC, rate limit, định tuyến tới các service; tổng hợp API admin và thống kê (FR-22).

- Cổng dev: `4000`
- Modules: `proxy` `admin` `analytics` 
- Chạy riêng: `npm run dev -- api-gateway` (ở thư mục gốc)
