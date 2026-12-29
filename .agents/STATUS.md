# STATUS – tiến độ dự án

> Đọc lại file này **sau mỗi `git pull`**. Cập nhật khi nhận việc và khi xong việc (cùng commit với code).
> Cập nhật lần cuối: 2026-12-29 (Alpha)

## Giai đoạn hiện tại

**Alpha** – luồng bản đồ → chi tiết → chỉ đường → check-in → feedback → admin duyệt đã chạy trên PostgreSQL/PostGIS thật (8 quán thật đã xác minh). Cần: thử ngoài thực địa, thêm quán, hình cuối.

## Đang làm

> Nhận việc: thêm 1 dòng trước khi bắt đầu, commit + push sớm để người khác thấy.

| Việc | Người / AI | Bắt đầu | Ghi chú |
|---|---|---|---|
| *(trống)* | | | |

## Việc tiếp theo (ưu tiên từ trên xuống)

1. **Mỗi thành viên dựng database:** cài PostgreSQL 16 + PostGIS → `npm run db:create` → `npm run db:migrate` → `npm run db:seed` (+ `-- --demo` nếu muốn) → `npm run db:admin -- <email> <mk>`. Sau mỗi `git pull` có migration mới: `npm run db:migrate`.
2. **Thử ngoài thực địa** (chưa ai làm – mọi kiểm thử vị trí hiện là giả lập): check-in tại 2–3 quán thật trên iPhone Safari + Android Chrome, ghi accuracy thực tế → chốt `CHECKIN_MAX_ACCURACY_METERS` (OQ-04); dẫn đường trên xe máy.
3. **Dữ liệu:** thêm quán lên 20–50 theo `data/seed/README.md`; kiểm tra tại chỗ các điểm trong `notes` (Bé Mặn lô 8/9, Chè Liên 189/198, Bà Mua); chụp ảnh quán (RULE-05) → `place_photos`; kiểm tra toạ độ cột mốc (`landmarks.ts`).
4. **Hình (nhóm thiết kế):** thay 26 SVG prototype bằng bộ hình cuối (giữ tên file, đổi đuôi trong code) – yếu nhất: cầu Rồng, cầu sông Hàn, icon cà phê.
5. **Chốt giả định Alpha:** hạn viết feedback 7 ngày, dùng lại check-in trong 60 phút, feedback chưa có ảnh/video.
6. Feedback kèm ảnh/video (`media`), báo cáo vi phạm (`reports`), admin quản lý quán trên giao diện, khoá tài khoản, quên mật khẩu.
7. Trước khi ra mắt: máy chủ Valhalla riêng, `JWT_SECRET`, kiểm tra Origin chống CSRF, store chung cho throttler nếu chạy nhiều máy chủ, chính sách quyền riêng tư (vị trí gửi tới dịch vụ chỉ đường).
8. Kết nối lại PostgreSQL/PostGIS (API quán trả 503 DATABASE_UNAVAILABLE ngày 29/12), thử Admin nhập và duyệt dữ liệu, Hỏi AI với tài khoản thật và dịch vụ suy luận. Bản đồ Comic chỉ gửi nội dung chat, không đính kèm GPS.
9. Kiểm thử các migration mới trên PostgreSQL/PostGIS riêng, sau đó kiểm tra luồng nhập và duyệt quán, dữ liệu công khai và check-in bằng `npm run test:api`. Xác nhận quyền nguồn trước khi dùng Collector.

10. Soát góc nghiêng và nhãn của bốn cầu, đồi Sơn Trà trên điện thoại thật sau khi duyệt ảnh Chrome.

11. Đo FPS và RAM của góc đô thị 3D Thuận Phước trên điện thoại thật. Thử cảnh toàn vòng Như Nguyệt, ô đất cạnh Hồ Điều Hòa sau khi gỡ ba tòa văn phòng, mép bờ sông và góc cận nhà Huỳnh Lý – Nguyễn Đức Cảnh trên điện thoại thật ở góc nghiêng và khi xoay 360°.

12. Thử Comic Thuận Phước với dữ liệu quán thật khi API hoạt động, đo trên điện thoại và tối ưu cho máy yếu. Đo frame time của bản production khi xoay ở cùng góc Thuận Phước.

13. Khi PostgreSQL sẵn sàng, kiểm tra thẻ món Comic với API thật, đặc biệt là Chỉ đường, Chi tiết và Check-in trên điện thoại.

