# K·Ace

Bàn poker Texas Hold'em cho 2–9 người, chơi bằng chip ảo ngay trên trình duyệt. Không có tiền thật, không cần tài khoản, không cần cài đặt.

**Chơi ngay:** https://hoantheboy.github.io/poker-doi-web/

## Ba cách chơi

| Cách chơi | Khi nào dùng | Cách vào |
| --- | --- | --- |
| Phòng với bạn bè | Mỗi người một máy, 2–9 người | **Tạo phòng mời bạn**, rồi gửi mã 6 ký tự, link hoặc mã QR |
| Luyện với bot | Tập một mình, 1–8 bot với 3 phong cách | **Luyện với bot** ở Sảnh chơi |
| Chung một máy | Chỉ có một điện thoại | **Chung một máy**, bài được che giữa mỗi lượt |

Lỡ tải lại trang hoặc đóng tab, mở lại là về đúng ghế cũ với đúng số chip.

## Mời bạn vào phòng

1. Chủ bàn bấm **Tạo phòng mời bạn** rồi gửi link qua Zalo, Messenger, hoặc đưa mã QR cho người ngồi cạnh.
2. Bạn bè mở link, đặt tên và vào ghế. Ai đến giữa ván thì ngồi xem, ván sau vào chơi.
3. Đủ người thì chủ bàn bấm **Bắt đầu với … người**. Thiếu người thì **Thêm bot**.

Máy của chủ bàn giữ bộ bài và làm trọng tài: mỗi máy khác chỉ nhận phần người đó được thấy, bài úp của người khác không bao giờ được gửi đi. Vì vậy máy chủ bàn cần mở trang suốt buổi chơi, và nên là máy của người cả nhóm tin tưởng.

### Nếu có máy không vào được

Các máy nối thẳng với nhau, nên một số mạng 4G hoặc mạng công ty sẽ chặn. Thử lần lượt:

1. Dùng chung một mạng Wi-Fi.
2. **Cài đặt → Máy chủ STUN/TURN riêng**: khai máy chủ TURN của bạn.
3. **Cài đặt → Phòng ổn định qua Firebase**: tạo dự án miễn phí, dán bộ quy tắc và `firebaseConfig` theo hướng dẫn ngay trên trang. Nội dung ván được mã hóa trước khi gửi lên.

## Dữ liệu của bạn

- Tên, cài đặt, sổ buổi chơi và lịch sử ván chỉ nằm trong `localStorage` của máy đang dùng.
- **Cài đặt & Dữ liệu** có nút **Xuất JSON** và **Nhập JSON** (gộp hoặc ghi đè) để sao lưu hay chuyển máy.
- `firebaseConfig`, nếu có, cũng chỉ lưu trên máy và đi kèm trong link mời. Trong mã nguồn không có khóa nào.
- Dữ liệu của bản Poker Đôi trên cùng địa chỉ được tự chuyển sang khi mở trang lần đầu.

Trang chỉ gọi ra ngoài tới: PeerJS Cloud (giúp các máy tìm thấy nhau), máy chủ STUN của Google và Cloudflare, TURN mặc định của PeerJS, jsDelivr hoặc unpkg (thư viện), Google Fonts, và Firebase của bạn nếu bạn bật. Không có mã theo dõi.

## Sửa trang

Toàn bộ trang nằm trong một tệp `index.html` (HTML, CSS, JavaScript thuần), không có bước build: sửa, lưu, đẩy lên `main` là GitHub Pages tự cập nhật.

- Màu và cỡ chữ: các biến `--kace-*` ở đầu phần `<style>`.
- Đổi cấu trúc dữ liệu: tăng `APP.schema` và thêm bước nâng cấp trong `StorageManager.migrate`.
- Kiểm tra nhanh luật chơi: gõ `runEngineSelfTests()` trong Console, hoặc bấm 5 lần vào số phiên bản ở Cài đặt.

Thư viện dùng tới: [Tailwind CSS](https://tailwindcss.com), [PeerJS](https://peerjs.com), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), [Firebase JS SDK](https://github.com/firebase/firebase-js-sdk). Phông chữ: Space Grotesk và Be Vietnam Pro.

## Bản cũ

Bản Poker Đôi (2–4 người) nằm ở commit [`e1de328`](https://github.com/HoanTheBoy/poker-doi-web/tree/e1de328). Các thư mục `glass/`, `src/`, `tests/`, `ui/` cùng `package.json`, `package-lock.json` thuộc bản đó, trang mới không dùng tới.
