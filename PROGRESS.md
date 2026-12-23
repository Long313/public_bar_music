# PROGRESS

Trạng thái: **v0.2.1 — đã qua QA tự động** (xem [QA_REPORT.md](QA_REPORT.md)) · **chơi được trọn vẹn** (mở quán → đóng cửa → báo cáo → ngày tiếp theo → lưu → kết thúc mùa).

## Milestones

| # | Milestone | Trạng thái | Ghi chú |
|---|---|---|---|
| 1 | Khởi tạo project & kết nối Blender | ✅ | Blender MCP **không có** trong môi trường → dùng bpy chạy `Blender -b -P` (background), có render preview để kiểm tra bằng ảnh |
| 2 | Môi trường 3D | ✅ | 17 collection PBM_*, mặt tiền + nội thất + vỉa hè + phố + 6 nhà dân, kích thước đúng spec (8×4.5×5 m, vỉa hè 4 m, đường 5 m) |
| 3 | Nhân vật, rig, animation | ✅ | 1 rig 20 xương, 12 nhân vật có ngoại hình riêng + walk-in ngẫu nhiên, 25 clip, 4 biểu cảm |
| 4 | Export GLB + tích hợp R3F | ✅ | Draco, decoder tự host, gộp mesh runtime |
| 5 | Camera, lighting, hiệu ứng môi trường | ✅ | ortho 10°, focus/zoom/pan, 6 preset giờ, mưa GPU, vũng nước, phản chiếu neon, quạt quay & xoay, loa nhún theo bass, đĩa quay, disco + đốm sáng, lá rơi, hơi nước, xe máy + bắn nước, neon nhấp nháy, đồng hồ chạy theo giờ game |
| 6 | Game loop & thời gian | ✅ | 330 phút game ≈ 10 phút thực, pause/x1/x2/x4, 3 hồi + Frequency Zero |
| 7 | Audio mixer thật | ✅ | 8 kênh đủ tham số, master EQ/BPM/reverb/delay/dist, visualizer, VU, 8 preset, procedural 100% |
| 8 | Pha chế & khách hàng | ✅ | mini-game 8 bước + pha nhanh, kho nguyên liệu, máy trạng thái khách, chỗ ngồi, bàn bẩn, mang đi bằng xe máy |
| 9 | Hội thoại, cốt truyện, sự kiện | ✅ | 56 hội thoại JSON, 11 bí mật, 3 tuyến chính + 5 tuyến phụ, 15 sự kiện |
| 10 | Kinh tế, nâng cấp, save, endings | ✅ | 11 nâng cấp hiện 3D, chi phí đêm, 3 ô lưu + autosave + export/import, 3 ending + credits |
| 11 | UI/UX | ✅ | retro DJ/analog, HUD ~20–25% màn hình, ẩn UI, mobile responsive |
| 12 | Playtest, tối ưu, deploy | ✅ | playtest/weektest tự động, báo cáo hiệu năng, `vercel.json` |

## Nhật ký (2026-12-22)

- Dựng toàn bộ asset bằng bpy; kiểm tra bằng render EEVEE headless.
- Viết engine âm thanh, hệ thống gameplay, UI; typecheck/test/build xanh.
- Playtest bằng Chrome headless → sửa 11 lỗi (xem docs/TEST_REPORT.md §3).

## QA pass v0.2.1 (2026-12-22)

- Debug mode chỉ cho dev/QA (`src/debug/`, F9): tua giờ, chọn thứ, gọi khách, kích hoạt sự kiện, test animation,
  chỉnh tiền, khóa preset ánh sáng, xem/dựng điều kiện ending. Bị loại hoàn toàn khỏi `npm run build`.
- 45 test E2E Playwright (`tests/e2e/`, `npm run qa`) trên WebGL thật: menu, mở/đóng quán, đèn, quạt, mixer, bass,
  loa, 25 animation, vòng đời khách, pha chế, hội thoại, 15 sự kiện, chuyển ngày, lưu/tải/xuất nhập, 11 nâng cấp,
  3 ending, mobile, hiệu năng, rò rỉ bộ nhớ, chơi 7 ngày, bấm thử mọi nút, bản production.
- Sửa 12 lỗi (B1–B12): trừ tiền 2 lần khi Continue từ báo cáo, khách không rời khi đóng cửa, rò rỉ texture xương mỗi
  khách, mua hàng sau đóng cửa sai sổ, spawn rò sau đêm, đèn hắt sáng khi mất điện, mô tả MSAA/nâng cấp sai thực tế…

## Nhân vật chibi v0.3 (2026-12-22)

