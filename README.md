# Code Quest – Đấu trường lập trình

**[Chơi trực tuyến trên GitHub Pages](https://quochung0902.github.io/code-quest/)** · Không cần tài khoản. Tiến trình lưu trên trình duyệt của từng máy.

Trò chơi học Python bằng tiếng Việt, gồm **10 vùng, 50 màn, 10 Boss**, tối đa 2.500 XP và 150 sao. Học sinh viết Python thật trong trình duyệt, điều khiển robot và sửa chương trình. Tiến trình 15 màn của phiên bản trước vẫn dùng được khi chạy cùng địa chỉ.

![Code Quest](public/hero.png)

## Lộ trình

Mỗi vùng gồm bốn màn luyện tập và một Boss thứ năm.

| Màn | Vùng | Nội dung | Boss |
| --- | --- | --- | --- |
| 1–5 | Làng Tân Thủ | print, sửa lỗi, điều khiển robot | Bọ phá sóng |
| 6–10 | Rừng Biến Số | Biến, kiểu dữ liệu, ép kiểu | Nhện dữ liệu |
| 11–15 | Thung Lũng Toán Học | Toán tử, thứ tự tính | Rồng Bug Virus |
| 16–20 | Thành Phố Logic | if, elif, else, and | Gác cổng Neon |
| 21–25 | Hang Động Vòng Lặp | for, range, while, tích lũy | Giun dung nham |
| 26–30 | Đảo Chuỗi Ký Tự | Chỉ số, cắt chuỗi, chuẩn hóa | Hải tặc Gương |
| 31–35 | Vương Quốc Dữ Liệu | List, tuple, dict | Vua thất lạc |
| 36–40 | Nhà Máy Hàm Số | Hàm, tham số, return | Cỗ máy Titan |
| 41–45 | Mê Cung Thuật Toán | Duyệt, sắp xếp nổi bọt, tìm nhị phân | Nhân sư nhị phân |
| 46–50 | Pháo Đài Bug Virus | Sửa lỗi biên, tham chiếu, xử lý dữ liệu và mã lệnh | Bug Virus tối thượng |

Từ màn 16, các biến trong phần Dữ liệu có sẵn được thiết lập trước mỗi lần chạy. Hãy sử dụng chúng trực tiếp. Game chạy lại chương trình với dữ liệu khác và báo ví dụ chưa đúng. Màn có đường đi yêu cầu đúng thứ tự hành động.

## Cài đặt

Dùng Node.js 22.12+ và npm. Chạy trong thư mục dự án

    npm ci
    npm run dev

Mở http://localhost:5173 hoặc địa chỉ Vite hiển thị. Trong PowerShell có thể dùng npm.cmd. Cài đặt cần Internet. Không cần cài Python. Nếu bỏ qua postinstall, chạy node setup.js để sao chép Pyodide vào public/py.

## Cách chơi

Nhấn ảnh đại diện để đặt tên, chọn nhân vật và xem thống kê. Bắt đầu chơi để đánh thức CODE BOT. Chạy để xem Console, Nộp bài để mở màn. Mỗi màn mới cho 50 XP và 10 vàng. Mỗi 150 XP tăng một cấp. Lần vượt màn đầu tiên mỗi ngày cho thêm 5 vàng. Có thể chơi lại nâng sao qua Bản đồ.

Thử trong phòng thực hành

    for i in range(3):
        move_forward()
    turn_right()
    move_forward()

Robot bắt đầu ở đỉnh sân hướng xuống phải. move_forward() tiến một ô. turn_right() và turn_left() xoay 90 độ. Tránh cây và mép sân. Các hành động phát lại sau khi Python chạy xong. Giới hạn 100 hành động, 5000 ký tự đầu ra, 3 giây chạy mã sau bước tải Python. Dừng sẽ hủy worker.

## Mã nguồn

- main.tsx chứa điều hướng, hồ sơ, cửa hàng, lớp cục bộ và LocalStorage quest.
- lessons.ts chứa vùng, chủ đề và bài theo thứ tự tên, nhiệm vụ, giải thích, mã ban đầu, stdout đích, gợi ý, loại nút AST và đường đi mẫu F/R/L. Mỗi nhóm 5 bài kết thúc bằng Boss.
- advanced.ts chứa các màn 16–50 và fixtures gồm các bộ dữ liệu, kết quả và lộ trình robot. solutions.mjs chứa lời giải dùng cho kiểm thử, không được đưa vào bản dựng game. F là tiến, R rẽ phải, L rẽ trái.
- Play.tsx chứa CodeMirror, Canvas, hoạt ảnh và chấm bài.
- public/run.js chạy Pyodide trong Worker mới mỗi lượt. setup.js sao chép runtime. public chứa tranh nền và bản đồ.
- style.css và vite.config.js cấu hình giao diện và Tailwind.
- check.mjs kiểm thử 50 màn bằng Chrome đã cài. Giữ máy chủ dev ở cổng 5173, chạy npm test trong cửa sổ khác. regression.mjs kiểm tra mở khóa từ hồ sơ cũ, bản đồ di động và bài chỉ in kết quả mẫu. Để kiểm thử bản dựng bằng PowerShell, chạy npm run preview rồi đặt $env:GAME_URL="http://localhost:4173" trong cửa sổ chạy npm test.

## Triển khai

Chạy npm run build rồi npm run preview để kiểm tra. Bản trực tuyến dùng thư mục gốc của nhánh gh-pages. Khi phát hành phiên bản mới, cập nhật nhánh gh-pages bằng nội dung dist, bao gồm .nojekyll. Nhánh main lưu mã nguồn và không tự triển khai. Chạy node pages-test.mjs để kiểm thử trang công khai với Chrome. Với dịch vụ tự build, đặt lệnh npm ci && npm run build và thư mục xuất bản dist. Phục vụ .wasm dưới application/wasm và .mjs dưới text/javascript. Không mở trực tiếp bằng file://.

## Phạm vi

Hướng dẫn theo quy tắc, không dùng AI từ xa. Kiểm tra stdout, vị trí và một số cấu trúc AST, không kiểm chứng mọi cách giải hay chống gian lận. Chưa có kéo thả, dự đoán riêng hoặc trình tạo bài.

Một hồ sơ trên mỗi trình duyệt và origin. Xóa dữ liệu trang sẽ mất tiến trình. Góc giáo viên mô phỏng gán bài cho hồ sơ hiện tại và xuất CSV, chưa có đồng bộ nhiều học sinh, xếp hạng hoặc phân tích lỗi lớp. Không nhập dữ liệu riêng tư. Worker không được truyền hồ sơ và không truy cập trực tiếp DOM hoặc LocalStorage. Đây không phải môi trường cách ly tuyệt đối cho mã độc. Dùng origin riêng không chứa cookie đăng nhập hoặc dữ liệu nhạy cảm. Chưa giới hạn cứng bộ nhớ.
