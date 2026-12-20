# Âm thanh V24.0 · Kiểm thử trên Chrome

Chrome 159.0.8154.59 · ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001506) Direct3D11 vs_5_0 ps_5_0, D3D11)

Hai lượt riêng V23.6 và V24.0. Cùng Chrome headless, viewport và drawing buffer 1920 × 1080, DPR 1, Cinematic Ultra, mở rồi đóng lần lượt Royal, Infernal, Celestial, Navigator, Emerald. Không ghi hình trong lượt đo tốc độ. Khoảng khung hình tính giữa các lần gọi render từ lúc bấm đến khi đọc hoặc trở về. P50 và P95 theo mili giây. Mỗi ô ghi trước → sau.

| Rương | Thao tác | FPS TB | P50 | P95 | Khung >50 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| Royal | Mở | 19.82 → 23.87 | 42.7 → 34.8 | 90.9 → 80.8 | 72 → 52 |
| Royal | Đóng | 20.53 → 28.54 | 47.1 → 32.3 | 81.8 → 61.9 | 63 → 32 |
| Infernal | Mở | 22.16 → 24.87 | 39.1 → 35.8 | 80.7 → 71.2 | 59 → 53 |
| Infernal | Đóng | 24.08 → 24.12 | 38.5 → 37.3 | 68.1 → 77.7 | 63 → 63 |
| Celestial | Mở | 27.51 → 28.84 | 33.8 → 31.7 | 61.4 → 66.9 | 37 → 37 |
| Celestial | Đóng | 25.39 → 30.04 | 35.1 → 32.7 | 68.1 → 53.8 | 46 → 16 |
| Navigator | Mở | 22.15 → 29.16 | 42 → 33 | 78.9 → 59 | 65 → 36 |
| Navigator | Đóng | 29.08 → 28.46 | 33.4 → 36.1 | 51.4 → 54.8 | 14 → 22 |
| Emerald | Mở | 16.72 → 20.75 | 51.5 → 38.8 | 113.8 → 100.3 | 83 → 68 |
| Emerald | Đóng | 20.37 → 19.72 | 42.6 → 43.3 | 89.9 → 92.3 | 67 → 62 |

Tổng số khung chia tổng thời gian là 22.55 → 25.68 FPS. Không đạt 45–60 FPS trên máy này. Phép đo đơn lẻ phụ thuộc tải máy, không chứng minh âm thanh làm tăng tốc đồ họa. Xem before.json và after.json để kiểm tra khoảng riêng khi nắp xoay.

| Rương | Tam giác | Tác vụ Chrome % | PCM nghỉ MiB | Nguồn nghỉ | PCM đỉnh tích lũy V24 | Nguồn đỉnh tích lũy V24 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Royal | 698648 | 23.9 → 24.6 | 13.04 → 29.92 | 10 → 3 | 29.92 | 9 |
| Infernal | 650312 | 19.2 → 16.9 | 17.09 → 26.4 | 9 → 2 | 49.82 | 10 |
| Celestial | 223472 | 21.2 → 19.5 | 17.43 → 39.07 | 9 → 3 | 59.45 | 11 |
| Navigator | 111028 | 20.3 → 18.2 | 18.22 → 38.89 | 10 → 4 | 71.57 | 11 |
| Emerald | 1888826 | 20.2 → 16.8 | 17.6 → 42.68 | 9 → 3 | 73.96 | 11 |

Tác vụ Chrome là ΔTaskDuration/ΔTimestamp của luồng trình duyệt được đo qua CDP. Đây là chỉ báo bận trong khoảng mở và đóng, không phải % CPU của hệ thống hay GPU. PCM là kích thước bộ đệm nhận diện được, không bao gồm RAM toàn trình duyệt, giải mã tạm và bộ lọc. Cột nghỉ đo trong lượt riêng ở 1100 × 720 sau 2,55 giây ổn định. Cách đếm V23.6 gồm các ngân hàng đã giải mã, clip, bộ đệm nhiễu và phản xạ. Cách đếm V24 là cache AudioBuffer. Số nguồn V23.6 tính cả các nguồn đã lên lịch.

## Dung lượng và tải

V23.6 ghi nhận 5 lượt tài nguyên âm rời, 10,231,250 byte. Đây là cận dưới vì còn có Foley nhúng trong JavaScript. V24.0 có 111 MP3 riêng biệt, tổng 8.954.485 byte. Sau một vòng có 127 lượt tra cứu kể cả cache, 9,822,420 byte encodedBodySize cộng dồn. Một số tệp dùng lại ở nhiều cảnh. Cả 111 URL cục bộ trả 200 và audio/mpeg. So với trước, V24 dùng thêm RAM PCM và nhiều yêu cầu nhỏ hơn.

