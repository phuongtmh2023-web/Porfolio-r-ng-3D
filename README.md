# The Lost Treasures · Portfolio Rương 3D

Portfolio Việt – Anh của Trần Minh Phương. Năm rương tương ứng với Giới thiệu, Kinh nghiệm, Sự kiện, Dự án học tập và Liên hệ. Người xem có thể mở sách 3D, lật trang hoặc dùng chế độ Đọc nhanh.

## V26.4 · Nhánh kiểm thử

Ở chế độ WebGL, năm nền dùng chung boong, lan can, mặt biển và sáu sinh vật 3D với xưởng thử. Đảo và công trình ở xa lấy từ ảnh gốc. Khi WebGL không khả dụng, ứng dụng giữ ảnh nền cũ.

Rương trung tâm hiển thị ngay khi model đã sẵn sàng. Nút mở sách chờ bản thảo tương ứng. Xem [trạng thái](docs/STATE.md) và [tài nguyên](docs/ASSETS.csv).

## V25.0 · Bản thử nghiệm

Nước và sinh vật dùng chung thời gian mô phỏng, hướng gió và tọa độ. Boong cùng lan can vẫn nằm trong ảnh nền gốc. Bộ điều khiển giữ rương 3D và nền cùng nhịp tàu khi cuốn sách còn trên boong. Chế độ thích ứng giảm hoạt động ở xa và tần suất hiệu ứng phụ. Khi bật giảm chuyển động trong hệ điều hành, cảnh sẽ đứng yên.