14. Kiểm tra cầu Đỏ và Nam Ô khi xoay bản đồ trên điện thoại cấu hình thấp, đối chiếu các nhánh khi đổi nguồn bản đồ.

15. Thử bản đồ Bà Nà, Ngũ Hành Sơn và bến Cầu Tình Yêu trên điện thoại cấu hình thấp, đo độ mượt khi đổi vùng.

16. Xem vòng quay Đà Nẵng Downtown ở zoom 14–18 trên điện thoại thật.

17. Đối chiếu quán bún 35 Cao Sơn Pháo khi có ảnh mặt tiền và kiểm tra góc cổng và xe bún bên phải trên điện thoại thật.

18. Xem tượng đài Mẹ Nhu khi xoay bản đồ tại vòng xuyến Điện Biên Phủ trên điện thoại thật.

19. Đối chiếu điểm kết thúc tuyến với lối vào, xác minh 19 quán chờ duyệt và thử các thẻ món trên điện thoại thật với API đọc PostgreSQL/PostGIS.
20. Khi xuất lại GLB cầu vượt Ngã Ba Huế, kiểm tra ba đầu dốc ở Tôn Đức Thắng bằng bộ kiểm thử kiến trúc.
21. Thử dẫn đường Comic ngoài thực địa khi có đồng ý dùng vị trí và môi trường định tuyến phù hợp. Link thử từ Chợ Cồn chỉ chạy mô phỏng.
22. Kiểm tra thêm và duyệt một chi nhánh mới trên PostgreSQL/PostGIS, xác nhận đích đến khi chi nhánh đổi tọa độ hoặc bị ẩn.

## Đã xong

- 2026-12-29 – Hoàn thiện thẻ **Quán bún nhà Dev** (`35 Cao Sơn Pháo, góc Hòa An 3, Đà Nẵng`, món `Bún`, `25k`, giữ mô hình 3D và bỏ nhãn trùng) và phát hành bản HTTPS công khai cho điện thoại (10 điểm đã xác minh/xác nhận, 30 tuyến tĩnh mô phỏng từ Chợ Cồn, tắt GPS, không cần khóa riêng). [Báo cáo](reports/2026-12-29_duypham_quan-bun-nha-dev-https.md).

- 2026-12-29 – Đồng bộ main trên máy tới 8adb686. Tích hợp có chọn lọc Admin/Data Studio, Hỏi AI, lọc, danh sách, bảng kéo, sáng tối và đổi ngôn ngữ vào feature/duy. Giữ lớp 3D và chỉ đường Comic. [Báo cáo](reports/2026-12-29_duypham_tich-hop-main-comic.md).

- 2026-12-29 – Mở chỉ đường từ thực đơn, giữ món đã chọn và bỏ số đếm trên thẻ cùng ghim. Bản thử có 84 tuyến tĩnh từ Chợ Cồn. [Báo cáo](reports/2026-12-29_duypham_chi-duong-nhieu-mon.md).

- 2026-12-29 – Tự cập nhật quán công khai và kiểm tra đích đến khi mở chỉ đường. Đã thử đến quán thứ 201 với dữ liệu giả lập và Valhalla thật. [Báo cáo](reports/2026-12-29_duypham_chi-duong-quan-moi.md).

- 2026-12-29 – Thêm chỉ đường ngay trên bản đồ Comic, đổi phương tiện và quay về thẻ món. Bản điện thoại dùng 27 tuyến mẫu từ Chợ Cồn, tắt GPS. [Báo cáo](reports/2026-12-29_duypham_chi-duong-comic.md).

- 2026-12-28 – Căn ba đầu dốc cầu vượt Ngã Ba Huế theo đường Tôn Đức Thắng, giữ nguyên vòng xuyến và dung lượng mô hình. [Báo cáo](reports/2026-12-28_duypham_chan-cau-nga-ba-hue.md).

- 2026-12-28 – Tạo thẻ Comic cho 110 mục thực đơn của nhánh hung, bổ sung chín ảnh món và bản xem thử trên 27 ghim quán. [Báo cáo](reports/2026-12-28_duypham_the-mon-hung.md).

- 2026-12-28 – Đồng bộ có chọn lọc backend, shared, dữ liệu quán và AI từ `hung` tại `20abd2d`. Giữ nguyên frontend Comic. Còn kiểm tra trên PostgreSQL/PostGIS. [Báo cáo](reports/2026-12-28_duypham_dong-bo-backend-hung.md).