| Lượt Royal cục bộ | Sẵn sàng hình ms | Âm đã tải ms | URL | Byte truyền | Cache |
| --- | ---: | ---: | ---: | ---: | ---: |
| cold | 16143 | 16152 | 28 | 1736890 | 0 |
| warm | 6828 | 6858 | 28 | 0 | 28 |
| slow | 20292 | 20304 | 28 | 1736890 | 0 |

Các mốc tính từ lúc bắt đầu thao tác Enter. Âm đã tải đo sau khi hình sẵn sàng và khi không còn yêu cầu chờ, hai nền đã phát. Slow mô phỏng 480.000 byte/giây và trễ 140 ms. Cache cục bộ 600 giây có thể khác CDN. Khi cố tình cho arches.mp3 trả 404, Chrome vẫn mở rương đến trạng thái đọc.

## Định vị và tương tác

Dùng cùng đoạn lift ở các tọa độ thử với camera Three.js. Đo stereo ở nút master trước bộ nén. Chênh (R−L)/(R+L) khi đổi bên -0.408 → 0.399, xoay camera -0.416 → 0.407, HRTF -0.210 → 0.234. Biên độ RMS ở khoảng cách 1 bằng 2.42 lần khoảng cách 7. Đây là phép đo số trên Chrome.

Royal kéo đến 18.5%, hủy và vẫn ở trang 1. Lật tiếp đến trang 2, zoom đạt 1.30×. Cả 5 luồng ghi nhận thao tác đóng sách, trả dây và về cảnh. Sáu lần chuyển không còn lớp cũ ở mốc kiểm tra sau 1,99 giây. Chế độ di động giả lập 390 × 844 kiểm tra vào im lặng, bật âm, giảm chuyển động, thanh âm lượng và lưu tùy chọn. File HTML chạy năm cảnh khi tắt mạng với 66 lần khởi phát nguồn và không có truy cập HTTP. Owner CMS chạy trên D1 mô phỏng với tài khoản thử, chưa ghi dữ liệu người dùng trực tuyến.

## Bằng chứng

Video từ ảnh khung hình Chrome 1280 × 720 và stereo sau bộ nén qua nhánh ghi thử nghiệm. FPS xuất 30, không dùng làm số đo hiệu năng. Căn theo timestamp CDP và độ dài PCM, camera không được nội suy. Độ trễ đồ họa, callback và thiết bị khiến đồng bộ không bảo đảm đến từng mẫu. Video 06 ghép các đoạn mở và đóng, video 07 trích Royal, video 08 là một lượt chuyển cảnh liên tục.

| Video | Khung gốc | PCM giây | Đỉnh dBFS | RMS L / R dBFS |
| --- | ---: | ---: | ---: | ---: |
| 01_forgotten_harbor_audio_test.mp4 | 733 | 24.36 | -5.57 | -29.20 / -31.09 |
| 02_emerald_island_audio_test.mp4 | 707 | 24.62 | -5.97 | -29.66 / -29.48 |
| 03_golden_kingdom_audio_test.mp4 | 911 | 28.54 | -5.55 | -31.05 / -30.48 |
| 04_crimson_abyss_audio_test.mp4 | 598 | 25.05 | -4.59 | -30.43 / -31.44 |
| 05_moonlight_coast_audio_test.mp4 | 644 | 24.19 | -5.96 | -32.68 / -32.78 |
| 08_realm_transition_audio.mp4 | 788 | 29.74 | -13.78 | -30.48 / -31.36 |

## Kiểm tra tải trên máy chủ

Phép đo tốc độ và video ở trên được ghi trước bản sửa giới hạn thời gian tải. Trên web, khi mở Royal bằng kết nối lạnh, Chrome đã hủy arches.mp3 và falls.mp3 ở mốc 16 giây dù hai tệp trả HTTP 200. 26 âm khác giải mã được. Cache-Control của CDN yêu cầu xác thực lại. Bản sửa audio-revision 2 chỉ thay cách chờ và thử lại trên mạng, giữ nguyên 111 tệp, cách phối âm, đồ họa và hành vi ngoại tuyến. Dữ liệu thử lỗi có chủ đích nằm trong retry.json.

Trên bản sửa, Chrome đã phát cả hai nền khi cố tình giữ arches.mp3 trong 18,16 giây và ngắt kết nối đầu tiên của falls.mp3. Một tệp khác trả 404 có chủ đích chỉ được yêu cầu một lần trong lượt đó. Vẫn vào được trang đọc, đóng sách và chuyển đủ năm cảnh. Đã thử lại HTML tắt mạng.
