# PUBLIC BAR MUSIC — Game Design Document

> Sidewalk Sessions • Freq. 0 — một game quản lý ấm áp, hơi cô đơn, về âm nhạc và khu phố.

## 1. Fantasy & cảm xúc

Bạn là **Long**, 32 tuổi, cựu kỹ thuật viên đài phát thanh, mở *PUBLIC MUSIC FM* ở mặt tiền căn nhà ba mẹ để lại
trên một con phố nhỏ ở Sài Gòn. Ghế nhựa thấp, quạt cây, hai thùng loa đỏ, dây điện chằng chịt, đèn neon xanh lá
phản chiếu trên mặt đường ướt. Câu hỏi trung tâm: **giữ được tần số riêng của quán, hay hòa tan để sống sót?**

## 2. Vòng lặp chính

```
19:30 Chuẩn bị ─► 20:00 Mở cửa ─► 21:30 Cao điểm ─► 23:30 Late night ─► 00:30 Frequency Zero ─► 01:00 Đóng cửa ─► Báo cáo ─► Ngày mới
```

- Một đêm = 330 phút game ≈ **10 phút thực** ở x1 (`REAL_SECONDS_PER_NIGHT = 600`). Pause / x1 / x2 / x4.
- Thời gian dừng khi đang hội thoại (tập trung vào câu chuyện).
- **Hồi 1 (19:30–21:30):** checklist mở quán — mở cửa kính, bật neon, quạt, loa, chọn đĩa, pha sẵn phin. Mỗi việc
  có tác dụng thật: neon tắt ⇒ khách ghé ×0.45; loa tắt ⇒ ×0.6 và Vibe thấp; quạt tắt ⇒ −6 hài lòng; cà phê pha sẵn
  ⇒ đồ uống cà phê nhanh gấp đôi.
- **Hồi 2 (21:30–23:30):** order dồn dập, sự kiện, cân bằng Vibe vs Heat. Sau 23:00 tiếng ồn ×1.6 Heat.
- **Hồi 3 (23:30–01:00):** khách quen kể chuyện; 00:30 là *Frequency Zero* — nhiều hội thoại đặc biệt chỉ mở sau giờ này.
  Đóng cửa: tiễn khách, dọn bàn, tắt loa/neon/quạt, kéo cửa ⇒ “Kết thúc ngày”. Quá 01:25 sẽ tự đóng (bị phạt).

## 3. Lịch tuần (`src/data/world.ts`)

| Thứ | Chủ đề | Khách/giờ | Doanh thu | Nhạy ồn | Thiên hướng | Sự kiện nổi bật |
|---|---|---|---|---|---|---|
| Hai | Monday Recovery | 5 | ×0.9 | ×1.2 | ambient | mưa, mất điện |
| Ba | Vinyl Night | 6.5 | ×1.0 | ×1.0 | vinyl, acoustic | khách cũ, guitar |
| Tư | Coffee & Stories | 6 | ×1.0 | ×1.1 | lofi, acoustic | quên điện thoại |
| Năm | Experimental Session | 6 | ×1.0 | ×1.0 | experimental | loa lỗi, mất điện |
| Sáu | Guest DJ Night | 9.5 | ×1.2 | ×1.15 | bass, commercial | DJ trễ, đông khách, tuần tra |
| Bảy | Sidewalk Party | 12 | ×1.35 | ×1.3 | commercial, bass | tuần tra, phàn nàn, người nổi tiếng |
| CN | Slow Sunday | 6 | ×1.05 | ×1.25 | acoustic, ambient | mưa, kẹt mưa |

Tốc độ khách = `spawnRate × đường cong giờ × (0.55 + danh tiếng/110) × neon × (0.7 + Vibe/160) × thời tiết × …`.
Khách quen có lịch riêng (`schedule`, `chance`, `arrival`), thân thiết thấp thì ít ghé.

## 4. Âm thanh — mixer thật (`src/audio`)

