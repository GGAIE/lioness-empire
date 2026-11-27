# Codex 啟動指令｜EP09 World ACT03

**工作目標**：在現有 HTML5 CG＋文字分歧視覺小說中實作 `EP09_WORLD_ACT03`，不重寫 EP09 ACT01／ACT02，保持既有 Git 存檔相容。

1. 先讀 `00_README/README.md`、`01_STORY/ACT03_FULL_SCRIPT.md`、`03_SYSTEM/BRANCH_LOGIC_AND_FLAGS.md`、`02_CG/CG_MANIFEST.json`、`04_CHARACTER_REFERENCES/CHARACTER_CANON_AND_ASSETS.md`。
2. 檢視現有遊戲程式：正確找到 World 路線檢查、既有「秘書之印」權限旗標、政治點數函式、全域〈被寫回條約〉失敗 resolver、EP09 Act 資料結構與 CG asset path。
3. 進 ACT03 時讀取既有 World 旗標。若未取得芬利秘書之印，M01_C 不顯示。
4. 各分支文本及選項必須逐場實作，不能把三情報管道壓成同一段敘事，也不能跳過「自行尋找」的完整喜劇支線。
5. 艾拉 −40 且一次性扣費，A1/A2/A3 答錯會中止；赫碧 H1/H2/H3 答錯中止；芬利授權成功無問答；所有成功來源只定位到卡拉領地。
6. 只有情報成功才顯示最終 M02；告知艾琳達 → 成功並依來源進入三個專屬尾聲；親訪／施壓 → 分別進入獨立失敗與追加成本劇情。
7. 對尚未核准的 −12／−22 保持設定常數與註記，可修改不動故事文本。結算只調用一次現有 political cost API，兼容存檔／讀檔／回退，0 點時走全域黑畫面 Bad End。
8. 34 張 CG 都必須以**獨立資產 slot** 編號，按 `CG_MANIFEST.json` 的 route 欄位載入，絕不把多鏡頭合併成一張已完成 CG。使用者目前只要求提示詞，**不可宣稱 34 張 PNG 已製作**。
9. 赫碧原版角色 PNG 與卡拉候選人物圖均已附；其他人必須用專案原有核准角色圖。尼爾斯不生成、不出場、不設計外觀。
10. 完成後測試 `03_SYSTEM/QA_TEST_MATRIX.md`，提供新增／變更檔案與未解決的 schema 差異清單。

**嚴禁：** 以正式調查公文查尼爾斯、提前完成其身分認證、讓卡拉叛變、讓瓦肯家主 EP09 死亡、在 World ACT03 就核准七領地產權、擅自讓芬利或其他人擁有玩家 Choice。
