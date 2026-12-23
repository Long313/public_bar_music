# Materials

Tất cả vật liệu được định nghĩa trong code bpy (Principled BSDF, màu sRGB → linear):

- `blender/scripts/build_environment.py` — dict `M` (~95 vật liệu: xi măng, gạch vỉa hè terracotta/xám, sắt xanh,
  gỗ, inox, nhựa đỏ/xanh, loa đỏ `SpeakerRed`, kính `GLASS_*`, neon `NEON_*`, bóng đèn `BULB_*`, đèn đường `LAMP_*`,
  LED mixer `LED_*`, màn hình `SCREEN_*`, cửa sổ nhà dân `WINDOW_*`, nước đọng `PUDDLE_Water`...).
- `blender/scripts/build_characters.py` — `CH_*` (Skin, Shirt, Pants, Shoes, Hair, Accent, Accent2...). Runtime đổi màu
  theo từng nhân vật rồi gộp thành vertex-colour.
- `blender/scripts/build_vehicles.py` — `VEH_*` (thân xe đổi màu runtime, đèn pha phát sáng).

Tiền tố tên vật liệu là "hợp đồng" với runtime: `NEON_` / `BULB_` / `LAMP_` / `LED_` / `SCREEN_` / `WINDOW_` được
`src/scenes/EnvironmentModel.tsx` điều khiển cường độ phát sáng (bật/tắt neon, mất điện, nhấp nháy theo nhạc);
`GLASS_` được chuyển thành vật liệu trong suốt phản chiếu env-map.
