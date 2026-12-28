# Trạng thái V26.4 · 28/12/2026

- Gốc Git 0595f82 trên v25.0-living-world. Nhánh thử v26.1-modular-repair. Không đổi main hay website.
- A PASS ca cô lập tests/carousel.cjs trên Chromium SwiftShader, 390×844 DPR 2, giảm chuyển động, chặn riêng book.load.
- src/App.tsx và engine/director.ts chỉ công bố lựa chọn thắng. Hợp đồng sẵn sàng tách làm hai giai đoạn.
- engine3d/heroes.ts tách biên dịch. engine3d/book.ts hủy lượt cũ. Bỏ ảnh thay rương trung tâm khi khởi động.
- A PARTIAL. Rương bên vẫn là ảnh. Chưa chứng nhận tốc độ và tính đồng nhất toàn carousel.
- B FAIL bản chính còn boong trong ảnh. Đang dựng thử mạn thật và dùng trường sóng hiện tại.
- C chưa duyệt hình thể sinh vật. D BLOCKED tới khi B và từng model C đạt.
- E NOT TESTED GPU thật, tài khoản Owner trực tuyến, đánh giá âm thanh bằng tai. Không bổ sung âm thanh chưa rõ nguồn.
- A2 PASS cả năm rương trên 607cd26. Khi bật giảm chuyển động, sau khi buộc dây sẽ trở về tư thế đóng. Chế độ thường vẫn chạy đầy đủ.
- B thử nghiệm riêng labs/sea.html dùng một camera, một bộ đệm độ sâu và 19 cột gỗ chung gốc với boong, mạn, tay vịn và rương tùy chọn.
- B sửa lỗi vân lặp theo màn hình bằng tọa độ theo mét. Chưa duyệt đường chân trời và vùng tiếp xúc. Chưa thay nền của trang chính.
- C thử nghiệm riêng labs/creature.html. Dùng lại rig V25, sửa UV cánh để loại màu mỏ. Anaconda có lưới và vật liệu riêng, giới hạn độ cong theo chiều dài.
- Không phát sinh phí dịch vụ hay tải model ngoài. Nguồn tạo model và xuất tệp nằm trong labs.
- PASS Chromium 158.0.8127.0 SwiftShader Linux, 390×844 DPR 2, mobile, giảm chuyển động. Mở, lật đi và về, zoom, reset, đóng. Không đổi UUID trong mỗi lượt, dây về 0, GL không báo lỗi.
- PASS đảo hướng 1→3→4 ở chế độ thường. Sáu lượt qua lại 0↔4 tái dùng hai UUID. 44 geometry, 55 texture ở renderer rương. Chưa đo toàn bộ VRAM.
- V26.2 A3 PARTIAL, mốc trước 17ea34d. Chạy tests/emerald.cjs trên bản production local, Chromium 158 SwiftShader 390×844 DPR 2 mobile reduce. Một lượt mới mỗi bản, ưu tiên đối chiếu số lệnh vẽ hơn thời gian.
- Chuẩn bị sách song song với worker rương, dùng chung khóa giấy, tránh vẽ lại tư thế đóng. Nén normal và màu rêu, giới hạn khúc xạ chính diện beryl ngay khung đầu.
- Emerald 0→1 từ chọn đến nút sẵn sàng 30181→26253 ms. Bấm mở đến trạng thái đọc 12146→3784 ms. Tới khi chụp xong trang đầu 12899→4377 ms. Hai khoảng đo riêng.
- Khung rương đầu 161→58 draw calls, 3998818→2923914 tam giác gửi đi, bufferData 101005114→87806014 byte đối số. Giữ hình học rêu.
- FAIL nhịp khung. Khoảng rAF dài nhất 16347→13873 ms. Lần thăm dò khác đã thấy chờ tăng, chưa chứng minh giảm ổn định. Không có GPU timer thật hay FPS iPhone.
- PASS mở và đóng Emerald, không lỗi GL, 14 kiểm thử Node, build và xuất HTML. Tiếp theo đối chiếu trên GPU thật, ưu tiên thời gian chờ render đầu.
- A3 PASS 93366a8 trên GitHub Actions. Kiểm cục bộ 0→1→2→3→4→0, mở, lật, zoom và đóng đủ năm sách. UUID giữ trong từng lượt, về 0 sau khi bị loại khỏi cache có thể dựng lại.
- B PARTIAL labs/ship.ts, rigging.ts, spume.ts và tide.ts trong OPEN_SEA. Sáu hàng ván, dây ba tao, đèn, camera sát mạn, bọt theo dòng và lọc gợn xa. Chưa duyệt hình ảnh mọi góc máy.
- C PARTIAL anaconda.ts, anatomy.ts, plumage.ts. Sửa vảy và mặt, màng cánh và vây, lông đại bàng. Cần tinh chỉnh khớp vai, mắt, lông và thử tiếp xúc trong môi trường.
- PASS xuất và nạp lại 6 GLB bằng tests/lab-qa.cjs và tests/encounters.cjs. 25 mẫu trong 3 giây, hình học biến dạng. Chưa phải rig xương hay chu kỳ hoàn chỉnh.
- Tệp thử riêng, chưa đưa lên website. Tiếp theo kiểm Emerald và thời gian khựng trên GPU thật trước khi tích hợp.
- V26.3 B1 PASS tests/background.cjs, Chromium 158 SwiftShader. Năm cảnh × 960×380, 390×844, 960×540. Sai lệch dọc lớn nhất ở 3 điểm tính theo khung CSS giảm 28,98 xuống dưới 0,01 px. Không đo sai số của từng nét vẽ.
- Trong ứng dụng, host WebGL theo đúng mốc 60% của ảnh nền. Bọt vỡ theo trường nhiễu, giọt dừng khi rơi lại vào sóng. Điều chỉnh nhịp cập nhật sinh vật và độ sâu thân, vây cá voi.
- V26.3 B2/C PARTIAL. labs/sea.ts ghép thử 5 bờ xa, một tàu 3D và một mặt biển. labs/passage.ts lấy điểm trên thân rắn, labs/breath.ts tạo hơi cá voi. Khi ngắm sinh vật tách cận cảnh, ẩn tàu. Đổi cảnh nạp lại trang lab.
- PASS tests/seascape.cjs trên Chromium SwiftShader offline. Năm cảnh ở 920×520, sát mạn và dọc 390×844 tại Emerald. Không ghi nhận lỗi JS, tải tệp hay WebGL. 14 kiểm thử Node và đọc offline đạt.
- Chưa tích hợp model lab vào portfolio. Bờ xa còn dùng ảnh, chưa kiểm hết hành vi hoặc GPU điện thoại. Cần duyệt khớp cánh, đường bơi, phản xạ và giao tàu trước tích hợp.

