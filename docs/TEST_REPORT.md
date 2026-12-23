# Báo cáo kiểm thử — PUBLIC BAR MUSIC v0.1.0

Ngày kiểm thử: 2026-12-22 · Máy: MacBook Pro M1 · macOS · Node 22.22 · Chrome (headless, ANGLE/Metal) ·
Blender 5.3.1.

## 1. Kiểm tra tĩnh & build

| Bước | Kết quả |
|---|---|
| `npx tsc -b` (strict, noUnused*) | ✅ 0 lỗi |
| `npm test` (vitest) | ✅ 27/27 test pass |
| `npm run build` | ✅ build 2.9 s. JS gzip: app 92 KB · three 176 KB · r3f/drei/postprocessing 275 KB · CSS 7 KB |
| `npm run dev` | ✅ chạy, chơi 1 đêm trong dev mode (StrictMode) không lỗi |
| `npm run preview` | ✅ |
| Asset | environment 609 KB, characters 373 KB, vehicles 22 KB (Draco, decoder tự host) |

Unit test bao phủ: mute/solo, đặc tính 8 preset, loa tắt = im lặng, musicFit, công thức Heat (sau 23h, cửa, cách
âm, ambient nguội), chấm điểm pha chế, giá menu, tính đủ nguyên liệu, đồ thị 56 hội thoại hợp lệ (mọi `next` tồn tại,
4 lựa chọn mở đầu, id duy nhất, nhân vật tồn tại), ≥10 bí mật, 3 tuyến ≥5 bước, nội dung 7 ngày đầu, 15 sự kiện,
3 ending (4 trường hợp), save/load round-trip, export/import JSON + từ chối file hỏng, chi phí đêm (thuê, DJ thứ Sáu),
mua nâng cấp + bật node 3D, hàm thời gian.

## 2. Playtest tự động (puppeteer, `scripts/playtest.mjs`)

Một đêm đầy đủ ở x4: menu → New Game (7 ngày) → checklist Hồi 1 → chọn đĩa → phục vụ (Pha nhanh) → mixer → quầy →
ép sự kiện **xe tuần tra** → **mưa rào** → 00:30 Frequency Zero → dọn bàn, tắt thiết bị, kéo cửa → **báo cáo cuối
ngày** → **Ngày 2** → kiểm tra **autosave** ô 3.

- Kết quả: 0 lỗi console/pageerror. Đêm 1 (thứ Hai, có mưa & tuần tra ép buộc): 11–26 khách, sự kiện 5–9, autosave
  đúng `day: 2`.
- Screenshot: `docs/screenshots/01..12_*.png`, view cận `view_*.png`, mobile `13_*`, `14_*`, ending `15_*`, credits `16_*`.

## 3. Mô phỏng trọn tuần (`scripts/weektest.mjs`, x16, bot đơn giản)

Bot: mở quán đủ checklist, chọn preset theo thứ, “Pha nhanh” mọi order, dọn bàn, chọn lựa chọn đầu của sự kiện/hội
thoại, hạ volume sau 23h, chuyển Silent Frequency khi Heat > 70.

| Ngày | Tiền cuối ngày | Thu | Chi | Khách | Hài lòng | Heat max | Danh tiếng |
|---|---|---|---|---|---|---|---|
| 1 T2 | 5.502.000 | 1.052.000 | 500.000 | 25 | 70 | 1 | 37 |
| 2 T3 | 5.544.000 | 1.248.000 | 1.206.000 | 35 | 64 | 6 | 40 |
| 3 T4 | 5.865.000 | 1.121.000 | 800.000 | 33 | 63 | 8 | 43 |
| 4 T5 | 6.115.000 | 1.156.000 | 856.000 | 43 | 68 | 8 | 46 |
| 5 T6 | 6.158.000 | 1.453.000 | 1.410.000 | 52 | 55 | 71 | 49 |
| 6 T7 | 6.506.000 | 1.354.000 | 1.006.000 | 54 | 51 | 72 | 47 |
| 7 CN | 6.782.000 | 1.126.000 | 800.000 | 32 | 59 | 1 | 57 |

→ kết thúc **TẦN SỐ 0**, 12 hội thoại đã xem, 0 lỗi. (Chi phí gồm cả nhập hàng tự động; thứ Sáu có cát-sê DJ.)