**8 kênh**: Kick & Drums · Bass · Lo-fi Guitar · Ambient Synth · FM Radio Noise · Street Traffic · Rain · Vinyl Crackle.
Mỗi kênh: volume (fader), mute, solo, pan, HPF (20 Hz–2 kHz), LPF (200 Hz–20 kHz), reverb send, meter.
**Master**: volume, Bass/Mid/Treble (lowshelf/peaking/highshelf ±12 dB), BPM 60–140, reverb (convolver, IR tự sinh),
delay (đồng bộ ¾ phách, feedback lọc), distortion (waveshaper dry/wet), compressor an toàn, analyser.

Mọi âm thanh **được tổng hợp procedural** — không có file nhạc:
kick (sine sweep), snare/clap/hat/brush (noise lọc), bass (sine/triangle/saw + lọc), guitar Karplus-Strong dựng sẵn
40 nốt, pad saw detune có lọc quét, radio noise dò sóng + tiếng huýt, tiếng xe nền + **xe máy chạy ngang có doppler
& pan** (đồng bộ với xe 3D), còi, tiếng quạt, mưa (hiss + giọt), vinyl crackle (bụi + pop + nhịp quay 33⅓).
Sequencer look-ahead (25 ms / 120 ms) theo nốt 1/16 ⇒ **mọi layer có nhịp khóa theo BPM master**; đổi style ở đầu ô nhịp.

**8 preset** (= 8 đĩa trong thùng): Vietnamese Coffee, Rainy Sidewalk, Midnight Lo-fi, Underground Bass, Friday Night,
Broken Radio, Silent Frequency, Frequency Zero. Có thể đổi pattern từng phần: trống (lo-fi/4-4/gãy/chổi), bass
(ấm/sub/walk), guitar (rải/quạt/thưa), synth (pad/drone), vòng hợp âm (5 loại).

**AnalyserNode** điều khiển: màng loa woofer/tweeter, LED mixer, laptop, disco ball + đốm sáng, độ sáng đèn trong quán,
tốc độ HeadBob/Dance/DJMix (timeScale = BPM/120), visualizer & VU.

`mixMath.analyzeMix()` (pure, có test) suy ra từ thông số mixer: **loudness, bass pressure, energy, profile thể loại**
(lofi / ambient / bass / vinyl / experimental / acoustic / commercial), **commercial** và **identity**.

## 5. Chỉ số

| Chỉ số | Cách tính |
|---|---|
| **Vibe 0–100** | mục tiêu = 8 + 42·(độ hợp nhạc của khách đang ngồi) + 18·energy + đông khách + neon/disco/cửa mở + nâng cấp ± sự kiện; Vibe tiến dần tới mục tiêu. 0–20 khách bỏ về; 21–40 yên tĩnh; 41–75 lý tưởng (+10 hài lòng); 76–90 sôi động; 91–100 hỗn loạn (−14). |
| **Neighborhood Heat 0–100** | `heatDelta()` = (loudness^1.5·1.05 + bass^1.3·0.95 + đông·0.018) × (sau 23h ×1.6, sau 00:30 ×1.25) × cửa (0.55–1) × cách âm × độ nhạy ngày − nguội (0.85 + im lặng). >58: Bác Tư ra phàn nàn; >80: xe tuần tra; 100: buộc đóng cửa. |
| **Hài lòng** | mỗi khách: 28 + 46·musicFit + Vibe + quạt + Heat×độ nhạy ồn + mưa + thân thiết; chờ nước giảm kiên nhẫn (38 phút game). |
| **Danh tiếng** | cuối ngày: (hài lòng TB − 55)/7 − phàn nàn·1.5 − khách giận·0.6 + phục vụ/12 − đóng sớm. |
| **Khách quen** | số nhân vật regular có thân thiết ≥ 25 (≥ 15 ở chế độ 7 ngày). |
| **Tiền / Sức / Kho** | xem mục 7. Sức giảm khi tự sửa, chạy mua đá, dọn bàn; <25 pha chậm & kém hơn. |
| **Bản sắc (identity)** | % phút mở nhạc có identity > 0.45 so với commercial > 0.5, trung bình trượt 70/30 — quyết định ending. |

## 6. Khách hàng & nhân viên

