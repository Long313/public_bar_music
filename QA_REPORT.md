# QA REPORT — Public Bar Music v0.2.1

Ngày kiểm thử: 2026-12-22 · Người thực hiện: QA tự động (Playwright) + review mã nguồn
Môi trường: MacBook M1, macOS, Google Chrome (Playwright 1.48.2, `--headless=new`, WebGL thật qua ANGLE/Metal,
vsync 60 Hz). Mobile = **giả lập** iPhone 13 (viewport 390×664, DPR 3, cảm ứng) trên cùng máy — chưa thử trên điện thoại thật.

## 1. Tóm tắt

| Hạng mục | Kết quả |
|---|---|
| Unit test (vitest) | **27/27 pass** |
| E2E Playwright | **45/45 pass** (lần chạy cuối, 3 project: qa-desktop 41, qa-mobile 3, prod 1) |
| Lỗi tìm thấy & đã sửa | **12** lỗi game (B1–B12) + 2 lỗi trong công cụ debug |
| Nút không hoạt động | **0** / 120 nút được bấm tự động trên 10 màn hình |
| Chơi tự động 1 tuần | 7/7 ngày qua UI thật → báo cáo → ngày tiếp theo → ending |
| Rò rỉ bộ nhớ | Không còn sau khi sửa B9 (10 đêm liên tục: texture GPU cố định 82, heap ổn định ~24 MB) |
| FPS (desktop, đêm mưa, 10 khách) | 60 / 60 / 60 (High / Medium / Low), min 60 — giới hạn vsync |
| Production build | `npm run build` thành công; bản production **không** chứa công cụ debug (có test xác nhận) |

## 2. Cách chạy

```bash
npm test                  # unit
npm run qa                # build prod + build QA + toàn bộ E2E
npx playwright test tests/e2e/11-week.spec.ts      # một nhóm
```

- `qa-desktop`: chạy trên `dist-qa` (build `--mode qa`, có debug) tại cổng 4174.
- `qa-mobile`: file `*mobile.spec.ts`, iPhone 13 + Chromium.
- `prod`: `*prod.spec.ts` trên `dist` thật, cổng 4173.
- Kết quả JSON: `docs/qa/playwright-results.json`; số đo: `docs/qa/perf-presets.json`, `perf-memory.json`,
  `week.json`, `buttons.json`; ảnh bảng debug: `docs/qa/debug-panel.png`.

Nguyên tắc kiểm thử: mọi thao tác người chơi đi qua **UI thật** (click nút, kéo núm, chạm/click vào điểm 3D trên canvas,
phím tắt). Debug API chỉ dùng để *dựng tình huống* (tua giờ, đặt tiền, gọi sự kiện) và *đọc trạng thái* (state, vị trí
object 3D, độ sáng pixel, RMS âm thanh, số draw call). Kết quả hiển thị được xác minh bằng cả DOM, state game,
scene graph three.js và pixel của canvas.

## 3. Debug mode (chỉ dev / QA)

- Bật khi `import.meta.env.DEV` hoặc `VITE_PBM_DEBUG=1` (`.env.qa`, `npm run build:qa`). Mọi nhánh debug nằm sau
  hằng số `DEBUG` và `import()` động → bị loại khỏi `npm run build`. Đã kiểm tra: `dist/` không có chuỗi `__pbm`,
  không có chunk `DebugTools`; test `12-prod` xác nhận không có `window.__pbm`, không có nút DEBUG, F9 không làm gì.