**Lỗi tìm ra & đã sửa nhờ playtest:** post-processing đen hoàn toàn khi bật MSAA trong composer (chuyển sang SMAA);
Long bị mái hiên che ở góc 13° (giảm còn 10°, thêm bục DJ, giảm cúi đầu trong clip DJ); laptop che mặt DJ (dời
laptop); Long đi xuyên thùng đá (sửa waypoint); bong bóng 3D đè lên HUD (z-index); bảng mixer/bar che chủ thể camera
(đẩy khung hình lên); hết nguyên liệu làm doanh thu về 0 âm thầm (thêm tự động nhập hàng + cảnh báo); ending dự phòng
quá dễ dãi (siết điều kiện); ending “Đóng cửa” còn khách cũ (refresh danh sách); toast đè checklist; layout mobile tràn.

## 4. Hiệu năng (đo thực tế)

Chrome headless trên M1, viewport 1440×900, DPR 1. **FPS bị giới hạn 60 bởi vsync của rAF**, nên 60 nghĩa là “đạt
mục tiêu”, không phải mức trần.

| Cảnh | Đồ họa | FPS | Draw calls / frame* | Tam giác |
|---|---|---|---|---|
| Menu (8 nhân vật) | High | 60 | 562 | 193k |
| Đêm, đông khách | High (AO+Bloom+SMAA, bóng 2048) | 60 | 556–586 | 166–178k |
| Đêm | Medium (Bloom, bóng 1024) | 60 | 421 | 123k |
| Đêm | Low (không hậu kỳ/bóng) | 60 | 240 | 75k |
| Mobile emulation 390×844 @2x | Low (tự chọn cho màn cảm ứng) | 38–60 | 121–257 | 60–88k |

\* tính cả shadow pass và các pass hậu kỳ.

Tối ưu đã áp dụng: gộp mesh tĩnh theo vật liệu trong Blender (2144 → 250 mesh), nhân vật gộp thành 1 SkinnedMesh
vertex-colour, mưa chạy hoàn toàn trên GPU (vertex shader), hiệu ứng lặp dùng InstancedMesh (đốm disco, hơi nước, lá),
Draco, AdaptiveDpr + giới hạn pixel ratio theo mức đồ họa, React không re-render theo frame (trạng thái mô phỏng
mutable + version counter), dispose mixer khi unmount nhân vật, PMREM/env-map dispose khi unmount.

**Chưa kiểm chứng:** FPS trên điện thoại thật (mới đo bằng emulation trên M1 — con số mobile ở trên **không** đại diện
cho thiết bị di động thật); Safari/iOS; độ trễ âm thanh trên Bluetooth.

## 5. Kiểm tra thủ công còn nên làm

- Nghe kỹ mix âm thanh trên loa thật (headless không nghe được; chỉ xác nhận graph chạy và analyser có tín hiệu).
- Trải nghiệm cảm ứng (kéo fader/knob, pinch zoom) trên thiết bị thật.
- Cân bằng mùa 28 ngày với người chơi thật (bot mới chạy 7 ngày).

## Art pass v0.2 — đo lại (2026-12-22, MacBook M1, Chrome headless ANGLE/Metal, 1600×900, vsync 60)

| Mức | FPS (min) | Draw calls | Tam giác |
|---|---|---|---|
| High (artshots g3, đủ khách) | 60 (60) | 585 | 297k |
| Medium | 60 (60) | 493 | 219k |
| Low | 60 (60) | 273 | 111k |
| playtest gameplay-high | 60 | 539 | 244k |
| mobile-low (emulation 390×844) | 60 | 272 | 122k |

So với v0.1: draw calls High ~570 → 540–585 (bù lại nhờ gộp vật liệu, trước khi tối ưu là 953), tam giác tăng ~+70k do cảnh chi tiết hơn
và nhân vật bo tròn. `npm test` 27/27 pass, `scripts/playtest.mjs` 0 lỗi console. FPS bị khóa vsync 60, chưa đo trên điện thoại thật.
Lỗi phát hiện và sửa trong vòng này: remount `EnvironmentModel` (cache useGLTF) làm `.clone()` vật liệu GLOW đã thay → crash; nay tái sử dụng vật liệu đã thay.
