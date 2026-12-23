# PUBLIC BAR MUSIC — Sidewalk Sessions • Freq. 0

Game quản lý 3D (React Three Fiber) về một quán cà phê + music bar vỉa hè Sài Gòn về đêm. Mỗi tối từ 19:30 tới 01:00
bạn là Long — chủ quán kiêm DJ: mở cửa kính, bật neon, chọn đĩa, trộn nhạc trên mixer 8 kênh thật (Web Audio),
pha chế, trò chuyện với khách quen, xử lý hàng xóm và xe tuần tra. Mùa 28 ngày (hoặc chơi thử 7 ngày), 3 kết thúc.

![Gameplay](docs/screenshots/04_2045_open.png)

## Chạy local

Yêu cầu: Node 18+ (đã thử Node 22), trình duyệt hỗ trợ WebGL2 + Web Audio.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc + vite build -> dist/
npm run preview    # phục vụ dist/ tại http://localhost:4173
npm test           # 36 unit test (vitest)
npm run server     # chế độ Online: phục vụ dist/ + WebSocket /ws tại http://localhost:8787
```

Chơi một mình không cần backend, không cần cài Blender. Toàn bộ GLB đã được build sẵn trong `public/models/`.

## Online · Lounge (nhiều người chơi)

Menu chính → **🌐 Online · Lounge** → nhập tên, chọn nhân vật → **Tạo phòng mới** (bạn làm DJ) hoặc nhập mã 4 chữ.
Bấm **🔗 mời bạn** để chép link `?room=ABCD` gửi bạn bè. Tối đa 16 người/phòng.

- Đi lại: bấm/chạm lên sàn (trong quán, trước quầy, sàn nhảy vỉa hè) hoặc phím mũi tên/WASD; nút 📍 Quầy / 📍 Sàn nhảy.
- Nhảy múa: 💃 Nhảy (tự do — mỗi nhân vật tự đổi điệu sau 8 nhịp theo trình tự riêng của mình) · 🕺 Quẩy (tự do, chỉ các điệu sôi động) · 🎶 Điệu ▾ chọn 1 điệu cố định: Lắc hông, Twist, Chỉ trời, Robot, Vỗ tay, Chạy tại chỗ · 🙌 Cổ vũ · 👋 Vẫy. 8 điệu nhảy, tất cả theo BPM nhạc. Chat: Enter để gõ, bong bóng hiện trên đầu.
- **Nhân vật**: mỗi người chơi là một vị khách riêng (bấm 🎲 để đổi), không trùng ai và không phải nhân viên quán. Có thể đi lại, ngồi ghế nhựa, nhảy, cổ vũ, vẫy tay, chat.
- **Nhân viên & bạn DJ**: Vy pha chế sau quầy, Tú bưng nước tận chỗ bạn đứng/ngồi; 4 người bạn của DJ nhảy trong quán cạnh bàn DJ.
- **Order nhạc**: mỗi người 1 yêu cầu đang chờ, bấm ▲ để vote; hết bài (150 s) bài nhiều vote nhất tự phát.
- **Order nhạc từ YouTube**: dán link (youtube.com/watch, youtu.be, shorts, music.youtube.com…) vào ô *Bài trên YouTube*. Game kiểm tra tên + quyền nhúng qua oEmbed, bài vào hàng chờ như đĩa thường; DJ có thể *Phát ngay*. Khi phát, mỗi máy mở **trình phát nhúng chính thức của YouTube** (youtube-nocookie.com, luôn hiển thị ≥ 200×200 px), tua theo đồng hồ phòng (lệch < 3 s, người vào sau vào giữa bài); nhạc nền của game tự tắt (giữ tiếng đường phố). Máy DJ báo độ dài thật / hết bài / video chặn nhúng (tự bỏ qua). Video tối đa 10 phút. Mỗi người có thể *Tắt trên máy tôi*. **TV trong quán** (treo trần, bên trái DJ): khi bài YouTube bắt đầu, camera quay vào TV và chính trình phát YouTube được đặt khít lên màn hình TV (chỉ khi TV ≥ 200×200 px trên màn hình và không có bảng nào che; nếu không thì trình phát nằm ở khung nhỏ góc trái, TV hiện ảnh thu nhỏ + tên video). Nút *📺 Xem TV / ↩ Toàn cảnh*. Lúc không có YouTube, TV chiếu màn hình đài: tên đĩa + phổ âm thanh lấy từ bộ phân tích âm thanh thật. Game không tải hay phát lại âm thanh YouTube — bản quyền nội dung thuộc chủ video và theo điều khoản YouTube.
  DJ (người tạo phòng, hoặc người vào sớm nhất còn lại) có thể *Phát ngay*, *Bỏ qua*, *Đặt* đĩa bất kỳ và chỉnh Mixer —
  mọi người nghe cùng bản trộn (nhạc là thủ tục nên chỉ đồng bộ thông số, không truyền âm thanh).
- **Gọi đồ**: Vy — nhân viên pha chế — nhận order theo hàng đợi, pha từng ly (lắc/rót) rồi đưa tận tay; nhân vật cầm ly nhâm nhi.

Máy chủ: `server/index.ts` (Node 22 chạy TypeScript trực tiếp, thư viện `ws`), phòng giữ trong RAM, không lưu dữ liệu
người chơi. Logic phòng ở `server/room.ts` (có unit test), giao thức dùng chung `src/online/protocol.ts`.

**Hai cách chạy Online**
- **Trên Vercel (P2P, mặc định khi deploy):** `npm run build:vercel` bật chế độ P2P. Trình duyệt người tạo phòng chạy
  logic phòng (cùng `src/online/room.ts`) và nối thẳng với khách qua WebRTC; máy chủ công cộng PeerJS
  (0.peerjs.com) chỉ làm mối nối. Không cần máy chủ riêng. Đóng tab chủ phòng thì phòng đóng (khách được báo).
  Một số mạng chặn P2P (4G nhà mạng, mạng công ty) có thể không vào được.
  Tự host máy chủ mối nối: `VITE_PEER_HOST`, `VITE_PEER_PORT`, `VITE_PEER_PATH`.
- **Máy chủ Node (`npm run server`):** ổn định hơn, chủ phòng rời thì người khác lên làm DJ. Cần dịch vụ có WebSocket
  (Render, Fly.io, VPS…); nếu game để trên Vercel, build với `VITE_LOUNGE_URL=wss://<máy-chủ>/ws`.
  Khi dev: `npm run server` (cổng 8787) + `npm run dev` (Vite proxy `/ws`).