V26.4 • Refined six procedural rigs. Chromium GLB round-trip verified wing and tail deformation, whale fins and anaconda skin.

- V26.4 • Nhánh thử tích hợp cả năm cảnh. Dùng chung boong, 19 cột, mặt biển, sáu sinh vật và nguồn âm hiện có. Nền xa vẫn lấy từ ảnh. Không thay máy chủ dữ liệu, quyền chỉnh sửa hay bản công khai.
- Bộ kiểm tra background đợi khung hình đã có model, kiểm tra 3 khổ màn hình × 5 nền. Thử nghiệm Chromium SwiftShader không xác nhận 60 FPS trên điện thoại.
- V26.4 • Tái dùng kết quả dựng boong khi góc máy trên tàu cố định. Chỉ dựng lại khi thay đổi ánh sáng lãnh địa, kích thước hoặc khôi phục WebGL. Xưởng cận cảnh giữ nguyên độ phân giải model. Nền xa của bản dọc dùng lưới nước hẹp hơn.
- Đo riêng nền Emerald bằng tests/tide-sample.cjs, Chromium 158 SwiftShader 390×844 DPR 1 mobile, bỏ 38 lần vẽ đầu, lấy 24 khoảng thời gian. V26.3 b7b9d68 đạt 9,14 FPS ở 300×648. Bản tích hợp b27f349 và bản tối ưu cùng dùng 246×531 thích ứng, từ 1,67 lên 5,57 FPS, P95 từ 1048 xuống 352 ms. Chưa đạt mục tiêu. Không suy rộng kết quả máy ảo sang điện thoại.

- Xưởng sinh vật V26.5 • Chỉ thay rig, bề mặt và góc xem sinh vật. Giữ số phiên bản ứng dụng tại V26.4. Đã nạp lại 6 GLB chuyển động trong Chromium. Chạy node tests/portraits.cjs eagle gull tropic snake whale pterosaur sau khi xuất xưởng để kiểm tra góc toàn thân và cận đầu.

- Xưởng V26.6 • Chi tiết da, vảy, lông và chuyển động cho 6 sinh vật. Không đổi phiên bản giao diện portfolio. Chạy node labs/export.mjs dist/labs creature để dựng riêng xưởng. Kiểm tra bằng tests/lab-qa.cjs, tests/encounters.cjs và QA_POSES=1 node tests/portraits.cjs snake whale eagle pterosaur gull tropic. GLB ba giây có 25, 37 hoặc 49 tư thế nội suy tùy loài.

- Xưởng V26.7 bổ sung lông phủ theo biến dạng cánh, mí mắt, chi tiết bề mặt da và trục bơi giữ chiều dài. Dùng quy trình dựng và kiểm tra riêng xưởng như V26.6. GLB xuất dùng morph target, không có bộ xương để đổi hoạt cảnh. Chưa ghép vào nền.

- V26.8 đưa 6 sinh vật vào 5 cảnh của portfolio. Màu sương theo lãnh địa, độ ướt theo mặt sóng, lông phủ gọn hơn ở xa. Bản Hải trình có hai lựa chọn theo dõi tại Đảo Ngọc. Dựng bằng npm run build, npm run offline và node labs/export.mjs dist/labs.

- V26.9 dùng nguyên năm ảnh world-*.webp tại fbfd7a3. Chỉ bản xem thử trên nhánh review/v26.9-original-rail. Mặt nạ trong src/engine/shore.ts theo tọa độ 1280 × 720. Không dùng mô hình tàu của xưởng hoặc sinh vật trong portfolio. Xưởng và các nguồn gốc vẫn còn trong kho.
- Dựng bằng npm run build và npm run offline. Với CHROME_BIN trỏ đến Chromium, chạy node tests/rail-motion.cjs để ghi riêng lớp cảnh ở 24 mẫu mỗi giây, node tests/background.cjs để đối chiếu 3 tỷ lệ, node tests/five-books.cjs 012340 reduce cho chu trình sách. Nhịp lấy mẫu không đo FPS thiết bị.