- 2026-12-27 – Dựng tượng đài Mẹ Nhu và đảo hoa, đặt tại vòng xuyến Điện Biên Phủ – Trần Cao Vân – Huỳnh Ngọc Huệ. [Báo cáo](reports/2026-12-27_duypham_tuong-dai-me-nhu.md).

- 2026-12-27 – Dời xe bún nhà Dev và mẹ sang sát tường vàng bên phải, căn mái che và bảng hiệu. [Báo cáo](reports/2026-12-27_duypham_doi-xe-bun.md).

- 2026-12-27 – Đặt Quán bún nhà Dev ở góc Hòa An 3, chỉnh ba mẹ, cổng xếp và hàng rào. [Báo cáo](reports/2026-12-27_duypham_quan-bun-nha-dev.md).

- 2026-12-27 – Gỡ ba tòa văn phòng gần Hồ Điều Hòa cùng bóng và biển trang trí. [Báo cáo](reports/2026-12-27_duypham_go-ba-toa-thuan-phuoc.md).

- 2026-12-27 – Gỡ biển ở cả hai mặt Vòng quay Mặt Trời, thêm GLB 256 KB trên bản đồ. [Báo cáo](reports/2026-12-27_duypham_vong-quay-mat-troi.md).

- 2026-12-27 – Tích hợp 9 mẫu 3D BUILDING thành 17 GLB nhẹ, tinh chỉnh Cầu Vàng hiện có. [Báo cáo](reports/2026-12-27_duypham_kien-truc-ba-na.md).

- 2026-12-27 – Bổ sung 551 đoạn cầu 3D theo dữ liệu OSM trong địa giới Đà Nẵng cũ, giữ các cầu GLB riêng. [Báo cáo](reports/2026-12-27_duypham_cau-da-nang-cu.md).

- 2026-12-26 – Thêm Công viên APEC và Trung tâm Hội chợ Triển lãm Đà Nẵng theo hai mẫu 3D BUILDING. [Báo cáo](reports/2026-12-26_duypham_apec-trien-lam.md).

- 2026-12-26 – Cầu Tiên Sơn 3D từ zoom 13,5, tự dùng lại đường phẳng khi thu nhỏ. Cần kiểm tra lại khi đổi nguồn bản đồ. [Báo cáo](reports/2026-12-26_duypham_cau-tien-son.md).

- 2026-12-26 – Dãy Như Nguyệt đã có 10 bộ bàn ghế và một thẻ món ăn chung. Thay thẻ xem thử khi có bản ghi đã xác minh. [Báo cáo](reports/2026-12-26_duypham_the-ca-vien-chien.md).

- 2026-12-26 – Thêm 10 xe cá viên chiên và 5 bộ bàn ghế trên vỉa hè gần Đống Đa, chạm nhãn để xem cả dãy. [Báo cáo](reports/2026-12-26_duypham_xe-ca-vien-chien.md).

- 2026-12-26 – Bật mô hình Chùa Linh Ứng Sơn Trà từ zoom 14. [Báo cáo](reports/2026-12-26_duypham_linh-ung-son-tra.md).

- 2026-12-25 – Thêm kiến trúc Chợ Hàn và Chợ Cồn, căn chữ trên biển Chợ Cồn, gỡ ảnh nổi của các cầu. [Báo cáo](reports/2026-12-25_duypham_hai-cho-va-cau.md).

- 2026-12-25 – Thêm giấy ghi chú, vịt vàng và thuyền ở góc toàn cảnh Sông Hàn. Các hình ẩn ở zoom 15,5. [Báo cáo](reports/2026-12-25_duypham_trang-tri-toan-canh.md).

- 2026-12-25 – Gỡ cao ốc tự dựng khỏi bản đồ, hiển thị mặt bằng 2D và các GLB do người dùng cung cấp. [Báo cáo](reports/2026-12-25_duypham_go-cao-oc-tu-dung.md).

- 2026-12-25 – Mở bản đồ Comic với các thẻ món thu nhỏ, bấm một lần để xem thẻ lớn. [Báo cáo](reports/2026-12-25_duypham_the-mon-thu-nho.md).

- 2026-12-25 – Căn ba công trình, thêm cầu vượt Ngã Ba Huế và thẻ món ăn neo tại ghim. [Báo cáo](reports/2026-12-25_duypham_nga-ba-hue-the-mon.md).