- **F9** / Ctrl+\` / nút `DEBUG (F9)`: bảng gồm
  - Thời gian: x1…x32, nhảy tới 19:45 / 21:30 / 23:30 / 00:30 / 01:00.
  - Thứ: T2…CN (khởi động lại đêm theo thứ đó).
  - Khách: chọn 12 khách quen + walk-in → đi tới / ngồi ngay / xe mang đi / mở hội thoại.
  - Sự kiện: 15 nút, tự dựng điều kiện cần (heat cao cho công an, hết đá…).
  - Animation: 25 clip cho Long hoặc khách test.
  - Tiền: ±100k / ±1000k.
  - Ánh sáng: khóa từng preset giờ hoặc "Theo giờ".
  - Ending: xem ngay từng ending, hoặc "đk" để dựng điều kiện rồi chơi nốt đêm cuối thật.
- Console: `window.__pbm.debug` (`fastForward(min,{autoplay})`, `autoplayStep()` bot chơi, `state()`, `object(name)`,
  `project(x,y,z)`, `renderer()`, `audio()`, `anim(key)`…).

## 4. Kết quả theo hạng mục

| # | Spec | Kiểm tra | KQ |
|---|---|---|---|
| 1 | 01-menu | New Game qua UI (mùa 7 ngày, chọn ô), Continue sau reload, Load/Xóa ô, Settings lưu bền qua reload, Credits & Free Mix | ✅ 5 |
| 2 | 02-shop | Checklist mở quán; **click điểm 3D trên canvas** (cửa kính trượt, neon, quạt, loa); neon sáng/tắt đo bằng độ sáng pixel; quạt quay (rotation thay đổi) bật/tắt; quy trình đóng cửa (dọn bàn, tắt loa/quạt/neon, đóng cửa) | ✅ 5 |
| 3 | 03-audio | AudioContext chạy, RMS > 0; 8 preset, BPM, mute/solo, kiểu chơi; **kéo núm Bass** → EQ low đổi & phân tích bass đổi; woofer 3D nhún theo bass | ✅ 3 |
| 4 | 04-characters | 25 clip chạy trên Long (pose xương thay đổi); vòng đời khách arriving→ngồi→gọi→uống→đứng→rời; khách tự đến + xe mang đi (clip Ride); trình xem clip debug | ✅ 4 |
| 5 | 05-bar-dialogue | Pha tay đủ 8 bước qua UI → phục vụ → tiền tăng; pha nhanh, hết nguyên liệu, nhập hàng; hội thoại qua bảng Khách, chọn đáp án → quan hệ thay đổi | ✅ 3 |
| 6 | 06-events | Mưa (hạt mưa, vũng nước, kênh rain); mất điện (cảnh tối đi đo bằng pixel, chơi acoustic, có điện lại); công an qua & không qua (đèn đỏ/xanh, phạt tiền); **cả 15 sự kiện** hiện banner và xử lý được | ✅ 5 |
| 7 | 07-day-save | Báo cáo → Ngày 2 (reset sổ, checklist, giờ); lưu ở màn báo cáo rồi Continue (B1); mua hàng sau đóng cửa (B7); Lưu/Tải ô khác, xuất JSON (download), nhập JSON, từ chối file hỏng; autosave mỗi giờ game | ✅ 5 |
| 8 | 08-upgrades-endings | Nút Mua bị khóa khi không đủ tiền; mua đủ 11 nâng cấp qua UI → 10 node `UPGRADE_*` hiện trong cảnh 3D, loa cũ ẩn, 10 chỗ ngồi; **3 ending** đạt qua luồng thật (đêm cuối → "Xem kết thúc" → cutscene → Continue sau reload → Bỏ qua → credits → menu); phá sản 2 ngày âm → Đóng Cửa | ✅ 5 |
| 9 | 09-mobile | Không tràn ngang; mọi nút nằm trong màn hình (menu, HUD, 5 bảng, menu tạm dừng, báo cáo); chạm điểm 3D (cửa) bằng touchscreen; chơi hết đêm; màn ngang 844×390 | ✅ 3 |
| 10 | 10-perf | FPS / draw call / tam giác 3 mức đồ họa; rò rỉ bộ nhớ qua 10 vòng đêm→menu + 480 lần chuyển bảng | ✅ 2 |
| 11 | 11-week | Bot chơi trọn 7 ngày qua UI kết thúc ngày → ending | ✅ 1 |
| 12 | 12-prod | Bản production: không debug, New Game, checklist, đĩa nhạc, mixer, x4, không lỗi console | ✅ 1 |
| 13 | 13-buttons | Tự bấm từng nút trên 10 màn hình, so sánh "dấu vân tay" state + DOM trước/sau | ✅ 1 |
| 14 | 14-debug-keys | Mọi phím tắt trong Cài đặt (Space, 1/2/4, M B C J U, Esc, H); bảng debug F9 dùng qua click | ✅ 2 |

Mọi test cũng khẳng định **không có lỗi console / pageerror** trong suốt kịch bản.

### Kiểm tra nút (13-buttons)

120 nút: 113 có tác dụng; 6 là lựa chọn đang được chọn sẵn (bấm lại không đổi — hợp lệ: kiểu chơi, tab bước pha
chế, phiếu order đang chọn, tab nhật ký); 1 nút bị khóa đúng lý do ("Nhập theo đề xuất" khi kho đã đủ); **0 nút chết**.
Nút điều hướng/phá hủy (Về menu, Chơi lại từ đầu, New Game…) được kiểm tra riêng ở 01/07/08.

## 5. Lỗi tìm thấy & đã sửa

| ID | Mức | Lỗi | Sửa |
|---|---|---|---|
| B1 | Nghiêm trọng | Lưu ở màn báo cáo rồi Continue → chạy lại cuối đêm, **trừ chi phí lần 2** | Save ghi `phase:'report'`; `continueGame` mở thẳng báo cáo, không mô phỏng lại |
| B2 | Trung bình | Cài đặt quảng cáo "MSAA" nhưng không bật (thông tin giả) | Sửa mô tả đúng thực tế (khử răng cưa trình duyệt / SMAA) |
| B3 | Trung bình | Khách hẹn giờ từ sự kiện (`setTimeout`) vẫn xuất hiện sau khi đóng cửa / ở màn báo cáo, menu | `spawn` từ chối khi `closing` hoặc không ở phase playing |
| B4 | Trung bình | Hẹn giờ sự kiện điện thoại áp kết quả sang ngày/ô lưu khác | Kiểm tra phase + ngày + ô trước khi áp |
| B5 | Thấp | Đèn hắt ấm `GLOW_Warm` vẫn sáng khi **mất điện** | Tắt theo `outage` |
| B6 | Thấp | Pha chế thất bại im lặng khi hết nguyên liệu giữa chừng | Báo toast |
| B7 | Trung bình | Mua hàng ở màn báo cáo bị cộng vào đêm đã đóng sổ → báo cáo sai, ngày mai mất dấu | Ghi `closedAt`, chuyển khoản chi sau giờ đóng sang sổ ngày mai, hiển thị dòng "Mua sau giờ đóng cửa" |
| B8 | Nghiêm trọng | Khách đang chờ đồ khi đóng cửa **không bao giờ rời** → checklist đóng cửa không thể hoàn thành, nút "Mời về" không hiện cho họ | Khách chờ sẽ về khi quán đóng; "Mời về" hiện cho mọi khách sau 00:30; toast Last call |
| B9 | Nghiêm trọng | **Rò rỉ GPU**: mỗi khách rời quán để lại 1 DataTexture xương (skeleton) + material xe máy clone → +18–20 texture mỗi đêm | Dispose skeleton & material khi unmount; xác nhận 10 đêm: 85 → 85 texture |
| B10 | Thấp | Menu tạm dừng: Lưu / Nhập JSON không cập nhật danh sách ô (trông như không lưu được) | Làm mới danh sách sau lưu/nhập |
| B11 | Thấp | Nút ↻ trong bảng Khách là thao tác thủ công vô nghĩa (dữ liệu cũ nếu không bấm) | Bỏ nút, bảng tự cập nhật 2 lần/giây |
| B12 | Thấp (dữ liệu sai) | Mô tả nâng cấp không khớp hiệu ứng: Vinyl ghi "+10 hài lòng" (thật +4/ly); Quạt công nghiệp ghi "khách thoải mái hơn" nhưng không có hiệu ứng | Sửa mô tả Vinyl; thêm hiệu ứng thật cho quạt (+3 hài lòng khi bật) và mô tả đúng |
| D1 | Debug | Nút chọn thứ hiển thị "TSáu/TBảy" | Nhãn T2…CN |
| D2 | Debug | Map `sim.debug.anim` giữ tham chiếu khách đã rời | Xóa khi unmount |

Sau mỗi bản sửa: typecheck, unit test, rebuild QA và chạy lại spec liên quan; cuối cùng chạy lại toàn bộ.

## 6. Chơi tự động một tuần (11-week)

Bot (`autoplayStep`) thao tác như người chơi đơn giản: mở quán đủ checklist, chọn preset theo thứ, chỉ "pha nhanh",
dọn bàn, luôn chọn đáp án đầu của sự kiện/hội thoại, hạ âm lượng sau 23:30, dọn & đóng cửa; kết thúc ngày bằng nút UI.
Lần chạy mới nhất (`docs/qa/week.json`):

| Ngày | Khách | Doanh thu | Chi phí | Tiền cuối ngày | Danh tiếng | Bản sắc | Heat max | Sự kiện |
|---|---|---|---|---|---|---|---|---|
| 1 T2 | 24 | 965k | 500k | 5.415k | 32 | 72 | 1 | 6 |
| 2 T3 | 28 | 1.178k | 1.206k | 5.387k | 33 | 80 | 0 | 5 |
| 3 T4 | 28 | 1.222k | 800k | 5.809k | 33 | 86 | 1 | 5 |
| 4 T5 | 24 | 823k | 796k | 5.786k | 40 | 90 | 2 | 6 |
| 5 T6 | 27 | 1.425k | 1.290k | 5.921k | 40 | 63 | 68 | 9 |
| 6 T7 | 36 | 1.344k | 1.126k | 6.139k | 39 | 73 | 70 | 5 |
| 7 CN | 32 | 1.363k | 710k | 6.792k | 42 | 81 | 4 | 7 |

Ending: **Hòa Tan**. Ghi chú: kết quả có ngẫu nhiên — ba lần chạy trong ngày cho tiền cuối 6,16–6,79 tr, danh
tiếng 33–63. Bot không mua nâng cấp, không pha tay và hội thoại chọn bừa, nên không đạt điều kiện Tần Số 0 (cần quan hệ
khách quen); điều này phù hợp thiết kế. Ba ending đều được xác nhận đạt được ở spec 08.

## 7. Hiệu năng (đo thật, không suy diễn)

Cảnh tải nặng: 21:30, mưa 0.8, 10 khách ngồi, đèn + loa + quạt bật, sau 3 s ổn định, 10 mẫu × 0,5 s
(`docs/qa/perf-presets.json`):

| Mức | FPS TB | FPS min | Draw call | Tam giác |
|---|---|---|---|---|
| High | 60 | 60 | ~621 | ~367k |
| Medium | 60 | 60 | ~530 | ~258k |
| Low | 60 | 60 | ~316 | ~138k |

60 là trần vsync của trình duyệt headless trên M1 → máy này **đạt** 60 FPS ở cả 3 mức, nhưng không đo được dư địa
phía trên 60. Chưa đo trên GPU tích hợp yếu hay điện thoại thật.

Bộ nhớ (`docs/qa/perf-memory.json`, sau GC cưỡng bức qua CDP, 10 vòng: New Game → tua 150 phút có bot → mở/đóng
6 bảng × 8 lần → mất điện → về menu):

| | Heap JS | Geometry | Texture | Program | Object cảnh | DOM |
|---|---|---|---|---|---|---|
| Khởi động | 17,5 MB | 331 | 80 | 80 | 1080 | 75 |
| Sau đêm 1 | 21,8 MB | 362 | 82 | 81 | 1080 | 79 |
| Sau đêm 10 | 23,9 MB | 364 | 82 | 81 | 1080 | 79 |

Trước khi sửa B9: texture tăng 85 → 103 → 123 → 139 → 160 sau 4 đêm. Sau khi sửa: cố định 82 từ đêm 1 đến đêm 10. Heap tăng ~0,2 MB/đêm
trong 3 đêm đầu rồi phẳng (cache shader/clip, lịch sử hội thoại trong save) — không xem là rò rỉ.
Số event listener (CDP) dao động giữa các lần đo, không tăng đơn điệu; test giới hạn mức tăng ≤ 20.

Kích thước bản production: `dist/` 4,8 MB (JS app 287 kB, three 684 kB, r3f 684 kB chưa gzip; model GLB ~1 MB).

## 8. Giới hạn & điều chưa kiểm được

- Mobile chỉ là **giả lập** Chromium; chưa kiểm Safari iOS thật (Web Audio unlock, hiệu năng GPU di động).
- FPS bị giới hạn vsync 60; chưa đo trên máy yếu. Không tuyên bố hiệu năng cho phần cứng chưa thử.
- Kiểm tra "âm thanh" là đo tín hiệu (RMS, EQ, analyser) — không có đánh giá nghe bằng tai người.
- Kiểm tra hình ảnh là đo pixel/scene graph; chưa có so sánh ảnh hồi quy (snapshot) vì cảnh có mưa/hạt ngẫu nhiên.
- Bot tuần chỉ đại diện lối chơi đơn giản; cân bằng kinh tế cho người chơi giỏi chưa được kiểm định.
- Giới hạn thiết kế cũ vẫn giữ (xem PROGRESS.md): skinning cứng, không pathfinding động, credits dùng chung.

## 9. Bổ sung v0.3 (nhân vật chibi) & v0.4 (Online · Lounge) — 2026-12-23

**Kết quả**
- Unit test: 36/36 (thêm 9 test cho logic phòng online).
- E2E: 50 test. Lượt chạy đầy đủ cuối có 46 pass, 4 fail. Bốn test fail đều do cách viết test chứ không phải lỗi game (chi tiết dưới); đã sửa và chạy lại riêng, cả 4 cùng 4 test liên quan đều pass.

**Lỗi game tìm thấy & đã sửa**

| ID | Lỗi | Sửa |
|---|---|---|
| B13 | Thoát **Free Mix** về menu ghi đè ô lưu đang chơi bằng một game trống (mất dữ liệu) | `backToMenu` chỉ lưu khi đang chơi thật (playing / report / ending) |
| B14 | Clip **Ride**: frame giữa bị cộng dồn độ hạ hông, người lái xe tụt 28 cm mỗi chu kỳ | Sửa thành nhún 0,6 cm |
| B15 | Nhân vật chibi thấp hơn bàn DJ / quầy bar, chỉ ló đầu | Thêm bậc đứng ẩn sau quầy (`groundAt`), có dốc để không giật |

**Test mới**
- `15-online`: kiểm tra qua UI thật với 2 trình duyệt riêng:
  - tạo phòng, rồi vào bằng link mời;
  - thấy nhau, đi lại (cả bấm sàn 3D), nhảy 2 kiểu, chat bong bóng;
  - order nhạc, giới hạn 1 yêu cầu, vote, host "Phát ngay": cả hai máy đổi đĩa;
  - mixer của host đồng bộ sang người nghe (BPM 97); âm thanh chạy ở cả hai máy;
  - gọi đồ: Vy lắc/rót, giao ly đúng người, nhân vật cầm ly;
  - host rời phòng, người còn lại thành DJ;
  - ô lưu chơi đơn không bị đụng tới;
  - mã phòng sai báo lỗi rõ ràng.
- Phòng 8 người (1 trình duyệt + 7 bot WebSocket cùng nhảy): **60 FPS** trên M1.
- `16-online.mobile`: giao diện online vừa màn hình iPhone 13 giả lập, thao tác bằng chạm.
- `12-prod`: bản production chạy qua máy chủ thật, không có công cụ debug.

**Bốn lỗi test đã sửa (không phải lỗi game)**
- Đo animation: một số clip có đoạn đứng yên có chủ đích nên test đo trúng lúc không chuyển động. Giờ lấy mẫu 1,5 s.
- Đếm event listener qua CDP: số đo dao động lên xuống (2035 ↔ 3083), không tăng dần. Heap 24 MB và texture 85 vẫn phẳng. Giờ so mức thấp nhất của 3 vòng cuối.
- Robot bấm nút: bấm vào nút "Online" rồi bị kẹt chờ kết nối. Nút này đã có test riêng, nên được loại khỏi lượt quét chung.
- Test online không đóng trình duyệt cũ, nên 3 trang WebGL cùng render và FPS tụt còn 26. Đã đóng context sau mỗi test, FPS trở lại 60.

**Giới hạn đã biết**
- Chưa có máy chủ online public: người dùng phải tự chạy `npm run server` hoặc deploy lên dịch vụ Node có WebSocket. Vercel không chạy được phần này.
- Nhạc đồng bộ bằng thông số, nên nhịp giữa các máy có thể lệch vài trăm ms.
- Chưa có tài khoản, voice chat hay kiểm duyệt nội dung chat; chỉ có làm sạch ký tự và giới hạn tần suất.
- Chưa thử với nhiều máy thật qua Internet: mới thử nhiều trình duyệt trên cùng một máy.

## 10. Giao diện · Hiệu năng · SEO (v0.5, 2026-12-23)

**Lighthouse 12.2.1, chế độ mobile, trang menu**

| | Trước | Sau (giả lập Lantern) | Sau (throttling thật devtools) |
|---|---|---|---|
| Performance | 38 | 55–79 (dao động giữa các lần chạy) | 99–100 |
| Accessibility | 85 | 100 | — |
| Best practices | 96 | 100 | — |
| SEO | 91 | 100 | — |
| FCP | 4,7 s | 1,2–3,5 s | 0,7 s |
| LCP | 17,9 s | 1,2–4,6 s | 0,7 s |
| TBT | 1.420 ms | 920 ms | 60–140 ms |
| Dung lượng tải | 3.210 KiB | 2.097 KiB (có brotli) | |

- **Cách đo:**
  - Lần "Trước" đo trên `vite preview`, không nén.
  - Lần "Sau" đo trên máy chủ Node có brotli, tương tự Vercel.
- **Vì sao điểm giả lập dao động:** chế độ giả lập tính cả lượt tải JS 500 KB vào FCP, tùy vào thời điểm trang vẽ lần đầu so với lúc bắt đầu tải JS. FCP đo thật luôn khoảng 0,3 s.
- **Thời gian đo thật** (`scripts/loadtime.mjs`; 4G chậm 1,6 Mbps, RTT 150 ms, CPU chậm 4×):
  - FCP 0,26–0,29 s;
  - tới lúc chơi được khoảng 12,3–12,5 s.
  - Thời gian này bị giới hạn bởi băng thông (khoảng 2 MB). Thử preload GLB không nhanh hơn (12,27 s so với 12,24 s), nên đã bỏ preload.
- **CPU profile:** biên dịch shader là phần nặng nhất lúc tải. Đã chuyển sang biên dịch song song, TBT giả lập giảm từ 1.970 xuống khoảng 700–900 ms.
- **Chưa kiểm chứng:** Vercel có nén `.glb` hay không. Nếu không nén, `characters.glb` sẽ là 432 KB thay vì 100 KB.

**Test**
- Unit test: 36/36.
- E2E đầy đủ: 50/52 pass. Hai test fail:
  - `01-menu`: lỗi của test. Chữ "19:30" khớp thêm đoạn giới thiệu SEO ẩn; đã sửa bằng `exact` và chạy lại pass.
  - `10-perf`: một mẫu FPS bằng 0 ở mức đồ họa thấp (trung bình 52). Chạy lại riêng 4 lần đều 60/60 FPS. Đây là hitch thoáng qua khi đổi mức đồ họa, không tái hiện được.
