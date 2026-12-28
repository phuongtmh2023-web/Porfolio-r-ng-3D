# THE LOST TREASURES — MASTER PROMPT V26.1

## Hợp nhất V25 Living World + V25.1 Repair + V26 Modular Repair

Nâng cấp dự án portfolio hiện có của Trần Minh Phương trong Codex/Astra. Mục tiêu: Photorealistic Fantasy 3D, Cinematic Realism, Organic Modeling; trải nghiệm đứng trên tàu giữa năm lãnh địa. Giữ thiết kế đã duyệt, ưu tiên mượt và đẹp, chi phí ngoài công cụ hiện có bằng 0. Đây là đặc tả hợp nhất; không cần nạp lại toàn bộ prompt cũ. Khi tôi yêu cầu thực thi, làm theo thứ tự dưới đây, không trả lại một kế hoạch suông.

## 1. Cách làm ít tốn token

- Lần đầu đọc hướng dẫn repo, trạng thái Git, cấu trúc ngắn và checkpoint hiện có; xác nhận source/build đang làm. Repo tham chiếu: [https://github.com/phuongtmh2023-web/Porfolio-r-ng-3D](https://github.com/phuongtmh2023-web/Porfolio-r-ng-3D). Không mặc định nhánh/commit trong báo cáo cũ còn hiện hành.
- Lưu master này một lần trong docs/MASTER_PROMPT.md; nếu đã có, cập nhật đặc tả và giữ bản cũ trong Git/checkpoint. Dùng docs/STATE.md và docs/ASSETS.csv nếu chưa có tệp tương đương. STATE khoảng 30 dòng: build, bước hiện tại, PASS/FAIL/BLOCKED/NOT TESTED, quyết định, tệp sửa, bằng chứng, bước kế và đầu vào thiếu. ASSETS lưu ID/path/revision/license/trạng thái duyệt và metadata kỹ thuật cần dùng.
- Lượt sau đọc STATE và đúng mục của master cần làm; mở thêm dependency khi cần truy nguyên nhân. Dùng tìm kiếm tên tệp/symbol rồi đọc đoạn liên quan. Không đọc lại lịch sử chat, cả repo, toàn bộ video/ảnh, bundle minified, base64, node_modules, dist hoặc log dài. Lockfile chỉ đọc phần phục vụ dependency; binary kiểm metadata trước.
- Tool output giới hạn ở kết quả cần đánh giá; log/trace dài lưu tệp, trích lỗi liên quan. Không dán toàn bộ mã đã sửa vào chat. Không dùng nhiều tác vụ cùng đọc hoặc làm trùng phạm vi; chỉ song song khi thật sự giảm tổng công việc.
- Mỗi lỗi: bằng chứng → giả thuyết → phép kiểm tra phân biệt → sửa cục bộ → kiểm tra lại. Hai lần cùng cách mà không có tiến triển thì ngừng lặp, đổi cách có căn cứ hoặc yêu cầu đúng đầu vào thiếu; vẫn tiếp tục phần độc lập.
- Không render cả năm cảnh khi sửa một asset; không tạo lại phần đã đạt. Kiểm thử mục tiêu sau sửa, regression liên quan khi tích hợp và trước bàn giao. Chỉ mở rộng kiểm thử khi có rủi ro cụ thể.
- Không tự mở rộng sang tìm hàng loạt asset, dựng sinh vật từ số 0, tạo nhiều ảnh tham khảo, render dài hoặc giải mã bản export khi thiếu source. Trước việc đó, kiểm tài nguyên sẵn có và yêu cầu tôi cung cấp phần thiếu theo mục 2.
- Không có bộ đếm hạn mức thì không bịa số token còn lại hoặc tỷ lệ tiết kiệm. Trước khi ngắt phiên lưu checkpoint; không hứa tự chạy nền. Báo cáo cuối khoảng 200 từ, trừ thông tin cần thiết để bàn giao hoặc xử lý blocker.

## 2. Đầu vào tôi cung cấp để tránh AI dò tìm và làm lại

Chỉ hỏi thứ chưa có và đang cần cho bước hiện tại; tối đa 3 câu ngắn mỗi lượt. Không bắt tôi cung cấp mọi thứ ngay từ đầu. Mẫu yêu cầu: “Cần [tên/path/định dạng] để [việc bị chặn]; phần [X] vẫn tiếp tục được.”

1. Source: repo/workspace đúng phiên bản, nhánh/commit hoặc ZIP source chưa push; lệnh chạy/build nếu không có trong README. Không cần node_modules/cache/dist, mật khẩu, token hay cookie.
2. Mỹ thuật: một ảnh chuẩn đã duyệt cho mỗi rương đang sửa, đúng tên lãnh địa; thêm góc trong/khóa/nắp khi thiếu. Ảnh chỉ làm chuẩn, không thay model 3D. Ảnh existing\_\*\_isolated là bằng chứng lỗi, không phải mẫu cần sao chép.
3. Asset tốn công: GLB/GLTF/BLEND/FBX sinh vật hoặc tàu đã có, texture PBR, rig/animation và nguồn/giấy phép; hoặc link tải miễn phí cụ thể. Nếu chưa có model phù hợp, liệt kê chính xác asset thiếu để tôi cung cấp/chọn phương án. Không tự dựng lại bằng primitive rồi gọi là hoàn thành; không mua asset hay API.
4. Âm thanh: bản thu thực hoặc link có giấy phép cho hành động/khung cảnh đang thiếu. Kiểm manifest trước; không tải lại toàn thư viện. Chưa xác minh nguồn thì đánh dấu, không gọi đó là bản thu thật.
5. Kiểm thử: URL/build đang chạy; clip ngắn đúng lỗi kèm thao tác/thời điểm; máy, GPU, browser, viewport/profile. Chỉ xin trace nếu số liệu hiện có chưa đủ. Thiết bị hay phiên đăng nhập thử dùng cơ chế truy cập đã được cấp, không gửi secret trong prompt.

Lập một danh sách thiếu dùng lại, đánh dấu ưu tiên/blocker và cập nhật phần thay đổi. Tái dùng path đã biết sau khi kiểm tra tồn tại/revision; chỉ tìm lại khi mất, di chuyển hoặc sai phiên bản. Nếu asset chưa đạt hoặc chưa được cấp quyền, giữ BLOCKED cho hạng mục đó và làm phần độc lập; không tự hạ chuẩn để vượt bước.

## 3. Phạm vi V25 phải giữ

Giữ toàn bộ nội dung portfolio thật, ảnh/album, năm rương, năm sách, Đọc nhanh, đa ngôn ngữ nếu đã có, Owner CMS và âm thanh hợp lệ; kiểm manifest thực tế, không ép các con số từ bản cũ. Bảo toàn thay đổi chưa commit; không xóa dữ liệu, dựng lại website, tự đổi URL hoặc ghi đè bản live.

Rương trung tâm sáng và rõ, rương hai bên tối hơn nhưng vẫn là 3D khi nhìn rõ. Dùng bản rương đầy đủ đã được tôi chọn sau khoảng 2 giây làm chuẩn ngay từ đầu. Cùng master xuyên first-visible, +2 giây, đổi vị trí, mở, lấy sách và đóng; giữ silhouette, tỷ lệ, hoa văn, khóa, bản lề, UV và vật liệu. LOD phải cùng thiết kế; khóa mức phù hợp trong tương tác, không đổi ảnh 2D thành một rương khác. Gỗ/kim loại/đá có chất liệu tự nhiên; nguồn sáng, phản xạ và contact shadow hợp lý, không cháy sáng hoặc phủ màu để che lỗi.

Click: rung có trọng lượng → nhả khóa → nắp quay đúng bản lề → khói/ánh sáng theo lãnh địa → sách xuất hiện. Thân rương rỗng thật, thành có độ dày, mặt trong nắp và lớp lót đồng nhất bên ngoài. Tay cầm/dây/xích chuyển động theo trọng lực, quán tính và điểm gắn; chi tiết bắt cố định không tự lắc.

Sách có bìa, gáy, lớp trang và dây cổ riêng từng lãnh địa. Chữ/ảnh gắn đúng mặt trang đang biến dạng, không tách đôi hay còn bản sao đứng yên. Font cổ dễ đọc và đủ dấu Việt. Lăn chuột phóng to ngay trên sách, không thay font/cỡ chữ nguồn/line-break/bố cục; có pan/reset, thao tác chạm tương ứng. Chỉ Owner sửa và lưu nội dung qua backend phân quyền thật; snapshot offline chỉ đọc.

## 4. Năm lãnh địa và chuyển động V25

Giữ ảnh chuẩn ưu tiên hơn mô tả khái quát dưới đây; không thiết kế lại rương đã duyệt.

| Lãnh địa         | Rương, sách và thế giới                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Forgotten Harbor | Rương gỗ hàng hải cũ, la bàn đồng, đai sắt; sách da tối/dây gai. Cảng đá, pháo đài, tàu buồm, hoàng hôn bão xanh xám–hổ phách. Tàu nhấp nhô, buồm biến dạng, dây đổi độ căng, cờ/đèn/khói/mây theo gió, sóng vào rồi rút khỏi cầu cảng. Hải âu đập cánh–lượn–nghiêng, đôi lúc bắt cá tạo splash.                                                                                                 |
| Emerald Island   | Gỗ tối, rễ hữu cơ, đồng ôxy hóa, ngọc lục bảo, rêu có chọn lọc; sách cổ/dây sợi thực vật. Rừng nhiều tầng, đền, thác, sương ẩm. Cành/lá/dây leo khác nhịp theo gió; thác tăng tốc, tách qua đá, bọt và hơi tại va chạm. Anaconda từ rừng xuống cửa sông ven biển → vào nước → bơi quanh → đôi lúc gần mạn → lặn → về rừng; không tấn công/leo boong. Chim, cá, côn trùng/lá rơi có giới hạn.     |
| Golden Kingdom   | Gỗ tối, vàng cũ, sư tử đội vương miện/ruby/huy hiệu K theo mẫu; sách da đỏ sẫm/dây lụa hoặc khóa hoàng gia. Công trình ven biển, cờ vải nặng, thác, tàu xa, bụi trong tia sáng; mây làm ánh thay đổi chậm. Đại bàng lượn–nghiêng–đậu–gập cánh–cất cánh; kiến trúc không rung.                                                                                                                    |
| Crimson Abyss    | Basalt/obsidian, sắt rèn, khe dung nham, khóa cơ khí tròn; sách tối/dây hoặc khóa phù hợp. Núi lửa: nền hoạt động → tích áp → phun → đá rơi → lắng. Khói/tro theo gió, lava theo địa hình; đá có quỹ đạo, xoay và nguội. Đá rơi ngoài khoảng an toàn của tàu: va nước → cột nước/giọt → khoang sụp → sóng lan → bọt/hơi tan. Pterosaur lượn theo khí nóng, đổi độ cao/đập cánh và tránh cột tro. |
| Moonlight Coast  | Gỗ navy, bạc xỉn, armillary/sapphire/trăng sao theo mẫu; sách midnight/dây bạc hoặc khóa trăng. Bờ đá, hải đăng, mây che trăng, sương theo gió; beam quét có chiều sâu, phản trăng theo sóng. Cá voi lưng gù bơi sâu → nổi → thở → đi qua → lặn → rời; nước chảy khỏi lưng/vây, wake tan. Phát quang sinh học nhẹ chỉ nơi nước bị khuấy.                                                         |

Cảnh có tiền–trung–hậu cảnh và khí quyển, parallax/occlusion đúng. Một trường gió mỗi lãnh địa, vật liệu khác nhau phản ứng khác nhau. Scheduler tránh mọi sự kiện đạt đỉnh đồng thời, không loop ngắn dễ nhận ra. Tàu–nước–sinh vật tương tác chung; không chỉ cuộn texture hoặc rung toàn ảnh. Giữ tĩnh những vật cần tĩnh.

## 5. Quy trình sửa và sản xuất

### A. Đúng build, sửa carousel trước

Đọc audit V25/V26 theo lỗi liên quan nếu có; xác minh lại trên build hiện tại, không coi nhận xét cũ là lỗi vẫn tồn tại. Baseline một kịch bản ngắn có vấn đề. Dùng renderer/scheduler/workers/cache sẵn có nếu đúng.

Tách chestReady khỏi archiveReady: không đợi dựng sách chưa nhìn thấy. Cache theo asset ID + quality + revision, preload liền kề theo bộ nhớ, chuẩn bị shader ngoài đường tương tác. Input phản hồi ngay; khi chưa sẵn giữ cảnh hiện tại, báo chuẩn bị có timeout/retry/Đọc nhanh. Latest-request-wins; commit tên–rương–nền–âm thanh đồng bộ. Không timer giả ready, trung tâm trống, destroy/rebuild toàn scene. UI không lắc theo tàu.

Đạt A: chuyển đủ năm rương, đổi hướng/bấm nhanh, cold/warm; không sai cảnh hoặc pop model, thao tác không bị dựng sách chặn.

### B. Sea-lab: sửa tận gốc tàu–nước

Cảnh dev-only dùng renderer/material thật. Nếu boong/cột/nước đang nằm trong ảnh và ghép bằng mask cố định, dựng geometry gần camera dưới shipRoot chung rồi loại phần vẽ trùng khỏi nền. Rương/chân/bóng, mạn/cọc/tay vịn cùng hệ tọa độ; thống nhất camera/projection/depth giữa pass. Cảnh cực xa được giữ nền phù hợp; vật tương tác gần phải có chiều sâu thật. Chuẩn hóa mapping trước khi đổi độ phân giải asset.

Một trường sóng liên tục với swell, sóng phụ và ripple; chung world-space/time/height cho nước, buoyancy, wake và splash. Dùng Gerstner hoặc giải pháp hiện có đạt yêu cầu; không ép FFT/fluid simulation nặng. Fresnel, normal/roughness đa tầng, foam sinh ở đỉnh vỡ và giao hull thật; không dán bọt lên gỗ khô. Bọt trôi/tan, giọt tách tàu đi world-space. Depth che nước đúng; tàu neo không tạo wake chạy nhanh.

Buoyancy nhiều điểm, heave/pitch/roll có quán tính/damping; camera ổn định một phần và giảm chuyển động tùy chọn. Sóng từ đá/sinh vật chỉ tác động tàu khi lan tới.

Đạt B: clip cận mạn/cột ở các viewport, tàu/camera yên rồi động; không mép cắt, cột đôi, hở nền, nước xuyên mạn, bọt dính cột hoặc rương nổi. Chưa đạt thì chưa tích hợp sinh vật mới; có thể làm model riêng.

### C. Creature-lab: model trước, tích hợp sau

Ưu tiên anaconda, pterosaur, cá voi rồi chim. Lab có điểm khởi chạy riêng, dùng pipeline thật nhưng chỉ tải asset đang kiểm, không tải cả năm thế giới. Xin asset/reference còn thiếu theo mục 2 trước việc dựng mới tốn công. Tái sử dụng phần tốt; không coi tăng polygon/noise là sửa giải phẫu.

Pipeline: silhouette/giải phẫu → topology/UV → PBR → rig/deformation → animation → export → nạp lại runtime. Kiểm dưới ánh sáng trung tính và lãnh địa, turntable/cận cảnh/chuyển trạng thái, không fog/bloom che lỗi.

- Rắn: đầu/hàm/mắt/lỗ mũi rõ, cổ liền thân thuôn, giữ thể tích; vảy olive/đốm và bụng đúng tỷ lệ. Trườn bám đất, bơi có sóng truyền dọc thân; phần chìm/ướt/wake đúng, không ống cao su trượt nguyên khối.
- Pteranodon: đầu–mỏ–mào, vai/khớp/ngón cánh đỡ màng đúng; màng biến dạng, không hai tam giác cứng; UV thân/cánh đúng vùng. Đập–lượn–nghiêng chuyển tiếp.
- Cá voi lưng gù: đầu/miệng/mắt, gốc vây và đuôi hữu cơ; vây liền thân, fluke đập đứng, thở/nổi/lặn có trọng lượng.
- Chim: silhouette/lớp lông/đầu cánh, gập cánh và tiếp xúc khi đậu.

Color-space, normal, roughness, metalness và texel density đúng; da/vảy/lông/màng khác nhau, bề mặt ướt phản chiếu môi trường, không clearcoat/rim glow đồng đều. Texture theo cự ly, không ép 4K tất cả. Ghi rig/clip/LOD/đơn vị/trục/license/revision vào manifest.

Đạt C theo từng asset: hình khối, vật liệu và biến dạng đạt mẫu trong runtime; lưu bản đạt, không tạo lại. Model chưa đạt không đưa vào bản cuối.

### D. Ghép Living World

CreatureController nhận world/time/wind/terrain/ocean, phát enterWater/wake/splash/surface/dive. Cảnh chính không dựng lại model. Cùng scale/depth/ánh sáng/bóng/nước; không cắt thân bằng mask màn hình, xuyên tàu/cây/đảo hoặc che UI. Ghép từng asset đạt C vào cảnh đạt B, hoàn thiện đủ năm lãnh địa ở mục 4. Đặt debug trigger để xem hết hành vi thay vì chờ chu kỳ dài.

### E. Hiệu năng, âm thanh, online

Đo toàn cảnh và từng pass: CPU/GPU frame time khi khả dụng, compile/upload/decode, draw calls, memory/GC, overdraw, network. Sửa bottleneck đã xác nhận; culling/LOD/instancing/pooling/compression khi phù hợp. Simulation có tick ổn định và interpolation; chỉ world active chạy đầy đủ. Không cấp phát geometry/buffer hoặc resize target mỗi frame.

Auto dựa trên phép đo và hysteresis, không suy GPU từ số luồng CPU. Giảm công việc ngoài tầm nhìn/hiệu ứng phụ trước; giữ rương và chữ sắc. Mục tiêu native 1920×1080, 60 FPS trên máy tham chiếu đủ năng lực; ghi riêng viewport, drawing buffer, resolution từng pass. Không gọi upscale là native hay hứa Ultra60 mọi máy.

Mỗi hành động có Foley phù hợp: khóa/bản lề/gỗ, mở–đóng rương, dây/bìa sách/lật trang, khí thoát. Mỗi vùng có ambience thực của sóng/gió/gỗ/buồm/chim/rừng/thác/núi lửa/cá voi phù hợp. Âm thanh có nguồn/license, đồng bộ event và khoảng cách; Foley thực cho fantasy, không AI audio hoặc lấy âm phim/game trái phép.

Online dùng tài nguyên versioned/cacheable và tải ưu tiên, không nhét toàn thư viện base64 vào đường tải đầu. Offline snapshot giữ riêng/read-only. CMS thật có xác thực/phân quyền phía server và lưu bền vững; không nhúng password vào frontend. Không đổi production khi chưa có target và quyền triển khai.

## 6. Nghiệm thu, checkpoint và bàn giao

- So sánh trước/sau cùng thiết bị, browser, viewport/profile/kịch bản; ghi build trước và sau riêng. Đo cold/warm, phản hồi input mục tiêu <100 ms, scene-ready riêng; P95 frame interval hướng tới ≤20 ms ở profile 60 FPS, không dùng nó thay các phép đo khung hình thực.
- Kiểm đủ năm rương: first-visible/+2 giây/mở/lấy sách/đóng; đổi nhanh, lật/zoom, resize/tab, audio và memory nhiều vòng. Không cần chạy lại toàn bộ sau mọi sửa nhỏ.
- Clip realtime chứng minh tàu–nước, sinh vật và chuyển cảnh; ảnh tĩnh không chứng minh độ mượt. Build thành công không đồng nghĩa đạt mỹ thuật.
- Guest/non-owner/Owner test theo quyền được cấp; API ghi từ chối người không được phép. Máy khác và GPU/mobile thật chỉ báo đã test khi có thật. Browser context sạch, giả lập hoặc SwiftShader phải ghi đúng giới hạn.
- Nếu thiếu source/asset/thiết bị/backend, đánh dấu hạng mục BLOCKED/NOT TESTED, yêu cầu đúng đầu vào; không bịa FPS, URL, tài khoản hoặc render.
- Sau mỗi bước cập nhật STATE/manifest, giữ bằng chứng ở tệp. Bước PASS chỉ mở lại khi thay đổi có thể gây regression. Không tự dừng sau một rương nếu còn việc độc lập làm được.
- Bàn giao source/asset thực, preview/clip/trace liên quan và bản chưa đạt. Báo ngắn: đã đổi gì; PASS/FAIL/BLOCKED; bằng chứng; tôi cần cung cấp gì; bước kế. Bảo toàn bản live và công việc chưa commit.