- 2026-12-25 – Thêm Trung tâm Hành chính, Cung Tiên Sơn và cầu Nguyễn Văn Trỗi. Ba GLB dành cho bản đồ tổng cộng 993.280 byte. [Báo cáo](reports/2026-12-25_duypham_ba-cong-trinh.md).

- 2026-12-24 – Mở rộng hệ hiệu ứng tương tác Comic 2D (`landmark-fx-atlas.svg`, `7,3 KB`, 0 particle 3D) cho 11 công trình Đà Nẵng (Cầu Rồng, Cầu Trần Thị Lý, Cầu Thuận Phước, Tòa nhà Trái Bắp, Novotel SKY36, Chợ Hàn, Biển Mỹ Khê, Công viên Biển Đông, Chùa Linh Ứng, Ngũ Hành Sơn, Blooming Tower) kèm Cầu Sông Hàn xoay 90°; chạm công trình hoặc bấm thẳng thẻ nổi đều bật FX 2 giây. [Báo cáo](reports/2026-12-24_duypham_comic-landmark-fx-easter-eggs.md).

- 2026-12-24 – In tên công trình & hình vẽ đặc trưng phong cách **Spider-Verse / Graffiti Zine** (chồng màu CMYK, chấm halftone Ben-Day, vệt sơn phun) trực tiếp lên mặt tiền 3D của 8 tòa nhà cao tầng biểu tượng Đà Nẵng (`Trung tâm Hành chính`, `Novotel SKY36`, `Meliá Vinpearl`, `M Landmark`, `Blooming Tower`, `Crowne Plaza`, `VietinBank`, `Indochina Mall`) và 3 cao ốc 3D Thuận Phước, kèm preset `?preview=skyline`. [Báo cáo](reports/2026-12-24_duypham_spiderverse-graffiti-towers.md).

- 2026-12-24 – Gỡ bỏ các icon cột mốc 2D kiểu cũ (`Chợ Hàn`, `Trung tâm Hải Châu`, `Biển Mỹ Khê`, `Chùa Linh Ứng`, `Ngũ Hành Sơn`), sửa chồng chữ `SÔNG HÀN` / `"Da Nang"` và thay bằng bộ thẻ công trình nổi 3D-pop (`comic-landmark-callouts`, đứng dựng hướng camera kèm mũi tên cong vẽ tay). [Báo cáo](reports/2026-12-24_duypham_comic-landmark-callouts.md).

- 2026-12-24 – Tinh chỉnh thị giác bản đồ Comic từ ảnh thực tế: tách màu đường nhỏ kem xám nhạt (`minzoom 15.2`) và đường cấp trung xám dịu, giảm ~50% mật độ nhà dân `< 14 m` khu đông đúc, tô bảng 6 màu Comic cho tòa nhà cao tầng + 3 cao ốc Thuận Phước, và tự ẩn nét mực 3D khi nhìn từ trên cao (`zoom <= 14.5`) chống bệt đen công trình. [Báo cáo](reports/2026-12-24_duypham_comic-visual-polish.md).

- 2026-12-24 – Đưa Cầu Rồng 3D vào hệ sinh thái Comic (bản Toon thân `#FFC928`, vỉa hè đỏ san hô, lan can xanh ngọc, viền mực `#141414` + Easter Egg chạm đầu rồng khè lửa 2D `dragon-fire.svg` & `"KHÈ LỬA!!"` trong 2 giây) và xây dựng hệ thống phân tầng LOD 3 ngưỡng (`< 14`, `14 – 15.5` Comic Clustering huy hiệu vàng `#FFE033` viền đen `2.5px`, `>= 15.5` bung chi tiết). [Báo cáo](reports/2026-12-24_duypham_comic-cau-rong-lod-clustering.md).

- 2026-12-24 – Hoàn thiện Comic Zine Sông Hàn, Cầu Sông Hàn và Bờ Đông (pattern SVG sóng mực đen thưa + highlight hồng/trắng bờ sông + nhãn cọ `SÔNG HÀN`/`CẦU SÔNG HÀN`, Cầu Sông Hàn bản Toon dây văng hồng/vàng + Easter Egg bấm 5 lần xoay nhịp giữa 90° kèm bong bóng `"QUAY SỚM DỮ VẬY NÍ?"` tự đóng sau 4s, nhãn `PHẠM VĂN ĐỒNG`/`NGÔ QUYỀN`, stencil `SƠN TRÀ`, sticker Hải sản/Bánh xèo/Chè và micro-doodle chung Sprite Atlas Giai đoạn 1). [Báo cáo](reports/2026-12-24_duypham_comic-song-han-bo-dong.md).