- 10 nhân vật chính + walk-in ngẫu nhiên (8 ngoại hình) + 2 nhân vật sự kiện (ca sĩ Mây, chú Phong). Xem
  `src/data/characters.ts` (nghề, tính cách, đồ uống, thể loại, độ to ưa thích, khẩu vị đường, lịch, tiểu sử).
- Máy trạng thái khách: đi trên mép đường → lên vỉa hè → tới ghế (8 ghế nhựa + 2 inox khi nâng cấp) → SitDown →
  gọi món → chờ (vòng kiên nhẫn trên đầu) → uống (clip DrinkCoffee + ly trên tay) → có thể gọi thêm → StandUp → Leave.
  Hết chỗ ⇒ đứng chờ dưới lòng đường; bàn bẩn (ly để lại) chặn chỗ ngồi tới khi dọn.
- 18% khách vãng lai đi **xe máy mua mang đi**: dừng trước quán, ngồi trên xe (clip Ride).
- **Long** di chuyển giữa DJ booth (đứng trên bục) ↔ quầy bar ↔ ra bàn dọn dẹp, chơi clip tương ứng.
  Thứ Sáu **Kai** tới (có thể trễ), đứng deck; Long chuyển hẳn ra quầy.

## 7. Pha chế & kinh tế

Menu: Đen đá 25k · Sữa đá 30k · Bạc xỉu 35k · Cold Brew 45k · Trà đào 40k · Trà chanh 25k · Soda chanh 40k ·
Mocktail Frequency Zero 65k.

**Mini-game 8 bước**: chọn ly → nguyên liệu → đá (0–3) → đường (%) → **giữ để rót** (dừng trong vùng 75–92%) →
khuấy/lắc (bấm nhiều lần) → trang trí → phục vụ. `evaluateCraft()` chấm: ly 10, nguyên liệu 30 (Jaccard), đá 10,
đường 15 (theo công thức + khẩu vị khách), rót 15, trộn 10, trang trí 10. Hoặc **Pha nhanh** (Long tự pha, chất lượng
72%, 85% khi có máy espresso; tốn thời gian thật theo `baseTime`).
Khách đánh giá: đúng món, chất lượng, thời gian chờ, nhạc hiện tại (qua satisfaction), thân thiết.

**Doanh thu** = giá + tip (theo hài lòng, chất lượng, hệ số ngày). **Chi phí**: thuê 350k/ngày, điện 45k + loa/neon/
quạt/máy, đá giao 30k/tối, bảo trì theo giá trị thiết bị, DJ Kai 500k (thứ Sáu), trang trí, nguyên liệu (nhập theo
gói; có “tự động nhập hàng mỗi tối”), chi phí sự kiện. Tiền đầu: **5.000.000đ**.

**11 nâng cấp** (hiện trong 3D + tác dụng thật): Loa mới, Mixer mới, Đầu đĩa vinyl, Quạt mới, Bàn ghế thêm, Máy pha
cà phê, Đèn neon mới, Cây cảnh, Trang trí, Vật liệu cách âm, Mái che mưa (chi tiết ở `UPGRADES`).

Cân bằng đo được (bot đơn giản, không nâng cấp, chỉ “pha nhanh”): +1.78 triệu sau 7 ngày, Danh tiếng 30 → 57.

## 8. Hội thoại & cốt truyện

JSON nhánh trong `src/data/dialogue/*.json`, biên dịch thành đồ thị node ở `DialogueSystem.compileDialogue`.
Mỗi đoạn mở đầu có **4 lựa chọn**: *Hỏi thêm · Im lặng & đổi nhạc · Mời một ly · Chuyển chủ đề* — tác động thân thiết,
flag, ký ức (hiện trong Nhật ký), Vibe/Heat/tiền/danh tiếng, đổi preset thật, mời nước (trừ tiền).
Điều kiện: ngày, thứ, thân thiết, flag, đã xem, giờ, mưa, thể loại nhạc đang mở, nâng cấp.

