# ASSET MANIFEST

Mọi asset được **tự tạo bằng code** trong dự án này — không có model, texture, âm thanh hay nhạc của bên thứ ba.
Bạn có toàn quyền sử dụng. Ngoại lệ duy nhất: font (Google Fonts, giấy phép SIL OFL) và thư viện mã nguồn mở (MIT).

## 3D (Blender 5.3.1 · bpy · background mode)

| File | Nguồn | Kích thước | Nội dung |
|---|---|---|---|
| `public/models/environment.glb` | `blender/scripts/build_environment.py` | 1.87 MB (Draco + WebP) | toàn bộ phố + quán sau art pass: ~91k tam giác, 2693 object → 266 mesh / 83 vật liệu (`flatten_materials` + `join_static(cross=True)`) |
| `public/models/characters.glb` | `blender/scripts/build_characters.py` | 382 KB (Draco) | rig `PBM_Rig` (20 xương), 77 mesh biến thể, 25 animation clip |
| `public/models/vehicles.glb` | `blender/scripts/build_vehicles.py` | 22 KB (Draco) | xe số underbone chung chung (không phải mẫu xe thật), bánh xe tách riêng để quay |
| `blender/scenes/pbm_environment.blend` | như trên | | scene có collection, camera ortho `CAM_Main`, đèn preview |
| `blender/characters/pbm_characters.blend` | như trên | | rig + mọi biến thể + Actions |
| `blender/scenes/pbm_vehicles.blend` | như trên | | |
| `blender/exports/*.glb` | bản sao GLB | | |
| `docs/screenshots/blender_environment.png`, `blender_character.png` | render EEVEE từ script (`-- --render`) | | |

### Collections trong environment

`PBM_Environment` (nhà dân hai bên, cột điện, dây điện, đèn đường) · `PBM_Building` (tường xi măng cũ có vết ố/nứt/rêu,
khung sắt xanh, 4 tấm cửa kính — 2 tấm trượt, bậc thềm, mái hiên sọc, máy lạnh cũ, poster, sticker, hộp đèn CAFE) ·
`PBM_Interior` (quầy bar gỗ, kệ chai, đồng hồ có kim chạy theo giờ game, đèn thả, neon FREQ. 0) · `PBM_Furniture`
(8 ghế nhựa thấp, 3 bàn tròn inox, ghế inox, bảng menu phấn, thùng đá, tủ lạnh mini, ly thủy tinh/nhựa/ống hút,
bình lắc, phin, máy espresso, kệ đĩa than, thùng đĩa) · `PBM_DJEquipment` (booth + bục, 2 turntable có đĩa quay, mixer
có knob/fader/LED, laptop, pad controller, tai nghe, micro, disco ball) · `PBM_Speakers` (2 loa thùng đỏ, woofer +
tweeter tách node) · `PBM_Fans` (2 quạt cây: đế, trụ, đầu xoay, lồng, 3 cánh) · `PBM_Plants` (chậu nhiệt đới, cây
đường phố) · `PBM_Neon` (PUBLIC MUSIC FM, SIDEWALK SESSIONS, logo vinyl, ống neon, đèn dây tóc) · `PBM_Street`
(đường nhựa vá, vạch kẻ, bó vỉa, ~380 viên gạch terracotta/xám, nắp cống, lá rụng) · `PBM_Weather` (6 vũng nước) ·
`PBM_Lighting` (empty: ghế `Seat_01..10`, `Spot_DJ/Bar/Door/Neighbor/Takeaway`, điểm hơi nước) · `PBM_Upgrades`
(10 nhóm `UPGRADE_*` bật/tắt theo nâng cấp) · `PBM_Cameras`.
Collection `PBM_Characters`, `PBM_Vehicles`, `PBM_Animation` ở file nhân vật/xe.

### Nhân vật

**Phong cách chibi (v0.3)**: cao ~1,3 m, đầu ~0,5 m (≈2,5 đầu); mắt anime to có 2 điểm sáng + mống mắt ấm, mi trên,
má hồng, miệng nhỏ, tóc mái nhiều lọn. Thân/tóc/mũ dựng trên khung cũ rồi ánh xạ theo từng xương sang khung chibi
(`remap_legacy` trong `build_characters.py`); mặt dựng trực tiếp trên đầu tròn. Bản trước: `blender/versions/v0.2.1_pre_chibi/`.
1 rig dùng chung, các mảnh low-poly gắn cứng vào xương (rigid skinning). Runtime (`CharacterFactory`) chọn biến thể
tóc/mũ/áo/phụ kiện, đổi màu, **gộp thành 1 SkinnedMesh vertex-colour** (1 draw call/nhân vật). Biến thể:
tóc Short/Spiky/Long/Bun/Messy/Undercut/Old · mũ lưỡi trai, mũ bảo hiểm · áo thun, oversized + mũ trùm, sơ mi + cổ áo
+ cà vạt · tai nghe lớn, tai nghe đeo cổ, tạp dề, balo, máy ảnh, kính, ria · props: ly, điện thoại, bình lắc, khăn,
bình rót, guitar · 4 miệng + 3 cặp lông mày cho biểu cảm vui/bình thường/buồn/khó chịu.

## Âm thanh

Không có file. `src/audio/AudioEngine.ts` tổng hợp toàn bộ (xem GAME_DESIGN §4). SFX UI cũng là oscillator/noise.

## Texture (art pass)