- Tỉ lệ chibi (~2,5 đầu, cao ~1,3 m), mặt mới: mắt anime to có highlight, mi, má hồng, miệng/lông mày dạng nét mềm
  bám theo mặt; tóc mái nhiều lọn; tạp dề liền; giữ nguyên rig, tên node, 25 animation (đã chỉnh độ hạ hông khi ngồi,
  sải bước, nhún). Sửa lỗi clip Ride làm người lái xe tụt 28 cm mỗi chu kỳ.
- Sau bàn DJ và quầy bar có bậc đứng ẩn cho nhân viên (`groundAt`) để thân và tay lộ trên mặt bàn.
- Ảnh: `docs/screenshots/chibi_*.png`; chụp lại bằng `node scripts/charshots.mjs <thư mục>` (cần bản QA ở :4174).

## Online · Lounge v0.4 (2026-12-23)

- Chế độ nhiều người chơi: phòng 4 chữ + link mời, tối đa 16 người, avatar chibi 8 kiểu, đi lại (chạm sàn / WASD, tự
  đi qua cửa kính), 4 điệu nhảy/cử chỉ, chat bong bóng, nhật ký phòng.
- Nhân viên pha chế NPC **Vy** ở quầy: hàng đợi order, pha từng ly 7 s (ShakeDrink/PourDrink), vẫy tay khi xong, người
  gọi cầm ly (clip mới StandDrink).
- **Order nhạc theo yêu cầu**: hàng chờ + vote, auto-DJ khi hết bài; host = DJ (phát ngay / bỏ qua / đặt đĩa / mixer
  đồng bộ cho cả phòng); host rời phòng → người vào sớm nhất làm DJ.
- 3 clip mới: DanceB, Cheer, StandDrink (28 clip).
- Máy chủ Node `server/` (ws), chống flood (30 tin/s), giới hạn kích thước tin, làm sạch chữ, phòng trong RAM.
- Test: 9 unit test cho phòng; E2E 2 người chơi thật qua UI, phòng 8 người (60 FPS), mã phòng sai, mobile, bản production.
- Sửa lỗi cũ: thoát Free Mix về menu ghi đè ô lưu đang chơi bằng game trống.
- Giới hạn: chưa có tài khoản / lưu tiến trình online, chưa có máy chủ public sẵn (phải tự chạy), không voice chat;
  nhạc đồng bộ theo thông số nên nhịp giữa các máy có thể lệch vài trăm ms.

## Giao diện · Hiệu năng · SEO v0.5 (2026-12-23)

- **Màn chờ tĩnh trong `index.html`**: hiện ngay khi HTML tải xong, trước khi có JS. React chỉ cập nhật tiến độ trên màn này rồi gỡ nó đi; báo rõ khi trình duyệt không có WebGL2. Logo trên màn chờ trùng vị trí và kích thước logo menu, nên khi chuyển cảnh không bị giật.
- **CSS không chặn render**: stylesheet chính tải với `media=print` → `all`, vì màn chờ đã có CSS inline.
- **Font tự host** qua `@fontsource` (OFL), bỏ Google Fonts. Không còn CSS chặn render từ bên ngoài và không gửi request tới Google.
- **Biên dịch shader song song**: `src/scenes/WarmUp.tsx` thay `<Preload all>` của drei, vốn biên dịch đồng bộ và vẽ cube camera 6 lần. Dùng `compileAsync` (KHR_parallel_shader_compile) trong lúc tạm dừng vòng render.
- **Texture nén lại**: `scripts/optimize_glb_textures.py`.
  - Normal map mặt đường 369 → 100 KB.
  - Texture trong `environment.glb` 593 → 291 KB; file 1874 → 1571 KB.
- **Máy chủ Node** nén brotli/gzip (`characters.glb` 432 → 100 KB khi truyền) và thêm cache header.
- **SEO**:
  - title và description; Open Graph và Twitter card với ảnh 1200×630 (`public/og-image.jpg`, chụp từ chính game);
  - JSON-LD `VideoGame`; manifest + icon PNG; `robots.txt`;
  - `sitemap.xml` + canonical, tự lấy URL từ `SITE_URL` hoặc `VERCEL_PROJECT_PRODUCTION_URL`;
  - đoạn giới thiệu game dạng văn bản cho công cụ tìm kiếm (`#about`).
- **Accessibility**:
  - bỏ `user-scalable=no`, dùng `touch-action: manipulation`;
  - vòng focus khi dùng bàn phím; tôn trọng `prefers-reduced-motion`;
  - cỡ chữ nhỏ nhất 10px.
- **Giao diện**:
  - Menu desktop gọn và thấp hơn, không che mặt tiền quán. Nút "Tiếp tục" hiện ô lưu, ngày và số tiền.
  - Danh sách chuẩn bị có tiến độ x/6 và thu gọn được.
  - Nút HUD trên điện thoại không còn xuống dòng.