[Đo Chrome trước và sau](https://github.com/phuongtmh2023-web/Porfolio-r-ng-3D/actions/runs/50865740470) so sánh V24.7 với mốc `d408a5e` trước khi tối ưu thêm lượt vẽ độ sâu. Cả năm bài thử chức năng đạt. Máy đo dựng hình bằng SwiftShader trên CPU và chưa đạt mục tiêu FPS. Cần đo lại trên điện thoại có GPU.

## Chạy trên máy khác

Cài Git và Node.js 24 kèm npm. Dùng Chrome có WebGL 2 và bật tăng tốc đồ họa để xem các cảnh 3D. Máy chủ cục bộ dùng `node:sqlite`. Mở PowerShell hoặc Terminal tại thư mục bạn muốn dùng để lưu dự án.

```sh
git clone --branch v26.1-modular-repair https://github.com/phuongtmh2023-web/Porfolio-r-ng-3D.git
cd Porfolio-r-ng-3D
npm ci
npm run check
npm run build
npm test
npm start
```

Mở [http://127.0.0.1:4321/](http://127.0.0.1:4321/) trên cùng máy. Dừng bằng Ctrl+C. Khi sửa mã nguồn, dừng máy chủ, chạy lại `npm run build` rồi `npm start`. Vite đứng riêng không cung cấp các tuyến API và cơ sở dữ liệu mà bản đầy đủ cần. Khi đổi cổng, dùng biến môi trường `PORT`.

Lần chạy đầu, máy chủ tạo thư mục riêng `.local/` chứa dữ liệu SQLite, ảnh tải lên và khóa biên tập cục bộ `Owner.txt`. Chỉ chủ máy được giữ khóa này. Không cần khóa để xem portfolio. Bản chạy trên máy khác bắt đầu với nội dung mặc định trong mã nguồn. Dữ liệu và phiên đăng nhập trên website đang hoạt động tách biệt với bản này.

## Xuất HTML dùng ngoại tuyến

Sau bước build, chạy lệnh sau.

```sh
npm run offline
```

Mở `dist/Tran-Minh-Phuong-V26.4.html` trực tiếp trong Chrome. Tệp mang theo trình dựng 3D, âm thanh, phông chữ, cảnh nền và bộ ảnh công khai có trong nguồn khi build. Chế độ ngoại tuyến chỉ để xem. Nút loa mặc định tắt, nhấn để bật âm thanh. Không đưa tệp xuất vào Git.

## Kiểm thử

- `npm run check` kiểm tra kiểu TypeScript.
- Sau khi build, `node --test tests/*.test.mjs` kiểm tra thêm tính toàn vẹn, mô phỏng sóng và quyền Owner trong cơ sở dữ liệu tạm.
- Khi có `playwright-core` và biến môi trường `CHROME_BIN`, chạy `node tests/mobile-depth.cjs` để so sánh RGBA từng rương ở tư thế đóng. Lệnh có đồng bộ đọc pixel nên không dùng để đo FPS. Sau khi xuất HTML, `node tests/offline-qa.cjs` kiểm tra đọc ảnh và tương tác với sách khi ngắt mạng.
- `npm test` sau khi build đối chiếu 111 MP3 với danh mục SHA-256, kiểm tra năm cảnh, phông chữ, worker 3D, 19 ảnh cùng gói ảnh thu nhỏ, API đọc sách và giới hạn thư mục máy chủ.
- Trong Chrome, mở lần đầu với bộ nhớ đệm trống. Thử từng rương, lật trang, đóng sách, quan sát dây buộc, nắp rương và kiểm tra âm thanh khi đã bật loa.
- Thử [Đọc nhanh mục Sự kiện](http://127.0.0.1:4321/#events) và [một album](http://127.0.0.1:4321/#events/esuhai-20-nam). Kiểm tra chuyển ngôn ngữ, mở ảnh, chuyển ảnh, đóng bằng Escape và quay về màn hình chính.

## Cấu trúc dự án

| Thư mục hoặc tệp | Nội dung |
| --- | --- |
| `src/engine3d/` | Three.js dựng hình học rương và sách khi chạy. Dữ liệu chạm khắc nằm trong `castings.json`, `profiles.json` và `arms.json`. Các mô-đun ở đây tạo bề mặt PBR, vật liệu, shader, ánh sáng, bóng, ngọc và dây buộc. Không cần tải thêm mô hình GLB/GLTF. |
| `src/engine/` | Điều khiển nắp, camera, thao tác đọc, âm thanh và chuyển động của biển, thác, dung nham. |
| `src/components/`, `src/portfolio/`, `src/content/` | Giao diện, nội dung song ngữ, trình xem ảnh, thông tin liên hệ và mã biên tập. |
| `public/` | Ảnh cảnh, ảnh rương WebP và PNG dự phòng, ảnh sự kiện, phông chữ và MP3. |
| `worker/`, `drizzle/`, `serve.mjs` | API, cấu trúc cơ sở dữ liệu và máy chủ chỉ lắng nghe trên máy cục bộ. |
| `vite.config.ts`, `build.mjs` | Tạo gói ảnh thu nhỏ, biên dịch client và server. Tệp `.openai/hosting.json` khai báo tên liên kết DB và BUCKET chung. |
| `export-web.mjs` | Đóng gói bản HTML dùng ngoại tuyến. |

## Quyền sử dụng và dữ liệu

Giữ lại [thông tin nguồn âm thanh](AUDIO_LICENSES.md), [danh mục âm thanh](AUDIO_ASSET_MANIFEST.json) và [giấy phép EB Garamond](public/fonts/OFL.txt). Các bản ghi âm được ghi nhận là CC0 trong danh mục. Báo cáo âm thanh là tài liệu của giai đoạn phát triển trước.

Portfolio có tên, email, số điện thoại công khai và ảnh sự kiện đã được chủ portfolio duyệt. Việc công bố portfolio không mặc nhiên cấp quyền tái sử dụng hình ảnh, thư mời, thông tin cá nhân hoặc nhãn hiệu cho mục đích khác. Khi làm bản riêng, hãy thay nội dung và tài nguyên bằng những gì bạn có quyền sử dụng.

Giữ mã truy cập, tệp môi trường, dữ liệu cá nhân chưa duyệt và thông tin triển khai ngoài Git. Nếu triển khai dịch vụ riêng, cấu hình nhận dạng chủ sở hữu, cơ sở dữ liệu, kho ảnh và bí mật tại dịch vụ đó. Khi chạy cục bộ, bạn không cần tài khoản dịch vụ hoặc Git LFS.

## Kiểm tra model V26.4

Chạy `npm run dev` rồi mở `/labs/sea.html` hoặc `/labs/creature.html` trên máy cục bộ. Cả hai trang thử độc lập với danh mục công khai.

- Trong cảnh biển, chọn lãnh địa và bấm Ngắm sinh vật để xem cận cảnh. Bấm Về boong để trở lại tàu. Sát mạn và Tạo sóng dùng để kiểm tra va chạm. Đổi lãnh địa sẽ mở lại trang thử. Nút Thêm rương dựng rương của cảnh đang xem.
- Trong xưởng sinh vật, kéo để xoay, cuộn để phóng to, đổi ánh sáng và dùng thanh thời gian. Chỉ một loài được dựng mỗi lần. Mỗi mẫu xuất GLB chuyển động 3 giây từ vị trí chọn, gồm 25 tư thế nội suy.
- Chạy `node labs/export.mjs` để tạo hai HTML tự chứa ở `dist/labs`. Các tệp thử này không chứa nội dung CMS.
- Khi có Playwright Core và biến `CHROME_BIN`, sau khi build chạy `node tests/carousel.cjs` để kiểm tải sách chậm và `node tests/reversal.cjs` để kiểm đổi hướng. Sau khi xuất hai lab, chạy `node tests/lab-qa.cjs` và `node tests/encounters.cjs` để nạp lại và kiểm chuyển động cả sáu GLB. Dùng `node tests/emerald.cjs` để ghi thời gian chờ Emerald và số lệnh vẽ.

Chạy `node tests/background.cjs` để đối chiếu lớp nước với khung ảnh nền ở 15 cấu hình. Chạy `node tests/seascape.cjs` sau khi xuất hai lab để kiểm tra 5 cảnh 3D ngoại tuyến. Kết quả mặc định nằm trong `dist/background` và `dist/seascape`.
