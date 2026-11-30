# Codex 導入指引 v1.2：獨立幕間 EP／5 ACT／10 SC

本次依照使用者新決議：**僅調整標題與小標層級，將既有五個劇情段落各拆為兩個短場景；不擴增 CG，也不改動既定結果。**

1. 建立單一獨立 EP `EP_INTERLUDE_EAST_ALARM`（顯示「幕間〈東線告急〉」），內含 `ACT01`–`ACT05`，每 ACT 恰好 `SC01`、`SC02`。
2. 故事入口：`EP09_WORLD_ACT05_SC06`；出口：`EP10_ACT01`。
3. 場景 manifest：`05_SYSTEM/SCENE_AND_FLAG_MANIFEST.json`，以 `act_id + scene_id` 的複合值定位，不能只用 `SC01`。
4. 正式互動文案以 `01_STORY/00_FULL_EP_ACT_SC_SCRIPT.md` 為全章閱讀版；實作請從 `01_STORY/ACTxx/ACTxx_SCxx_FULL_SCRIPT_EXPANDED.md` 逐場導入，**勿重複導入合訂本與逐場檔**。
5. `02_CHOICES/CHOICES.json`：**N01–N22 不變**，22 題全為 flavor/無影響，66 種實際回應；政治點數 0、動亂 0、路線變動 0。
6. `03_CG/CG_MANIFEST.json` 與 `03_CG/Individual/`：**CG01–CG28 不變**、每題各一檔英文提示詞，僅重新分配至 10 SC；輸出檔名更改 `LE_EP_INTERLUDE_WORLD_ACTxx_SCxx_CGxx.png`。不要再生成新鏡號、不要合併多鏡。
7. 赫碧正式美術參考：`04_CHARACTER_REFERENCES/HEBE_EP08_OFFICIAL_GREEN_WHITE_GOLD.png`；酒紅色三視圖僅候選，不得覆蓋正式造型。
8. 出征固定事件：ACT01_SC02 開始集結，ACT02_SC02 正式成軍，ACT03_SC02 正式授權莎莉雅，ACT05_SC02 志願軍出航並完成幕間。
9. **不**提供 World 增援 YES/NO；**不**在幕間鎖定 Chariot/Tower。EP10 ACT01 首次讀取既有 `SHALIA_CLEAR`（0→Tower；≥1→Chariot），缺失不得默認為 0。Sacred 不受影響。
10. 舊存檔從 v1.1 遷移到 5ACT/10SC 時是**一場拆兩場**，參考 `SCENE_ID_MIGRATION.json` 依 CG/選項進度恢復，不重播已完成段落。
11. CG 英文提示詞正文沿用 v1.1；本版全部仍是提示詞，不含 28 張已生成的正式 CG 圖片。
12. 尼爾斯事件未決，EP10 開頭處理；艾維斯和龍女帝均未在幕間正式上鏡。