- 2026-12-24 – Hoàn thiện khu vực thí điểm Comic Zine (Như Nguyệt – Xuân Diệu – Hồ Điều Hòa): nâng cấp `applyComicStyle` (3-step toon, `EdgesGeometry(25)` + `BackSide` `1.02` tự động cho khối cong, `InstancedMesh`, DPR `<= 1.5`, mural Graffiti tòa tháp), 3 lớp 2D siêu nhẹ (nhãn trục đường chính `#FFE033`, stencil mặt đất, Comic SFX, 1-atlas micro-doodle), sticker 2.5D `.webp` `192×192` có bóng cứng lệch và Focus Pop (`focus-burst.svg` + `focus-speedlines.svg` + Gen Z caption + `PlaceSheet` khung truyện tranh). [Báo cáo](reports/2026-12-24_duypham_comic-pilot-thuan-phuoc.md).

- 2026-12-24 – Tối ưu Scale-Dependent Styling cho bản đồ Comic Zine chống bệt đen khi zoom xa (nhà dân 2D, 3 cấp đường theo zoom, tắt dasharray dưới 14.5, viền bờ sông 0.8px → 1.5px). [Báo cáo](reports/2026-12-24_duypham_comic-scale-dependent-styling.md).

- 2026-12-24 – Giao diện Comic mặc định, nhà dân vector và tệp văn phòng riêng tại Thuận Phước. [Báo cáo](reports/2026-12-24_codex_nha-dan-vector.md).

- 2026-12-24 – Bản thử Comic Zine tại Thuận Phước, gồm giao diện, bản đồ, vật liệu 3D và Auto Lite. [Báo cáo](reports/2026-12-24_codex_comic-thuan-phuoc.md).

- 2026-12-23 – Tách lịch sử bản đồ 3D trên `feature/duy` theo hai đợt, cầu GLB trước và kiến trúc nhà Thuận Phước sau. [Báo cáo](reports/2026-12-23_codex_tach-commit-ban-do.md).

- 2026-12-19 – Bản đồ đô thị Thuận Phước với 648 footprint bổ sung, 48 nhà GLB, 290 cây instanced và hai công viên bỏ túi. [Báo cáo](reports/2026-12-19_codex_do-thi-3d-thuan-phuoc.md).

- 2026-12-19 – Phủ nền cỏ dưới khu dân cư trong vòng Như Nguyệt – 3 Tháng 2 – Đống Đa, bo 60 mặt cỏ và nối dải ven nước dài 1,43 km. [Báo cáo](reports/2026-12-19_codex_nen-dat-nhu-nguyet.md).

- 2026-12-19 – Tinh chỉnh cỏ, tăng lên 96 cây, tô xám đường và đặt 48 nhà theo ranh Overture ở khu Huỳnh Lý – Nguyễn Đức Cảnh. [Báo cáo](reports/2026-12-19_codex_co-duong-nha-dan-thuan-phuoc.md).

- 2026-12-19 – Thử 3 khối văn phòng, 56 cây và các mảng cỏ phía Như Nguyệt. GLB 191.696 byte, đã đo RAM và FPS trên Windows. [Báo cáo](reports/2026-12-19_codex_canh-quan-thuan-phuoc.md).

- 2026-12-16 – Căn bốn cầu theo bờ nước, xử lý chân trụ và nhãn, bổ sung dốc Cầu Trần Thị Lý và đồi Chùa Linh Ứng theo zoom. Mô hình chùa đang hiển thị là bản v2, 838.576 byte. Đạt 5/5 kiểm thử trên GLB thật. [Báo cáo](reports/2026-12-16_codex_can-cau-doi-son-tra.md).