Toàn bộ texture do `blender/scripts/pbm_textures.py` **sinh thủ tục bằng numpy** (value-noise fbm, không lấy ảnh ngoài):
vỉa hè gạch terracotta/xám, nhựa đường nứt + vệt dầu, tường vữa có vệt mưa/rêu, bê tông, gỗ, sơn kim loại tróc gỉ,
cửa cuốn, gạch men 10 cm, gạch bông, inox xước, nhựa, vải bạt, gạch thông gió (cut-out), blob bóng, vết bẩn.
PNG gốc nằm ở `blender/textures/`, vào GLB dưới dạng WebP (EXT_texture_webp). Tự tạo → dùng hợp pháp không hạn chế.
Preview art pass: `Blender -b -P blender/scripts/build_environment.py -- --render r3` → `docs/artpass/r3_*.png`;
ảnh trong game: `node scripts/artshots.mjs g3` → `docs/artpass/g3_*.png`. Bản Blender trước art pass: `blender/versions/v0.1.0_pre_artpass/`.

## Hình ảnh 2D / UI

CSS + SVG inline (icon vinyl `public/icons/vinyl.svg`, knob SVG, grain SVG noise). Không bitmap.

## Font

Be Vietnam Pro, Space Grotesk, JetBrains Mono — Google Fonts, SIL Open Font License 1.1.
Be Vietnam Pro Bold/Black `.ttf` cũng được nhúng vào Blender (`blender/fonts/`, kèm `OFL.txt`) để chữ biển hiệu tiếng Việt có dấu đúng.

## Thư viện (npm, MIT trừ khi ghi chú)

react, react-dom, three, @react-three/fiber, @react-three/drei, @react-three/postprocessing, postprocessing (Zlib),
zustand, tailwindcss, vite, typescript (Apache-2.0), vitest,
puppeteer-core (Apache-2.0, chỉ dev). Draco decoder (`public/draco`, Apache-2.0) copy từ three/examples.

## Nhân vật v0.4 "cute" (2026-12-23)

`blender/scripts/build_characters.py`; bản trước được lưu ở `blender/versions/v0.3_chibi/`.

**Thân dựng lại trực tiếp trên khung xương chibi**, gồm các phần sau:
- Thân: hình hạt đậu (áo thun, áo hoodie rộng), vai tròn.
- Tay chân: một khối liền dạng capsule, không lộ khớp.
- Bàn tay: tròn kiểu găng tay hở ngón cái.
- Giày: sneaker to tròn, đế trắng.
- Tạp dề: ôm theo bụng (một phần mặt ellipsoid có độ dày), thay cho tấm ván phẳng.

**Tóc**
- Mái tóc gồm các lọn tròn mềm, thay cho chóp nhọn.
- Tóc xù (Nam): các chỏm ngắn bo tròn, chĩa ra sau.
- Tóc dài: phần sau bo tròn.
- Bác Tư: các búi tóc bạc quanh tai.

**Runtime** (`src/characters/CharacterFactory.ts`): shader nhân vật có thêm ánh sáng nền nhẹ (16% màu gốc) và viền sáng ấm, để mặt dễ đọc dưới ánh đèn đêm.

Kích thước `characters.glb`: khoảng 490 KB, nén Draco. Toàn bộ là hình khối tự tạo bằng script, không dùng asset bên ngoài.

**Ảnh xem trước**
- `docs/screenshots/blender_character_{long,girl,nam,an}.png`
- Ảnh trong game: `docs/cute/`

## Nội dung YouTube (Online Lounge, v0.6)
- Game **không chứa, tải về hay phát lại** âm thanh/video YouTube. Video do người chơi tự dán link được phát bằng trình phát nhúng chính thức (YouTube IFrame Player API, `youtube-nocookie.com`), hiển thị trên màn hình theo điều khoản YouTube API; tên bài lấy từ oEmbed công khai, ảnh bìa từ `i.ytimg.com`.
- Bản quyền nội dung thuộc chủ video; video bị chủ sở hữu chặn nhúng sẽ không phát.
- Video dùng để kiểm thử tự động/thủ công: "Me at the zoo" (jNQXAC9IVRw), Big Buck Bunny (Blender Foundation, CC BY 3.0) — chỉ phát qua embed khi chạy script kiểm tra, không đưa vào game.

## Đồ mưa, khay phục vụ (v0.7, 2026-12-23)
- `Prop_Umbrella`, `Prop_UmbrellaFrame`, `Acc_Raincoat`, `Acc_RainHood`, `Prop_Tray`, `Prop_TrayCups` + 4 clip (`WalkUmbrella`, `StandUmbrella`, `CarryTray`, `HoldTray`) — tự dựng bằng bpy trong `blender/scripts/build_characters.py`, không dùng asset ngoài. Ảnh xem trước: `docs/screenshots/blender_character_{umbrella,poncho,waiter}.png`. Bản trước được lưu ở `blender/versions/v0.3_chibi/*_v04cute.*`.

## Điệu nhảy + TV (v0.8, 2026-12-23)
- 6 animation nhảy mới trong `characters.glb`: keyframe viết tay trong `blender/scripts/build_characters.py` (tự làm, không dùng mocap bên ngoài).
- TV treo trần: hình khối Blender trong `blender/scripts/build_environment.py` (tự làm). Nội dung màn hình: chữ + phổ âm thanh vẽ bằng canvas lúc chạy;
  ảnh thu nhỏ video lấy từ i.ytimg.com của chính video đang được yêu cầu (hiển thị kèm tên video, theo trình phát chính thức YouTube).
