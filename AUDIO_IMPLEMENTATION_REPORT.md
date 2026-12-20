# The Lost Treasures · V24.0

Bản dựng tập trung vào âm thanh. Giữ giao diện, mô hình, shader, cơ chế chuyển cảnh, zoom, kho sách và phân quyền chủ sở hữu từ V23.6. Bản trực tuyến dùng cùng D1 và R2. Bản HTML chia sẻ mang theo ảnh chụp dữ liệu công khai ở thời điểm xuất, chạy ngoại tuyến và không có quyền sửa dữ liệu trực tuyến.

## Nguồn và xử lý

Đã đưa 111 tệp MP3 cục bộ vào bản dựng từ 56 nguồn CC0. Từng mục trong [danh mục](AUDIO_ASSET_MANIFEST.json) ghi nguồn, người thu, quyền, mô tả, thiết bị nếu công bố, thời gian cắt, tần số, kênh, mức đỉnh, kích thước, mã SHA-256 và mục đích. Xem [ghi công](AUDIO_LICENSES.md) để mở trang gốc. Nguồn Freesound là bản xem trước MP3 của bản ghi. Một số nguồn BigSoundBank là WAV. Không suy diễn độ phân giải bản gốc từ bản xem trước. Lời mô tả của người đăng là căn cứ xác minh, không có hồ sơ thu tại hiện trường độc lập. Quyền CC0 được ghi theo từng nguồn và [văn bản công bố của Creative Commons](https://creativecommons.org/publicdomain/zero/1.0/).

Đã bỏ ngân hàng nhạc, sóng và nhiễu tổng hợp. Không thêm nhạc hay âm thanh sinh bằng AI. FFmpeg đọc về số thực, trừ độ lệch DC, cắt theo diễn biến vật lý, tạo mép mềm và nối chéo đồng công suất ở vòng lặp. Giữ các kênh của nền, gộp đơn âm đối với nguồn điểm. Mã hóa MP3 96 hoặc 160 kb/s. Kiểm tra lại mức tín hiệu sau giải mã. Mỗi ID có mẫu nghe tách riêng trong audition.wav theo mốc audition.txt. Các mẫu nghe thử được cân mức riêng, còn video dùng bản phối của web.

## Không gian và điều khiển

Một AudioContext sau thao tác của người dùng. Nền gồm biển, thời tiết, động vật và tàu. Tương tác gồm thân rương, máy móc, sách, hơi và giao diện. Phản xạ lấy bản sao âm thật qua hai hoặc bốn đường trễ ngắn, có lọc và phân bố kênh. Bộ nén ở đầu ra. Khi tương tác, gain môi trường hướng tới 0,35 rồi 0,80 khi đọc và 1 khi trả về. Nền, tương tác, âm lượng tổng, chế độ tai nghe và tắt âm được lưu trong lt.audio.v24. Trình duyệt chặn âm có thể bật lại bằng thao tác.

Vị trí người nghe theo ma trận camera Three.js. Nguồn bám gốc rương, trục nắp, khe và sách. Tọa độ tay cầm và khóa xấp xỉ theo thân. Nguồn nước, cờ và dây tàu là điểm ảo trong cảnh nền. Khoảng cách suy giảm theo nghịch đảo, lọc bớt dải cao theo khoảng cách và mức mở. Tai nghe dùng HRTF, loa dùng equalpower. Gió lấy giá trị gust từ cùng mô hình điều khiển cảnh. Tần suất, mức và điểm bắt đầu chi tiết môi trường thay đổi không đồng chu kỳ. Xem [bảng sự kiện](AUDIO_EVENT_MAP.md).

Bản web tải theo cảnh, giữ lại bộ đệm dùng chung, tắt và giải phóng các nguồn khi kết thúc. Ngân sách PCM là 85 MiB hoặc 44 MiB cho thiết bị ít luồng hoặc con trỏ thô, tối đa 25 hoặc 15 tiếng đồng thời. Mốc tải 16 giây từng ngắt cả hai nền Royal trên web. Bản sửa mạng thứ hai dành tối đa 120 giây cho mỗi lượt, thử lại một lần nếu lỗi kết nối hoặc máy chủ và cảnh vẫn còn dùng đoạn đó. Không thử lại 404. Tệp chậm có thể khiến mất tiếng đầu tiên trước khi giải mã xong. Không phát bù một tiếng đã qua. Thẻ ẩn giảm âm rồi tạm dừng. Giải mã dựa trên hỗ trợ MP3 của trình duyệt, không có định dạng dự phòng thứ hai.

## Giới hạn chất liệu

- Gỗ tàu lấy từ bản thu khoang thuyền neo và ván chịu lực. Từng tiếng lắc, khóa và bản lề có thể dùng chung vật thật ở các đoạn khác nhau.
- Dây buộc dùng dây thừng, dây đai da và vải. Không có xác nhận sợi gai dầu, dây vỏ cây hoặc lụa đúng mẫu. Gài vàng và bạc dùng chi tiết kim loại nhỏ. Bìa dùng thắt lưng da, vải và tiếng đóng sách. Dấu sáp mô phỏng bằng chạm da. Giấy là trang sách thực, không xác nhận giấy cổ.
- Hơi thoát lấy từ van cân bằng áp, khí nén, bàn ủi, nước và hơi địa nhiệt. Âm nền núi lửa dùng sóng xa, lửa, bùn địa nhiệt và đá. Bản thu này không ghi tại dung nham. Rương Infernal dùng đá, cánh thép, khóa lưới và kim loại, không dùng tiếng nắp gỗ.
- Chất liệu và thể tích bên trong được ước lượng bằng lọc và mức âm. Phản xạ là mô hình gần đúng, không đo đáp ứng xung của các công trình thật. Không có xác nhận nghe qua tai nghe và loa vật lý hoặc máy điện thoại thật.
- Các thử nghiệm và giới hạn đo lường nằm trong [báo cáo hiệu năng](AUDIO_PERFORMANCE_REPORT.md). Không phát sinh giao dịch mua tài nguyên hay dịch vụ mới.
