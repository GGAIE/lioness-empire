# Codex / Unity / HTML5 Visual Novel 匯入指南｜v1.1

## 依存與優先序
1. **先讀專案現有的版本治理、世界觀命名聖經、原有角色圖與 ACT01 已核准正文**；本包是 ACT02 完整新稿，不覆蓋既有核准內容。
2. 載入 `01_Script/EP09_ACT02_SACRED_FULL_SCRIPT_v1.1.md`，依 `SC01`～`SC06` 建立順序。
3. 以 `【CG 劇情承載區段開始｜CG-0202-XX｜SCXX】` 當換圖點；畫面保持直到下一個換圖點。**共 27 處，編號必須與 Manifest 一致**。
4. 用 `04_Codex/CHOICES_AND_FLAGS.json` 建立 8 組三選一無數值影響選項，全部就地收束。
5. 使用 `03_CG_Prompts/CG_MANIFEST.json` 及 `CG_SHOT_LIST.csv` 追蹤 CG；圖片目前均未生成，匯入程式前要有 placeholder fallback，不能宣稱完成圖片匯入。
6. 參考 `02_Characters/` 的阿維達、卡辛斯基兩張三視圖：前者候選新製，後者沿用上一包既有圖。

## 防止路線錯誤
- ACT02 反攻的是卡辛斯基的七領地，**不等於後續「是否增援艾維斯東線」**。
- **不得**在本幕寫入 `TAROT_ROUTE_LOCK`、`SHALIA_SACRIFICE` 或修改 Star/Chariot/Tower 的主要分歧。後續 EP09 主線仍保留此重大抉擇。
- 角色姓名、大小寫、現有旗標請優先使用專案既有 registry；新設定要標為 pending。

## 非協商既定內容
- 開場艾琳達與莎莉雅在東北塔談戰況；第六團防線牢固、第三團已準備夾擊，出兵後估一到兩週。
- 塔馬拉帶阿維達與家族、黨羽至東北塔；奧莉薇雅不公開翻舊帳，只以施恩者態度承諾「沒問題，我會幫妳報仇」。
- 莉姆斯在出兵前帶來卡巴岡德另一位倖存領主的消息。
- SC05 蒙太奇從將領戰死／遭不明人士暗殺，到最後守望一對一決鬥；最終由艾琳達斬殺卡辛斯基。
- SC06 阿維達與家族被轉介給教會；領地不承諾歸還；教會如何處理不予追蹤。

## 驗收
- 6 SC、27 CG marker、27 manifest entries、8 choice IDs、24 option labels。
- 每張 CG 對應正確 SC；所有圖目前均 `PROMPT_READY_IMAGE_PENDING`。
- 兩張角色參考 PNG 存在；ZIP 可讀且校驗通過。
