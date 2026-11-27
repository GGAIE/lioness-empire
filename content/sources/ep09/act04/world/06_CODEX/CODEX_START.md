# Codex 啟動指令 — EP09 World ACT04〈卡茲米爾的秘密〉

本包是《母獅帝國》EP09 **World** 線 ACT04 的唯一輸入稿；先核對目前專案 GameState 和場景命名，再按下列順序導入。不要當成 Sacred ACT04。

1. 閱讀 `00_README/README.md`、`00_README/VERSION_GOVERNANCE.md`、`01_STORY/ACT04_FULL_SCRIPT.md`。
2. 以 **6 個 SC** 建立場景：SC01 王都；SC02 飛船；SC03 卡拉領主館；SC04 舊檔案室；SC05 最終私人會談；SC06 王都。不可把王都留守擴寫成額外主劇情。
3. 保留腳本所有台詞與可見條件差分；ACT03 有四種結果，先用已存在之 `W09_A3_*` 鍵辨別分支。無論哪條，艾琳達一定搭自己航線到場，尼爾斯不出場。
4. 按 `02_CHOICES/CHOICE_SCHEMA.json` 新增 5 個**有效選項**（M01–M05）及 25 個**純台詞選項**（F01–F25）。UI 不顯示分數、正確答案、成功與失敗預告；純台詞分歧只能播放相應反應，再合流，完全不能寫入 GameState。
5. 按 `05_SYSTEM/BRANCH_SCORE_AND_FOUR_FLAGS.md`、`05_SYSTEM/IMPLEMENTATION_PSEUDOCODE.js` 實作分數與里程碑；五題總變化 +40 到 −50，SC05 結算**一次**；ACT04 及格 (`>=+5`) + M05=A + 施壓分支若存在必須 M02=A，才授予第二個里程碑 `W09_A4_SUCCESS`。
6. 政治點數**正向增加會影響動盪**。必須使用現有政治與動盪 resolver，不要硬寫不存在的新公式。歸零沿用全域黑幕 Bad End，不生成 Bad End CG，最後一句固定不變。
7. 只在 EP10 尼爾斯大事件結算時檢查四面旗標 ≥3。第三、四面是 EP10 保留欄位，不在 ACT04 自動賦值。
8. 使用 `03_CG/CG_MANIFEST.csv` 對應 `03_CG/Individual/CGxx_*.md`，正式 CG 42 張每張獨立生成 **16:9／1920×1080**，依 `CGxx_SCxx.png` 存檔，不要用四張合一代替四張；本包只含提示詞，**不是已生成 CG**。
9. `04_CHARACTER_REFERENCES/HEBE_EP08_WORLD_ACT05_ORIGINAL.png` 與 `KARA_KAZIMIR_CHARACTER_SHEET_v0.1.png` 是實際圖片；赫碧、卡拉出場 CG 必須參考，其他角色從既有 repo 對應核准素材，不要隨便生新面孔。
10. 尼爾斯現今下落及血緣不確定；卡拉大戰前曾收留同名之人，不能寫成現在正在庇護。SC04 卡拉不完整說出舊案謀反理由；SC06 由塔瑪拉揭露。
11. 完成前請逐一通過 `05_SYSTEM/QA_MATRIX.md` 的測試及 `05_SYSTEM/EXHAUSTIVE_CHECK_SUMMARY.json` 的分數界線／枚舉檢驗。

### Codex 每次修改應回報
- 新增／修改場景檔名及 Choice ID，及其 6 SC 對應。
- 實際沿用的 GameState 鍵名、別名遷移、政治資源及動盪接口。
- `+40/−50` 驗證、`ACT04 >= +5` 里程碑與 `4取3` 測試結果。
- 無影響選項數量 **25**、CG 提示詞 **42**、附圖 **2** 的一致性。
- 尚未產生的正式 CG 與仍待作者裁決事項。
