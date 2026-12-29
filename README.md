# K·Ace

Bàn poker Texas Hold'em cho 2–9 người, chơi bằng chip ảo ngay trên trình duyệt. Không có tiền thật, không cần tài khoản. Mở bằng link là chơi được, muốn thì cài lên máy như một app.

**Chơi ngay:** https://hoantheboy.github.io/poker-doi-web/

## Ba cách chơi

| Cách chơi | Khi nào dùng | Cách vào |
| --- | --- | --- |
| Phòng với bạn bè | Mỗi người một máy, 2–9 người | **Tạo phòng mời bạn**, rồi gửi link hoặc đưa mã QR |
| Đấu với bot | Tập một mình, 1–8 bot với 3 phong cách | **Đấu với bot** ở Sảnh chơi |
| Chung một máy | Chỉ có một điện thoại | **Chung một máy**, bài được che giữa mỗi lượt |

Lỡ tải lại trang hoặc đóng tab, mở lại là về đúng ghế cũ với đúng số chip.

## Cài lên máy

App và link là cùng một trang, nên cài hay không vẫn chơi chung phòng được.

- **Máy tính (Edge, Chrome) và Android:** mở trang, vào **Cài đặt → Giới thiệu → Cài lên máy**, hoặc bấm biểu tượng cài ứng dụng ở cuối thanh địa chỉ.
- **iPhone, iPad:** mở trang bằng Safari, bấm **Chia sẻ** (có máy phải bấm **•••** trước), chọn **Thêm vào Màn hình chính**, để bật **Mở dưới dạng ứng dụng web** rồi bấm **Thêm**.

App trên iPhone lưu dữ liệu riêng với Safari. Muốn mang tên và lịch sử sang thì **Xuất JSON** ở Safari rồi **Nhập JSON** trong app.

Mất mạng vẫn mở được trang để luyện với bot. Có mạng thì trang luôn lấy bản mới nhất. Nếu một máy trong nhóm trông khác các máy còn lại, bấm **Cài đặt → Giới thiệu → Làm mới bản mới nhất**.

## Mời bạn vào phòng

1. Chủ bàn bấm **Tạo phòng mời bạn** rồi gửi link qua Zalo, Messenger, hoặc đưa mã QR cho người ngồi cạnh.
2. Bạn bè mở link, đặt tên và vào ghế. Đang dùng app thì bấm **Nhập mã** rồi dán link. Ai đến giữa ván thì ngồi xem, ván sau vào chơi.
3. Đủ người thì chủ bàn bấm **Bắt đầu với … người**. Thiếu người thì **Thêm bot**.

Máy của chủ bàn giữ bộ bài và làm trọng tài: mỗi máy khác chỉ nhận phần người đó được thấy, bài úp của người khác không bao giờ được gửi đi. Vì vậy máy chủ bàn cần mở trang suốt buổi chơi, và nên là máy của người cả nhóm tin tưởng.

### Phòng online qua Firebase

Mặc định các máy nối thẳng với nhau, nên một số mạng 4G hoặc mạng công ty sẽ chặn. Có Firebase thì phòng đi qua cơ sở dữ liệu của bạn và không phụ thuộc vào việc hai máy có nối thẳng được hay không.

1. **Cài đặt → Phòng online**: làm theo hướng dẫn trên trang (tạo dự án miễn phí, dán bộ quy tắc, dán `firebaseConfig` hoặc địa chỉ cơ sở dữ liệu).
2. Chỉ máy tạo phòng cần cài. Link mời đã kèm sẵn địa chỉ, bạn bè mở link là vào được.
3. Muốn tạo phòng từ máy khác của mình: **Phòng online → Dùng trên máy khác**, quét QR hoặc mở link ở máy đó.

Nội dung ván được mã hóa giữa các máy trước khi gửi lên. Không dùng Firebase mà muốn khai máy chủ STUN/TURN riêng thì vào **Phòng online → Nâng cao**.

## Phím tắt trên máy tính

| Phím | Việc |
| --- | --- |
| `F` | Fold |
| `C` | Check hoặc Call |
| `R` | Tới ô nhập mức Raise |
| `Enter` | Xác nhận mức Raise |
| `Esc` | Đóng bảng đang mở |

Đang gõ vào ô nhập liệu thì phím tắt tự tắt.

## Dữ liệu của bạn

- Tên, cài đặt, sổ buổi chơi và lịch sử ván chỉ nằm trong `localStorage` của máy đang dùng.
- **Cài đặt & Dữ liệu** có nút **Xuất JSON** và **Nhập JSON** (gộp hoặc ghi đè) để sao lưu hay chuyển máy.
- `firebaseConfig`, nếu có, cũng chỉ lưu trên máy và đi kèm trong link mời. Trong mã nguồn không có khóa nào.
- Dữ liệu của bản Poker Đôi trên cùng địa chỉ được tự chuyển sang khi mở trang lần đầu.

Trang chỉ gọi ra ngoài tới: PeerJS Cloud (giúp các máy tìm thấy nhau), máy chủ STUN của Google và Cloudflare, TURN mặc định của PeerJS, jsDelivr hoặc unpkg (thư viện), Google Fonts, và Firebase của bạn nếu bạn bật. Không có mã theo dõi.

## Sửa trang

| Tệp | Vai trò |
| --- | --- |
| `index.html` | Toàn bộ trang: HTML, CSS, JavaScript thuần, không có bước build |
| `manifest.webmanifest`, `icons/` | Tên và biểu tượng khi cài lên máy |
| `sw.js` | Giữ sẵn trang để mở được khi mất mạng |

Sửa, lưu, đẩy lên `main` là GitHub Pages tự cập nhật. Chỉ chép riêng `index.html` đi chỗ khác thì trang vẫn chạy, chỉ thiếu phần cài lên máy và mở khi mất mạng.

- Màu và cỡ chữ: các biến `--kace-*` ở đầu phần `<style>`.
- Đổi cấu trúc dữ liệu: tăng `APP.schema` và thêm bước nâng cấp trong `StorageManager.migrate`.
- Đổi số phiên bản: sửa `APP.version` trong `index.html` và tên kho `KEEP` trong `sw.js`.
- Kiểm tra nhanh luật chơi: gõ `runEngineSelfTests()` trong Console, hoặc bấm 5 lần vào số phiên bản ở Cài đặt.

Thư viện dùng tới: [Tailwind CSS](https://tailwindcss.com), [PeerJS](https://peerjs.com), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), [Firebase JS SDK](https://github.com/firebase/firebase-js-sdk). Phông chữ: Space Grotesk và Be Vietnam Pro.

## Các bản trước

- **1.1.0** (30/12/2026): phòng online gọn lại và chạy qua Firebase, cài được lên máy, chip SB/BB cạnh ghế, bộ avatar nét mảnh, cược nhanh theo pot sau khi call, phím tắt, ngăn kéo gợi ý trên điện thoại, biểu đồ lãi lỗ.
- **1.0.0**: commit [`49ecf4e`](https://github.com/HoanTheBoy/poker-doi-web/tree/49ecf4e).
- **Poker Đôi** (2–4 người): commit [`e1de328`](https://github.com/HoanTheBoy/poker-doi-web/tree/e1de328). Các thư mục `glass/`, `src/`, `tests/`, `ui/` cùng `package.json`, `package-lock.json` thuộc bản đó, trang mới không dùng tới.
