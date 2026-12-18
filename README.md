# Poker Đôi

Bàn poker Texas Hold'em cho 2 đến 4 người, chơi bằng chip ảo (không có tiền thật, không cá cược). Giao diện tiếng Việt, làm cho điện thoại.

Chơi ngay: https://hoantheboy.github.io/poker-doi-web/

## Chơi trên nhiều điện thoại, tối đa 4 người (không cần tài khoản)

1. Người thứ nhất mở trang, nhập tên, bấm **Tạo bàn mới**, rồi bấm **Gửi link mời** để gửi link qua Zalo, Messenger…
2. Người thứ hai mở link đó. Trang tự tạo **mã trả lời**, bấm **Gửi mã trả lời** để gửi lại.
3. Người thứ nhất dán mã trả lời vào ô và bấm **Kết nối**. Hai máy vào bàn, bấm **Chia bài** là chơi.
4. Muốn thêm người: chủ bàn về sảnh, bấm **Mời thêm người** và làm lại bước 1 đến 3 với người mới (tối đa 4 người). Người mới vào từ ván sau, người cũ giữ nguyên chip.

Mỗi máy khách nối thẳng với máy chủ bàn bằng WebRTC, không qua máy chủ nào của trang. Chỉ có máy STUN công cộng của Google (`stun.l.google.com`) được hỏi để mỗi máy biết địa chỉ mạng của mình; nó thấy địa chỉ IP, không thấy ván bài.

- Máy người tạo bàn giữ ván thật và chỉ gửi cho mỗi người những gì họ được thấy: không có bộ bài, bài của người khác úp cho tới khi lật bài.
- Cùng một mạng Wi-Fi thì nối được chắc chắn nhất. Qua 4G, một số nhà mạng chặn kiểu nối thẳng này nên có lúc không nối được.
- Nếu link mời mở trong trình duyệt của ứng dụng chat không chạy, hãy mở bằng Safari hoặc Chrome.
- Mất kết nối thì người tạo bàn bấm **Tạo bàn mới** lần nữa: ván đang chơi được giữ nguyên.

## Các cách chơi khác

- **Chung một máy**: chuyền điện thoại cho nhau, bài tự úp lại mỗi khi đổi lượt.
- **Luyện với máy**: tập một mình, máy đi theo gợi ý và thỉnh thoảng tố bất ngờ.
- **Trong Claude**: nếu trang được mở như một trang Claude, có thêm bàn chung lưu trong Claude (người thứ hai cần tài khoản Claude và quyền Editor).

## Cảm giác chơi cùng nhau

Đồng hồ 30 giây cho mỗi lượt (hết giờ thì tự xem bài, không được thì tự bỏ bài), avatar có vòng đếm giờ, chip trượt vào pot và về tay người thắng, lá bài lật có hiệu ứng, bong bóng báo nước đi và biểu cảm nhanh gửi cho nhau.

## Hỗ trợ người mới

- Bấm nút **Gợi ý** dưới bàn để mở phần gợi ý, bấm **Đóng** để cất đi. Trong đó có công tắc bật/tắt viền vàng cho nút nên đi.
- Đọc tay bài hiện tại (ví dụ "Hai đôi (thú) K và 8") và ước tính khả năng thắng bằng cách chia thử ngẫu nhiên.
- Khi bị cược: tính tỉ lệ pot và gợi ý Bỏ / Xem / Theo / Tố, nút được gợi ý có viền vàng.
- Đếm lá chờ sảnh, thùng và mẹo nhân 2/4.
- Tab "Học luật": 6 bước luật chơi, thứ tự 9 nhóm tay bài có ví dụ, giải thích các nước đi.

## Luật đã cài

Heads-up No-Limit Hold'em: mỗi người 1.000 chip, mù 10/20. Nhà cái đặt mù nhỏ và đi trước ở vòng đầu, đi sau ở các vòng sau. Tố tối thiểu bằng mức tăng trước đó. Tất tay thì chia hết bài, phần cược không ai theo được trả lại. Hoà thì chia đôi pot.

## Cấu trúc

- `index.html`: giao diện.
- `glass/`: các nút kính (glass.js, glass.css) đã đóng gói sẵn, trang chỉ cần nạp hai tệp này.
- `ui/`: mã nguồn các nút kính, dùng bộ [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) (MIT, giấy phép trong `ui/LICENSE-liquid-glass`) với React 19 và Tailwind CSS v4.
- `src/poker.js`: luật chơi, chấm tay bài, chia pot.
- `src/coach.js`: gợi ý cho người mới và nước đi của máy.
- `src/link.js`: nối thẳng hai máy bằng mã mời và mã trả lời.
- `tests/`: kiểm tra luật và chạy thử giao diện bằng jsdom, gồm một ván nối thẳng hai máy qua WebRTC thật (node-datachannel).

## Chạy thử

```
npm install
npm test
```

Đóng gói lại các nút kính sau khi sửa `ui/src/main.tsx`:

```
cd ui
npm install
npm run build
```

Giấy phép MIT.
