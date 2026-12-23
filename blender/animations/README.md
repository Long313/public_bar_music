# Animation clips (rig `PBM_Rig`, 24 fps)

Tạo bằng keyframe trong `blender/scripts/build_characters.py` (`make_action`). Mọi clip key đủ 20 xương để
cross-fade sạch. Clip có `bpmSync` được runtime đổi `timeScale = BPM/120`.

| Clip | Frames | Loop | Ghi chú |
|---|---|---|---|
| Idle | 48 | ✓ | thở, đầu nghiêng nhẹ |
| Walk | 24 | ✓ | sải 0.9 m/chu kỳ ⇒ đi 0.9 m/s (không trượt chân) |
| Leave | 24 | ✓ | đi + ngoái lại vẫy tay |
| SitDown / StandUp | 24 | ✗ | ghế nhựa thấp 0.29 m |
| SitIdle | 48 | ✓ | |
| DrinkCoffee | 72 | ✓ | prop `Prop_Cup` |
| Talk / Laugh / LookAround / CheckPhone | 36–96 | ✓ | CheckPhone dùng `Prop_Phone` |
| HeadBob | 24 | ✓ | 2 phách @120 BPM, đồng bộ BPM |
| Dance | 24 | ✓ | đồng bộ BPM |
| DJMix / DJTurnKnob / DJHeadphone | 24–48 | ✓ | |
| PourDrink / ShakeDrink / CleanTable | 12–48 | ✓ | `Prop_Pitcher`, `Prop_Shaker`, `Prop_Rag` |
| Wave / Angry / Sleepy | 36–96 | ✓ | |
| Ride | 24 | ✓ | ngồi xe máy (khách đi đường, mua mang đi) |
| PlayGuitar | 24 | ✓ | `Prop_Guitar`, sự kiện "Khách chơi guitar" |
| SitAngry | 30 | ✓ | phàn nàn khi ngồi |

Biểu cảm: các mesh `Mouth_Happy/Neutral/Sad/Open`, `Brow_Neutral/Angry/Sad` bật/tắt theo mood.