- 2026-12-16 – Tích hợp 5 mô hình 3D GLB (**Cầu Trần Thị Lý**, **Cầu Rồng v2**, **Cầu sông Hàn**, **Cầu Thuận Phước**, **Chùa Linh Ứng chi tiết**) lên bản đồ MapLibre (căn 4 cầu kết thúc đúng mép đường ven sông, chế độ xoay `360°`, culling khung nhìn), watcher `npm run landmarks:watch`, nút đóng + cờ ẩn thông báo lỗi máy chủ khi dev 3D, và cập nhật đặc tả `docs/landmarks-3d-spec.md`. Lưu ý: `chua-linh-ung-chi-tiet.glb` nặng 11,1 MB / 536k tam giác vượt mức 1 MB của `check-clean.mjs` – cần tối ưu trước khi commit. [Báo cáo](reports/2026-12-16_duypham_cau-tran-thi-ly-3d.md).
- 2026-12-01 – Collector Task 03 cục bộ, kho nguồn PostgreSQL, quyền sử dụng và đầu vào cho Task 04. Kiểm thử nguồn website thật chờ quyền và miền được xác nhận. [Báo cáo](reports/2026-12-01_codex_social-collector.md).

- 2026-11-30 – Khung monorepo, schema nháp, `npm run dev`.
- 2026-12-01 – Chuyển sang cấu trúc `frontend/` + `backend/` (modular monolith, 1 database).
- 2026-12-01 – Thư mục `.agents/`, nguyên tắc cho AI, skill từ GitHub qua `skills-lock.json`.
- 2026-12-01 – Bỏ Docker: database cài trên máy (`npm run db:create`), ảnh/video dev lưu `backend/uploads/`.
- 2026-12-01 – Giao diện màn hình bản đồ: Tailwind + design token, nền bản đồ tô màu isometric, marker món ăn + gom cụm, tìm kiếm không dấu, chip lọc món, thẻ quán vuốt lên, thanh điều hướng mới.
- 2026-12-01 – Giao diện kính mờ + splash bản đồ mini có xe máy + màn check-in (đang kiểm tra / thành công / lỗi), chỗ cho hình 3D đất sét.
- 2026-12-01 – Màu riêng cho từng món (chip, marker, thẻ quán) và từng mục bottom nav / ô thông tin.
- 2026-12-01 – Đợt 1 bản đồ theo ảnh mẫu: bỏ khối 3D tự động, cột mốc isometric cố định, phóng gần đổi icon cửa hàng, nút "Vị trí của tôi", khoảng cách + phút trong thẻ quán, trang chi tiết quán.
- 2026-12-01 – Gộp nhánh `hung` (Collector + Data Studio) vào `main`: Collector dùng chung pool `Db` và đăng nhập JWT/ADMIN của backend (bỏ token dev riêng), migration đổi thành `003_social_collector.sql`, cả khu `/admin` cần ADMIN – xem báo cáo `2026-12-01_hung_gop-collector-data-studio.md`.
- 2026-12-01 – **Alpha:** DB thật (pg + migration), 8 quán thật có nguồn, đăng nhập JWT, check-in PostGIS ≤ 50 m, feedback chờ duyệt + trang kiểm duyệt, giới hạn tần suất, lọc giá + nhìn phẳng + trạng thái lỗi trên bản đồ, 26 SVG prototype. 19 test API pass – xem báo cáo `2026-12-01_hung_alpha-du-lieu-that-checkin-feedback.md`.
- 2026-12-01 – Dẫn đường từng bước ngay trong web (thay cho việc nhảy sang Google Maps): bám vị trí, mũi tên rẽ, giọng nói tiếng Việt, tự tính lại đường khi đi lệch, giữ màn hình sáng, tới nơi gợi ý check-in.
- 2026-12-01 – Đợt 2 + 3: màn xem lộ trình (xe máy / ô tô / đi bộ, đường đi, km + phút, các bước tiếng Việt) qua backend `routing` (Valhalla); "Bắt đầu đi" mở Google Maps.

## Quyết định còn mở (từ MVP Proposal §12)

| Mã | Vấn đề | Trạng thái |
|---|---|---|
| OQ-01 | Map provider | MapLibre + OpenFreeMap (miễn phí) khi dev; MapTiler khi có style riêng. Không cần Google Maps API (chỉ dùng link chỉ đường) |
| OQ-02 | Stack chính thức, hosting, ngân sách | Stack đề xuất: Next.js + NestJS + PostgreSQL/PostGIS |
| OQ-03 | Schema CSV/Excel, nguồn 20–50 quán | Chưa chốt |
| OQ-04 | Sai số GPS, chống giả mạo vị trí | Giả định Alpha: từ chối khi accuracy > 50 m; chưa chống giả mạo. Cần thử thực địa rồi chốt |
| OQ-08 | Nhà cung cấp/model AI, quota | Chưa chốt |