- **56 đoạn hội thoại** · **11 bí mật** · nội dung phủ 7 ngày đầu (≥ 30 đoạn) và kéo dài tới ngày 18.
- **3 tuyến truyện xuyên suốt**
  1. **Linh — “Tần số của ba”** (7 bước): bài nhạc rè đầu hẻm → ăng-ten trên cột điện → đài lậu *Tần Số 0* →
     cuốn băng 1997 → nghe buổi phát cuối lúc 00:30 → cuốn sách → đêm đọc thư.
  2. **Nam — “Nghe bằng ngực”** (5 bước): bass sâu không to → loa ngược pha → mất thính lực → ban nhạc cũ → đứng âm
     thanh cho quán.
  3. **Bác Tư — “Hàng xóm”** (5 bước + sự kiện phàn nàn): ông hàng xóm khó tính → bà nhà và cải lương → chiếc đĩa
     của bà → người ráp máy phát cho đài Tần Số 0 (nối với tuyến Linh) → radio ra vỉa hè.
- Tuyến phụ: Minh & An (beat từ tiếng quán, mặt tiền biết thở), Huy (45 phút), Thảo (Vỉa hè còn lại), Kai
  (thương mại vs underground, nhà tài trợ — ảnh hưởng ending), chú Phong, ca sĩ Mây, 8 cảnh khách vãng lai.

## 9. Sự kiện ngẫu nhiên (`src/events/EventSystem.ts`)

15 sự kiện có xác suất/giờ, cửa sổ thời gian, điều kiện, cooldown theo ngày, trọng số theo thứ:
Mưa rào, **Mất điện** (tắt đèn trong quán, chỉ còn đèn đường, loa dự phòng lọc thấp + hạ âm, lựa chọn chơi acoustic),
Hàng xóm phàn nàn (Bác Tư bước ra từ nhà bên), **Xe tuần tra** (đèn xanh đỏ từ xa, đếm ngược 5 giây, kiểm tra loudness &
bass thực tế; thất bại có thể buộc đóng cửa), Khách gọi thêm bạn, DJ trễ, Loa lỗi (loa chập chờn thật), Hết đá,
Quạt hỏng, Quên điện thoại, Khách chơi guitar (clip PlayGuitar), Khách cũ quay lại, Quá đông, Mưa lớn kẹt khách,
Người nổi tiếng ghé quán.

## 10. Kết thúc (mùa 28 ngày / thử 7 ngày)

`decideEnding()`:
1. Âm tiền 2 ngày liên tiếp hoặc < 1.5 triệu ⇒ **ĐÓNG CỬA** (cảnh: nghe hết mặt đĩa, tắt neon, kéo cửa).
2. Bản sắc ≥ 50, ≥ 2 khách quen thân, danh tiếng ≥ 40 ⇒ **TẦN SỐ 0** (cả khu phố ngồi lại, preset Frequency Zero).
3. Có tiền (≥ 5 triệu) nhưng không giữ được cộng đồng/bản sắc ⇒ **HÒA TAN** (quán đông người lạ, Friday Night).
4. Còn lại ⇒ ĐÓNG CỬA.

Mỗi kết thúc: dựng cảnh 3D riêng, nhạc riêng (preset), lời dẫn 5–6 câu, credits cuộn.

## 11. Camera & ánh sáng

Orthographic, nhìn trực diện từ bên kia đường, cúi **10°** (giữ DJ không bị mái hiên che), bố cục diorama; zoom
(lăn/pinch), pan giới hạn, focus mượt vào DJ / bar / khách / phố; khi mở mixer/bar, khung hình đẩy chủ thể lên trên bảng.
6 preset ánh sáng theo giờ (19:30, 20:00, 21:30, 23:30, 00:30, 01:00) nội suy liên tục: trời gradient, hemisphere,
trăng (bóng đổ mềm), 3 đèn vàng trong quán, neon xanh, đèn đường cam (spot + cone), fill xanh tím, đèn dây, disco,
tuần tra. Env-map neon procedural cho kính/inox/mặt đường ướt; phản chiếu neon trên đường mạnh lên khi mưa.
Hậu kỳ: N8AO (High), Bloom mipmap, ACES, Vignette, film grain, SMAA.
