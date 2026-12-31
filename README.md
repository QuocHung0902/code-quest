# Code Quest – Đấu trường lập trình

**[Chơi trực tuyến trên GitHub Pages](https://quochung0902.github.io/code-quest/)** · Chơi khách trên máy hoặc đăng nhập để đồng bộ qua Supabase.

Trò chơi học Python bằng tiếng Việt, gồm **16 vùng, 80 màn, 16 Boss**, tối đa 4.000 XP và 240 sao. Học sinh viết Python thật trong trình duyệt, điều khiển robot và sửa chương trình. Tiến trình 15 màn của phiên bản trước vẫn dùng được khi chạy cùng địa chỉ.

![Code Quest](public/hero.png)

## Dùng trong lớp

1. Chọn **Đăng nhập / Đăng ký** rồi **Chưa có tài khoản? Đăng ký**. Dùng biệt danh, tên đăng nhập 4–24 ký tự gồm chữ không dấu, số hoặc gạch dưới và mật khẩu riêng ít nhất 10 ký tự. Vai trò tự chọn một lần, không xác minh tư cách giáo viên. Không thu email cá nhân và chưa có phục hồi mật khẩu qua email.
2. Giáo viên vào **Lớp học → Tạo lớp**, gửi riêng mã 12 ký tự. Có thể đổi mã mời, đổi tên hoặc xóa học sinh khỏi lớp. Chỉ dùng mã từ giáo viên đã biết.
3. Chọn một màn hoặc **Tự tạo bài Python**. Nhập tên, đề bài, mã khởi đầu tùy chọn và hạn nộp theo giờ Việt Nam. Bỏ trống để không giới hạn. Sau khi giao, thay đổi hoặc xóa hạn rồi bấm **Cập nhật hạn**. Máy chủ quyết định thời điểm đóng bài.
4. Học sinh vào **Lớp học**, tham gia bằng mã, chọn **Làm bài**, bấm **Chạy** để thử rồi **Nộp bài**. Với bài tự tạo, nhập từng giá trị input() trên một dòng. Đầu vào cá nhân dùng khi chạy thử không được lưu. Khi nộp, trình duyệt gửi mã nguồn cho máy chủ chạy các test do giáo viên tạo. Bài không có test sẽ chấm tay. Màn có sẵn vẫn cần vượt kiểm tra tự động để nộp. Chơi trên bản đồ chỉ cập nhật thành tích cá nhân. Vào đúng bài trong lớp để gửi mã cho giáo viên.
5. Bài nộp mới thay bản trước nếu còn hạn và giáo viên chưa lưu điểm thủ công. Điểm sao của màn lấy mức cao nhất, mã và thời gian lấy lần nộp cuối. Giáo viên chọn **Làm mới → Bảng xếp hạng → Học sinh → Xem mã và chấm**. Nhập 0–10 điểm, tối đa hai chữ số thập phân, kèm nhận xét rồi lưu. Có thể sửa điểm. Mã được hiển thị dạng văn bản, không tự chạy. Học sinh bấm **Làm mới** để xem nhận xét và điểm của mình.
6. Chỉ giáo viên của lớp thấy bảng xếp hạng. Xếp theo tổng điểm đã chấm, bằng điểm cùng hạng, chưa được chấm bài nào thì chưa xếp hạng. CSV gồm sao, điểm từng bài và tổng. Điểm lớp độc lập với XP và sao. Thu hồi bài xóa kết quả bài trong lớp. Rời lớp hoặc xóa thành viên xóa bài nộp của thành viên đó trong lớp, giữ tiến trình cá nhân.
7. Trên máy dùng chung, không lưu mật khẩu vào trình duyệt và luôn **Đăng xuất**. Tài khoản lưu trực tuyến. Tiến trình khách tách riêng, không tự nhập vào tài khoản. Khi chuyển máy hãy đăng nhập lại. Tải lại trang để lấy thay đổi vừa thực hiện từ máy khác.

## Thi đấu trực tuyến

1. Giáo viên mở **Lớp học → chọn lớp → Phòng thi trực tuyến → Tạo phòng thi**. Nhập tên, đặt 1–180 phút và chọn 1–5 đề theo thứ tự thi. Có 12 đề mẫu và các bài Python tự tạo có bộ test trong lớp. Phòng lưu bản sao của đề khi tạo.
2. Bấm **Mở phòng chờ**. Học sinh vào đúng lớp, chọn **Phòng thi trực tuyến**, chọn tên phòng và **Tham gia thi**. Người ngoài lớp không thể tham gia. Người vào muộn dùng thời gian còn lại. Chỉ chủ lớp mới có thể bắt đầu hoặc đóng thi.
3. Khi giáo viên bấm **Bắt đầu thi**, các thí sinh cùng nhận đề và đồng hồ đếm ngược. Chọn bài, thử bằng **Chạy** rồi **Nộp bài**. Dùng nút **Danh sách bài thi** để đổi bài mà vẫn giữ mã nháp trong phòng. Rời phòng hoặc tải lại sẽ mất nháp, điểm đã lưu vẫn còn. Mỗi lần nộp chạy toàn bộ test nên cần nộp trước khi hết giờ. Máy chủ đóng nhận bài đúng hạn.
4. Điểm mỗi bài tối đa 10, tỉ lệ với số test đúng. Nộp nhiều lần chỉ giữ điểm và mã của lần tốt nhất đầu tiên. Xếp theo tổng giảm dần rồi thời gian đạt tổng điểm tăng dần (tính tới giây), trùng cả hai thì đồng hạng. Bảng thi tách riêng điểm bài tập và XP. Thí sinh thấy biệt danh và điểm thi của nhau trong phòng, không xem được mã của bạn.
5. Giáo viên có thể **Kết thúc sớm**. Phòng đã đóng giữ bảng kết quả cho thí sinh đã tham gia và giáo viên. Khi học sinh rời hoặc bị xóa khỏi lớp, dữ liệu thi của học sinh trong lớp cũng được xóa.

Supabase Realtime thông báo có thay đổi, sau đó ứng dụng lấy điểm từ máy chủ với quyền của tài khoản hiện tại. Ứng dụng cũng tải lại định kỳ, mỗi 3 giây nếu mất kết nối Realtime. Khi mất mạng hoàn toàn, số liệu hiển thị có thể cũ. Khi thi, giáo viên thấy bộ đếm ẩn trang và dán vào trình soạn thảo cùng thời điểm gần nhất. Trình duyệt có thể bỏ sót sự kiện và các hành động này có thể hợp lệ. Giáo viên cần đối chiếu trước khi kết luận.

## Đối chiếu bài nộp

Giáo viên mở **Lịch sử & báo cáo gian lận** ở bài tập hoặc bảng xếp hạng phòng thi. Dùng bộ lọc để xem từng học sinh, mở một nhóm để so sánh các bản nộp cùng đề. So sánh cú pháp có bỏ qua chú thích, định dạng và một số tên biến, có thể bỏ sót hoặc báo trùng các lời giải độc lập. Xem mã và trao đổi với học sinh trước khi kết luận.

Mỗi lần nộp được chấp nhận đều được lưu từ khi cập nhật. Các bản cũ chỉ gồm điểm tốt nhất mỗi bài thi và bản bài tập gần nhất còn lưu. Chọn **Làm mới báo cáo** để cập nhật. **Xuất Excel** lấy dữ liệu mới và tạo bốn trang tính về kết quả, lịch sử, tín hiệu và nhóm mã giống nhau. Tệp không chứa mã nguồn hay nội dung test. Chỉ chia sẻ với người được phép xem thông tin học sinh.

## Chấm bằng bộ test

- Trong **Tự tạo bài Python**, nhấn **Thêm test** để nhập từng cặp đầu vào và đầu ra mong đợi (tối đa 10 cặp, đánh dấu **Test ẩn** cho từng cặp cần giữ kín). Nhập nhiều dòng nếu cần. Để trống khi không có dữ liệu. Ví dụ với bài gấp đôi, nhập 21 và 42 cho test đầu, -3 và -6 cho test thứ hai. Không in lời nhắc nhập liệu nếu đề không yêu cầu.
- **Chạy** thử dữ liệu cá nhân. **Nộp bài** gửi mã cho Edge Function judge. Mỗi test có phiên Micro-Monty WebAssembly riêng với 8 MiB và 300.000 đơn vị tính toán. Trình chạy hỗ trợ một phần Python, có thể khác Pyodide khi chạy thử. Hai lần nộp phải cách nhau tối thiểu 2 giây. Sai kết quả, lỗi Python hoặc quá thời gian đều không được điểm test đó. Thời điểm máy chủ nhận kết quả quyết định hạn nộp.
- Máy chủ so sánh đầu ra, chuẩn hóa CRLF và bỏ dấu cách, tab, xuống dòng cuối toàn bộ văn bản. Phân biệt chữ hoa và thường. Điểm bằng 10 × số test đạt / số test, làm tròn hai chữ số. Điểm dùng cho xếp hạng là điểm lần nộp mới nhất, hoặc điểm giáo viên đã chỉnh.
- Học sinh xem kết quả sau khi nộp và trong **Xem bài đã nộp**. Giáo viên chọn **Xem mã và chấm** để xem kết quả và ghi đè điểm. Test ẩn chỉ trả về trạng thái đạt cho học sinh. Không dùng dữ liệu cá nhân hay bí mật thật làm test vì có thể suy đoán qua nhiều lần nộp.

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

| 51–55 | Đồi Cối Xay | Nhập môn · biến, phép tính | Vua đồng cỏ |
| 56–60 | Vịnh San Hô | Cơ bản · rẽ nhánh | Bạch tuộc canh biển |
| 61–65 | Rừng Nấm Sáng | Vận dụng · lặp và chuỗi | Chúa nấm |
| 66–70 | Sa Mạc Hoàng Kim | Trung cấp · tần suất | Pharaoh đá |
| 71–75 | Đài Thiên Văn | Nâng cao · xử lý dãy | Gấu băng |
| 76–80 | Trạm Ngân Hà | Thử thách · tối ưu thuật toán | Lõi thiên hà |

Màn 1–50 thuộc hành trình chính. Màn 51–80 có lộ trình riêng, truy cập từ **Luyện tập** ngay khi bắt đầu. Giáo viên có thể giao một trong 80 màn. Mỗi vùng gồm bốn bài luyện và một Boss.

## Điểm danh và tạo hình

- Mở **Điểm danh** trên trang chủ. Mỗi ngày theo giờ Việt Nam nhận 5 vàng và 1 pha lê. Sau mỗi 7 lượt nhận thêm 3 pha lê, không cần liên tiếp. Khi đã nhận, dùng nút **Đổi quà** để vào lại trạm.
- Tự nhận 3 pha lê tại mỗi mốc 1, 5, 10, 20, 30, 40, 50, 60, 70 và 80 màn khác nhau. Tính cả màn cũ và màn giáo viên giao. Thưởng điểm danh độc lập với thưởng hoàn thành bài trong ngày.
- Đổi pha lê lấy phụ kiện dùng trong game. Mở **Tạo hình nhân vật** để chọn đèn, biểu cảm, kiểu đầu và phụ kiện, rồi lưu. Đổi màu thân robot bằng vàng trong **Cửa hàng**. Chọn biểu tượng hồ sơ cũ sẽ tắt tạo hình cho đến khi lưu lại.
- training.ts chứa bài luyện và bộ test. Rewards.tsx hiển thị trạm quà và robot. rewards-ui.mjs tạo tài khoản kiểm thử để xác minh đồng bộ giữa hai phiên.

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
- check.mjs kiểm thử 80 màn bằng Chrome đã cài. Giữ máy chủ dev ở cổng 5173, chạy npm test trong cửa sổ khác. regression.mjs kiểm tra mở khóa từ hồ sơ cũ, bản đồ di động và bài chỉ in kết quả mẫu. Để kiểm thử bản dựng bằng PowerShell, chạy npm run preview rồi đặt $env:GAME_URL="http://localhost:4173" trong cửa sổ chạy npm test.

## Triển khai

Chạy npm run build rồi npm run preview để kiểm tra. Bản trực tuyến dùng thư mục gốc của nhánh gh-pages. Khi phát hành phiên bản mới, cập nhật nhánh gh-pages bằng nội dung dist, bao gồm .nojekyll. Nhánh main lưu mã nguồn và không tự triển khai. Chạy node pages-test.mjs để kiểm thử trang công khai với Chrome. Với dịch vụ tự build, đặt lệnh npm ci && npm run build và thư mục xuất bản dist. Phục vụ .wasm dưới application/wasm và .mjs dưới text/javascript. Không mở trực tiếp bằng file://.

## Phạm vi

Hướng dẫn theo quy tắc, không dùng AI từ xa. Kiểm tra stdout, vị trí và một số cấu trúc AST, không kiểm chứng mọi cách giải hay chống gian lận. Chưa có kéo thả hoặc dự đoán riêng.

## Cấu hình máy chủ cho bản sao dự án

- Tạo Supabase mới, chạy school.sql, quota.sql rồi supabase/migrations/20261229134637_classroom_grading.sql và supabase/migrations/20261229135635_python_test_suites.sql và supabase/migrations/20261230122444_quest_rewards.sql rồi supabase/migrations/20261230124525_live_competitions.sql và supabase/migrations/20261230125407_server_judge.sql rồi supabase/migrations/20261230130411_submission_review.sql theo thứ tự. Triển khai judge.ts thành Edge Function judge với xác minh JWT bật. Triển khai register.ts thành Edge Function register-player với xác minh JWT bật. Cập nhật config.js với URL và khóa anon công khai dạng JWT của dự án riêng. Không đặt khóa service_role trong trình duyệt hoặc Git. Nếu chưa thay cấu hình, bản sao sẽ dùng máy chủ Code Quest đang hoạt động.
- Supabase Auth quản lý mật khẩu. Trình duyệt dùng sessionStorage cho phiên đăng nhập. Định danh đăng nhập nội bộ sử dụng miền .invalid. Tạo tối đa 240 lượt đăng ký mỗi giờ trên toàn dự án. Không dùng lại mật khẩu từ dịch vụ khác.
- Bảng trong schema cq bật RLS và không cho trình duyệt truy cập trực tiếp. Hàm public.codequest dùng auth.uid() để xác định người gọi, phân quyền theo sở hữu và thành viên. Tài khoản giáo viên chỉ quản lý lớp của họ. Chưa có cơ chế xác minh giáo viên, lọc mật khẩu bị rò rỉ hoặc giới hạn tài nguyên theo từng trường.
- node school-test.mjs chạy PostgreSQL cục bộ với bốn người dùng thử. contest-ui.mjs, online-test.mjs và school-ui.mjs tạo tài khoản thật để kiểm thử tích hợp, chỉ chạy trên dự án thử riêng. GAME_URL cho school-ui.mjs mặc định là http://localhost:4173.
- Không nhập dữ liệu riêng tư vào bài tập. Worker không được truyền hồ sơ. Chưa có giới hạn cứng bộ nhớ hoặc môi trường cách ly tuyệt đối cho mã Python độc hại.

## Giọng nói tiếng Việt

Mở biểu tượng loa để điều chỉnh giọng nói hoặc tắt tự đọc. Các nút nghe lại gợi ý đã mở không thay đổi số sao. Trình duyệt tải từng tệp MP3 trong public/voice khi phát. Khi sửa nhiệm vụ hoặc gợi ý, cần cập nhật tệp task hoặc hint tương ứng theo chỉ số màn bắt đầu từ 0.

Lời thoại tổng hợp bằng Piper với [vi_VN-vais1000-medium](https://huggingface.co/rhasspy/piper-voices/tree/main/vi/vi_VN/vais1000/medium). Dữ liệu [VAIS-1000 Vietnamese Speech Synthesis Corpus](https://ieee-dataport.org/documents/vais-1000-vietnamese-speech-synthesis-corpus) của VAIS theo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Đã điều chỉnh cách đọc từ khóa, cao độ và nhịp, thêm hiệu ứng vang cho Boss và nén MP3.

## Trái Tim Sao

Lần đầu bấm **Bắt đầu chơi** trên trình duyệt mới, phim hoạt hình bốn cảnh sẽ giới thiệu câu chuyện. Chọn **Phim mở đầu** để xem lại. Mỗi Boss đã thắng tương ứng một mảnh sao, kể cả những Boss đã vượt qua trước bản cập nhật. Hai tuyến phiêu lưu và luyện tập có thể hoàn thành theo thứ tự bất kỳ. Đoạn kết xuất hiện khi đã thắng cả 16 Boss.

Lời dẫn và hội thoại trong story.ts dùng cùng giọng Piper được ghi nguồn ở trên. Kiểm thử bằng node story-test.mjs và node voice-test.mjs trên bản xem trước ở cổng 4173.

## Người giữ sao và phim chuyển vùng

Mỗi Boss có tạo hình, chiêu và một câu hỏi phản đòn riêng. Nếu nộp sai, học sinh có thể trả lời câu hỏi để hóa giải chiêu và nhận chỉ dẫn hoặc sửa mã ngay. Phản đòn không thay đổi điểm hay số sao.

Chọn **Màn tiếp theo** sau khi thắng Boss để xem phim chuyển vùng. Trong danh sách màn, chọn **Xem phim chuyển vùng** để xem lại. Khi đủ 16 mảnh, chọn **Xem phim kết thúc** ở màn chiến thắng hoặc trên trang chủ. Các đoạn phim chạy trực tiếp trong trình duyệt. Phần lời mới trong cinema.ts dùng cùng giọng Piper nêu trên.

## Trang bị và kỹ năng chiến đấu

Mở **Cửa hàng → Xưởng nâng cấp**. Mỗi tài khoản bắt đầu với một lõi, nhận thêm một lõi sau mỗi năm màn khác nhau đã hoàn thành, tối đa 15 lõi. Tiến trình cũ được tính. Mỗi cấp dùng một lõi, tối đa năm cấp mỗi món. Giáp tăng 15 máu, pháo tăng 8 sát thương và bộ sửa chữa tăng 7 máu hồi mỗi cấp. Khi dựng máy chủ riêng, áp dụng thêm supabase/migrations/20261231135934_robot_equipment.sql sau các migration trước.

Khi đấu Boss, mỗi lần bắn pháo, bật khiên hoặc sửa chữa tốn một năng lượng. Mỗi lần Boss tấn công hoặc phản đòn đúng hồi một năng lượng, tối đa ba. Pháo và phản đòn đưa Boss xuống thấp nhất 1 HP. Chỉ lời giải Python đúng mới kết thúc trận, kể cả khi Boss còn đầy máu. Khi robot hết máu, khởi động lại trận giữ nguyên mã và số gợi ý đã dùng. Chạy thử không tiêu hao máu. Các kỹ năng không thay đổi điểm bài tập hay thi đấu.

Dùng node battle-test.mjs trên máy chủ xem trước cổng 4173 để kiểm tra giao diện, trang bị khách và trận Boss.

## Tổ đội săn Boss

Sau khi đăng nhập, vào **Lớp học → chọn lớp → Tổ đội săn Boss**. Giáo viên hoặc học sinh chọn một trong 16 Boss để mở phòng. Chọn cùng mã đội trong lớp, chờ đủ 2–4 học sinh rồi bấm **Bắt đầu trận**. Giáo viên có thể xem số lần nộp, điểm cao nhất và lượt hỗ trợ. Đội đang đấu có thể quay lại từ danh sách phòng. Nút đóng phòng kết thúc trận cho mọi người.

Mỗi học sinh được giao một bài riêng trong ngân hàng 12 đề chia thành 3 mức. Mỗi bài đạt 10/10 gây 50 sát thương một lần. Đội có 100 máu, nộp sai mất 20 máu. Mỗi người tặng được một khiên cho một đồng đội chưa giải xong để chặn một lần mất máu. Mọi thành viên phải giải đúng để thắng. Hệ thống tự cộng 10 vàng cho mỗi người lần đầu thắng từng Boss tổ đội, độc lập với bản đồ cá nhân. Không chia sẻ mã nguồn giữa các thành viên. Bản nháp chỉ giữ trong phiên xem tổ đội.

Khi cài máy chủ riêng, chạy thêm supabase/migrations/20261231140649_team_raids.sql sau migration trang bị. Dùng Edge Function judge hiện có. Các bộ test của tổ đội trong cơ sở dữ liệu phải đồng bộ với contest-bank.ts khi thay đề. Chạy node school-test.mjs để kiểm tra dữ liệu cục bộ. raid-test.mjs là kiểm thử trực tuyến tạo một lớp với ba tài khoản thử.
