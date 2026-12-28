# Trạng thái V26.1 · 28/12/2026

- Gốc Git 0595f82 trên v25.0-living-world. Nhánh thử v26.1-modular-repair. Không đổi main hay website.
- A PASS ca cô lập tests/carousel.cjs trên Chromium SwiftShader, 390×844 DPR 2, giảm chuyển động, chặn riêng book.load.
- Trước FAIL. Sau 13 giây chờ, tiêu đề 05 nhưng world và slot vẫn là 0. Sau sửa cả ba cùng trỏ 4, nút mở chờ sách.
- Nhả chặn trả về [4,4,4] cho cảnh, sách và rương ở cả hai bản. Đây là thử quan hệ phụ thuộc, không phải FPS.
- src/App.tsx và engine/director.ts chỉ công bố lựa chọn thắng. Hợp đồng sẵn sàng tách làm hai giai đoạn.
- engine3d/heroes.ts tách biên dịch. engine3d/book.ts hủy lượt cũ. Bỏ ảnh thay rương trung tâm khi khởi động.
- PASS kiểm kiểu, build, 13 kiểm tra máy chủ và nội dung. PASS offline một sách, lật, zoom, trở về, giải mã 38 ảnh và không gọi mạng.
- A NOT TESTED toàn bộ đảo chiều và đọc 5 sách trên build mới. Rương bên vẫn là ảnh. Chưa chứng nhận A hoàn tất.
- B FAIL bản chính còn boong trong ảnh. Đang dựng thử mạn thật và dùng trường sóng hiện tại.
- C chưa duyệt hình thể sinh vật. D BLOCKED tới khi B và từng model C đạt.
- E NOT TESTED GPU thật, tài khoản Owner trực tuyến, đánh giá âm thanh bằng tai. Không bổ sung âm thanh chưa rõ nguồn.
- Xem ASSETS.csv. Bước kế là kiểm hình học và nhịp sóng khi cố định rồi thả tàu.