### Điều khiển

| | |
|---|---|
| Chuột / chạm | bấm vào DJ booth (mixer), quầy bar, cửa kính, biển neon, loa, quạt, disco ball, thùng đĩa, khách |
| Kéo | pan camera (giới hạn) · Lăn chuột / pinch: zoom |
| Space | tạm dừng · `1` `2` `4` tốc độ |
| `M` `B` `C` `J` `U` | Mixer · Pha chế · Khách · Nhật ký · Nâng cấp |
| `H` | ẩn/hiện UI · `Esc` đóng bảng |
| Hội thoại | `1`–`4` chọn, Space/Enter tiếp |

Knob: kéo lên/xuống (hoặc lăn chuột), nhấp đúp để reset. Fader: kéo, nhấp đúp = 70%.

## Deploy lên Vercel

1. Push repo lên GitHub.
2. Vercel → *Add New Project* → import repo. Framework tự nhận **Vite** (đã có `vercel.json`:
   build `npm run build`, output `dist`, cache dài cho `/models/*`).
3. Deploy. Không cần biến môi trường; `vercel.json` dùng `npm run build:vercel` nên chế độ Online chạy P2P.

Hoặc CLI: `npx vercel --prod`.

## Hiệu năng & SEO

- Đo: `node scripts/loadtime.mjs http://localhost:8787/` (4G chậm + CPU chậm 4×) và Lighthouse; kết quả trong `docs/perf/` và QA_REPORT.md.
- Sau khi export lại `environment.glb` từ Blender, chạy `python3 scripts/optimize_glb_textures.py public/models/environment.glb` (cần `brew install webp`).
- Ảnh chia sẻ và icon: `node scripts/make-share-assets.mjs` (cần bản QA chạy ở cổng 8788).
- URL công khai cho canonical/sitemap: Vercel tự điền; host chỗ khác thì build với `SITE_URL=https://ten-mien`.

## Build lại asset 3D bằng Blender (tùy chọn)

Asset được tạo 100% bằng script `bpy` (không dùng model bên ngoài):

```bash
npm run blender:build            # = bash blender/build_assets.sh
# hoặc từng phần:
/Applications/Blender.app/Contents/MacOS/Blender -b -P blender/scripts/build_environment.py -- --render
/Applications/Blender.app/Contents/MacOS/Blender -b -P blender/scripts/build_characters.py -- --render Walk
/Applications/Blender.app/Contents/MacOS/Blender -b -P blender/scripts/build_vehicles.py
```