## Order nhạc YouTube v0.6 (2026-12-23)
- Online Lounge: người chơi dán link YouTube để order; hàng chờ/vote chung với thùng đĩa; DJ có *Phát ngay* và *Bỏ qua*.
- Phát qua YouTube IFrame Player API (youtube-nocookie), mỗi client tự tải video từ YouTube, đồng bộ theo `startedAt` của phòng; máy DJ báo `host_yt` (độ dài, hết bài, lỗi nhúng). Phòng tự chuyển bài sau độ dài + 8 s kể cả khi máy DJ không báo; trần 600 s.
- `AudioEngine.setExternalMusic` tắt các kênh nhạc (giữ traffic/rain) khi video đang phát.
- Kiểm thử: unit (parse link, hàng chờ, độ dài, lỗi nhúng, trần thời gian), e2e `18-youtube.spec.ts` với YouTube giả lập; kiểm tra YouTube thật bằng `scripts/yt-live-check.mjs` (2 người, desktop + 390 px): phát được, lệch 0,04–0,14 s, độ dài 20 s nhận đúng, hết video quay về đĩa; video livestream chặn nhúng (lỗi 150) được bỏ qua đúng.
- Giới hạn: cần internet + YouTube không bị chặn; video chặn nhúng/giới hạn tuổi không phát được; quảng cáo YouTube có thể làm lệch vài giây (tự tua lại); Mixer của DJ không tác động lên âm thanh YouTube; một số trình duyệt chặn tự phát có tiếng → hiện nhắc "bấm ▶ trên video".

## Lounge sống động + đồ mưa v0.7 (2026-12-23)
- **Nhân viên riêng**: Vy chỉ pha chế; **Tú** (áo sơ mi trắng, tạp dề đen) là phục vụ — phòng mô phỏng Tú cầm khay (`CarryTray`/`HoldTray`) đi qua cửa tới đúng chỗ khách đang đứng/ngồi (đuổi theo nếu khách đi chỗ khác), trao nước rồi về quầy; khách rời phòng giữa chừng thì Tú quay về. Trạng thái đơn: queued → making → ready → delivering → served.
- **Hội bạn của DJ**: 4 NPC đứng trong quán cạnh bàn DJ, đổi điệu nhảy mỗi ~6 s theo đồng hồ phòng (mọi máy giống nhau).
- **Mỗi người chơi là một khách mới**: nhân vật sinh từ seed (`g:<seed>`, tóc/màu/áo/phụ kiện), nút 🎲 đổi nhân vật + chân dung 2D ở màn tham gia; phòng đảm bảo không trùng; không bao giờ có tạp dề/đồng phục; người mới xuất hiện ngoài vỉa hè và (với người đã trong phòng) đi từ lòng đường vào.
- **Tự do hành động**: thêm 🪑 Ngồi (phòng cấp ghế nhựa trống gần nhất, không ai ngồi chung), ngồi uống khi có nước; đi lại, nhảy, cổ vũ, vẫy như cũ.
- **Mưa**: mô hình mới trong `build_characters.py` — `Prop_Umbrella` (+khung), `Acc_Raincoat` (áo mưa cánh dơi), `Acc_RainHood`, `Prop_Tray`; clip `WalkUmbrella`, `StandUmbrella`, `CarryTray`, `HoldTray`. Người đi đường (component `Pedestrians`, 2–4 người) che dù hoặc mặc áo mưa có mũ khi mưa ≥ 0.22, đi nhanh hơn; người đi xe máy (traffic + khách mua mang đi) mặc áo mưa; khách đi bộ ngoài mái hiên che dù, vào dưới mái thì cụp dù. Màu dù/áo mưa riêng từng người (vật liệu `CH_Rain`).
- Kiểm thử: unit 41/41 (Tú giao nước kể cả khi khách di chuyển/rời phòng, nhân vật không trùng, ghế); e2e `15-online` (Tú bưng khay tới ghế, bạn DJ nhảy, nhân vật riêng), `19-rain` (người đi đường/xe máy/khách khi mưa và khi khô).

## v0.8 (2026-12-23) — thêm điệu nhảy, TV chiếu YouTube
- 6 điệu nhảy mới làm trong Blender (DanceSway, DanceTwist, DancePoint, DanceRobot, DanceClap, DanceRun; 24 frame, theo BPM).
  Ảnh: `docs/screenshots/blender_dances.png`.
- Sửa lỗi cũ: tay rig chibi buông thẳng nên xoay trục Z chỉ vặn tay — Dance, DanceB, Cheer, Wave, Leave trước đây không giơ tay
  lên được. `make_action(..., side_arms=True)` đổi sang trục dang tay thật.