`-- --render <vòng>` xuất 6 góc preview EEVEE (poster, facade, upper, interior, street, sidewalk) vào `docs/artpass/<vòng>_*.png`;
`-- --noexport` để chỉ render. Texture sinh thủ tục trong `blender/scripts/pbm_textures.py`. Ảnh kiểm tra trong game + đo FPS từng
mức đồ họa: `npm run build:qa && npx vite preview --outDir dist-qa --port 4174` rồi `node scripts/artshots.mjs <vòng>`.
Bản Blender trước art pass: `blender/versions/v0.1.0_pre_artpass/`.

Kết quả: `public/models/*.glb` (Draco, ~1 MB tổng), file `.blend` trong `blender/scenes` và `blender/characters`,
ảnh preview trong `docs/screenshots/blender_*.png`. Đã kiểm tra với Blender 5.3.1 (API tương thích 4.2+).

## Kiểm thử tự động (QA)

```bash
npm test                 # 27 unit test (vitest) cho mô phỏng/kinh tế/sự kiện
npm run qa               # build production + build QA, rồi chạy toàn bộ Playwright E2E
npx playwright test tests/e2e/06-events.spec.ts   # chạy một nhóm
```

Playwright (Chrome cài sẵn, `--headless=new`, WebGL thật) chạy 3 project:
`qa-desktop` (bản `dist-qa` có debug, cổng 4174), `qa-mobile` (giả lập iPhone 13, cảm ứng) và
`prod` (bản `dist` thật, cổng 4173 — kiểm tra **không** có công cụ debug). Kết quả, số đo hiệu năng/bộ nhớ và
lỗi đã sửa: [QA_REPORT.md](QA_REPORT.md); dữ liệu thô trong `docs/qa/`.

### Debug mode (chỉ dev / bản QA)

`npm run dev` hoặc `npm run build:qa` (biến `VITE_PBM_DEBUG=1` trong `.env.qa`). Nhấn **F9** (hoặc Ctrl+`) / nút
`DEBUG (F9)` góc trái dưới: tua giờ x1–x32 và nhảy giờ, chọn thứ trong tuần, gọi từng loại khách (đi bộ / ngồi ngay /
xe mang đi / mở hội thoại), kích hoạt từng sự kiện, chạy từng animation trên Long hoặc khách test, cộng trừ tiền,
khóa preset ánh sáng, xem trước hoặc dựng điều kiện cho từng ending. Cùng API qua console: `window.__pbm.debug`.
Bản `npm run build` loại bỏ toàn bộ (đã kiểm tra: không có `__pbm`, không có chunk DebugTools trong `dist/`).

Script puppeteer cũ (`npm run playtest | weektest | views`, `scripts/artshots.mjs`) cũng cần bản QA:
`npm run build:qa && npx vite preview --outDir dist-qa --port 4174`.

## Tài liệu

- [GAME_DESIGN.md](GAME_DESIGN.md) — thiết kế game, hệ thống, số liệu cân bằng
- [ASSET_MANIFEST.md](ASSET_MANIFEST.md) — danh mục asset, nguồn gốc, giấy phép
- [PROGRESS.md](PROGRESS.md) — tiến độ theo milestone, tính năng còn thiếu
- [QA_REPORT.md](QA_REPORT.md) — báo cáo QA (E2E Playwright, lỗi đã sửa, hiệu năng, bộ nhớ)
- [docs/TEST_REPORT.md](docs/TEST_REPORT.md) — báo cáo kiểm thử & hiệu năng v0.1

## Cấu trúc

```
blender/scripts      bpy: pbm_helpers, build_environment, build_characters, build_vehicles
blender/scenes|characters|exports   .blend + bản sao GLB
public/models        environment.glb, characters.glb, vehicles.glb (Draco)
public/draco         Draco decoder tự host (không phụ thuộc CDN)
src/audio            AudioEngine (Web Audio), presets, mixMath, MixerController
src/systems          GameStateManager, TimeSystem, CustomerSystem, DialogueSystem, EconomySystem, WeatherSystem,
                     AnimationSystem, LightingSystem, SaveSystem, UpgradeSystem, AtmosphereSystem, BarSystem, StaffSystem
src/events           EventSystem (15 sự kiện)
src/data             nhân vật, menu, thế giới (ngày/nâng cấp/ánh sáng/kết thúc), dialogue/*.json
src/scenes           GameCanvas, EnvironmentModel, Lighting, CameraRig, Characters, Traffic, Weather, Effects, Interactables
src/characters       CharacterFactory (gộp mesh → 1 SkinnedMesh), CharacterModel (blend clip, biểu cảm, prop)
src/ui               HUD, MixerPanel, BarPanel, Panels, Overlays, Menus, common (Knob/Fader/Meter)
tests                vitest
scripts              playtest / weektest / views (puppeteer)
```