- `src/data/dances.ts`: freestyle theo đồng hồ phòng, mỗi nhân vật một trình tự xáo riêng, đổi điệu mỗi 4 s. Online: Nhảy /
  Quẩy = tự do; bảng 🎶 Điệu chọn 1 điệu (action mới sway/twist/point/robot/clap/run). 4 bạn DJ nhảy tự do (+ cổ vũ, vẫy).
- TV treo trần trong quán (`TV_*` trong build_environment.py), `src/scenes/WallTV.tsx` vẽ màn hình đài (CanvasTexture) hoặc ảnh
  thu nhỏ YouTube; `YouTubeStage` (LoungeYouTube.tsx) là 1 iframe duy nhất, đặt khít lên TV mỗi frame khi TV ≥ 200 px, ngược lại
  về khung dock — không tải lại video. Camera focus mới `tv` (`tvFocusHeight`). Kiểm tra YouTube thật: desktop TV 451×250, lệch
  0,16 s; điện thoại 390×844 TV 367×203, lệch 0,00 s.

## Tính năng còn thiếu / giới hạn đã biết

- **Blender MCP**: không khả dụng nên không thao tác viewport tương tác; mọi thứ qua script + render preview.
- **Skinning cứng** (mỗi mảnh thân theo 1 xương) — hợp phong cách low-poly nhưng khớp gối/khuỷu không biến dạng mềm.
- **Animation keyframe tay** trong script — đủ 22 clip yêu cầu (+Ride, PlayGuitar, SitAngry) nhưng chuyển động còn đơn giản.
- **Tránh va chạm** dựa trên waypoint & chỗ ngồi cố định; không có pathfinding động, khách đứng chờ có thể chồng nhau.
- **Lighting real-time**, chưa bake lightmap. Phản chiếu mặt đường ướt là vệt sáng stylised theo từng nguồn đèn (không phải gương phẳng thật — camera ortho nghiêng 10° nên gương thật gần như không thấy gì).
- Cutscene ending dùng chính cảnh 3D + chữ dẫn + nhạc; chưa có camera path riêng từng cảnh.
- Credits dùng chung cho 3 ending (có tiêu đề ending riêng).
- Hội thoại tuyến Linh/Nam/Bác Tư kéo tới ngày 15–18; mùa 28 ngày ngày 19–28 chủ yếu là hội thoại vãng lai + bí mật.
- Chưa có lồng tiếng / localization ngoài tiếng Việt.
- GSAP / Howler không cần dùng (camera dùng damping riêng, âm thanh dùng Web Audio thuần).
- Hiệu năng & bố cục mobile mới đo bằng emulation (Chromium giả lập iPhone 13), chưa thử Safari iOS thật.

## Art pass v0.2 (2026-12-22)

Bản Blender cũ lưu ở `blender/versions/v0.1.0_pre_artpass/`. 4 vòng đánh giá: r1, r2 (render EEVEE), g1–g3 (screenshot trong game) — `docs/artpass/`.
- Texture thủ tục (numpy) cho gỗ/kim loại/kính/nhựa/xi măng/gạch + vết sử dụng; facade có trụ ốp gạch, ống thoát nước, tầng lầu (ban công gạch thông gió, cửa chớp, quần áo phơi, hoa giấy, thùng xốp trồng hành), biển “SỐ 0”, hộp đèn CÀ PHÊ.
- Chiều sâu: cửa sau + rèm hạt, phòng sau (cầu thang, lịch xé, gương), nhà hàng xóm mở cửa (tiệm sửa xe, tạp hóa).
- Nhân vật: đầu tròn, tóc dạng vỏ, thân thuôn, khớp tròn. Bóng mềm dưới từng nhân vật (instanced).
- Phản chiếu đường ướt theo đèn neon/đèn ấm/đèn đường; đường tối + bóng hơn khi mưa.
- Chuyển động nhỏ: quạt, rèm, quần áo, đuôi mèo, lồng chim, bướm đêm quanh đèn, giọt nước mái hiên.
- Âm thanh → môi trường: thanh LED phổ 16 dải ở quầy DJ, neon nhịp theo bass, chai trên kệ rung theo beat; cửa sổ hàng xóm bật đèn theo Heat.
- Tối ưu: `flatten_materials` (vật liệu màu phẳng → vertex colour) + gộp mesh xuyên collection: 2693 object → 266 mesh.

## Hướng phát triển

Nhân viên phụ (thuê barista), thêm tuyến truyện ngày 19–28, ngoại hình walk-in phong phú hơn, camera path cho
cutscene, chế độ “live set” ghi lại mix, IndexedDB cho bản ghi mix, PWA offline.
