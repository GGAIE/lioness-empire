# ACT05 v1.0｜製作與資料一致性檢查

## 自動驗證結果

| 檢查項目 | 狀態 |
|---|---|
| Six SC | PASS |
| 20 flavor groups | PASS |
| 4 political groups | PASS |
| 24 shots referenced in script, exactly once | PASS |
| 24 unique prompt headers | PASS |
| 24 manifest records | PASS |
| 20*3 dialogue variants all text | PASS |
| NO residual placeholders | PASS |
| CG counts | PASS |
| 81 combos | PASS |
| political max 20 min -40 | PASS |
| unrest max 36 min -12 | PASS |
| Shalia/Tamara mutually exclusive | PASS |
| No CG image masquerading as prompts | PASS |
| 7 emblem SVG PNG pairs | PASS |
| image references exist | PASS |
| memorial no choice | PASS |

## 邊界與已知事項

- ACT02 資料確認阿維達的請求是替家族復仇，原文件其姓氏未定；本次「薩維恩」為新增候選，仍須與正式命名聖經整合。
- ACT04 v1.1 已提供第三人 SHALIA/TAMARA；ACT05 只讀，未重新派人。
- 原始 EP09 啟動包鎖定正式增援抉擇在幕間；本包沒有提前觸發。
- 24 CG 均為文字提示詞，不是已生成場景圖；七家紋章 SVG/PNG 只是可編輯識別輔助素材。
- 無法在此靜態包內直接驗證使用者實際 Codex 專案的現行 State Schema；導入時應做鍵名對應。
- 未預設固定捐款額、馬佛那家公墓具體座標、尼爾斯下落、卡拉接納維爾蒙的成功結果。
- 角色候選紋章是本次新增設計，不得聲稱以前已有核准原圖。

## 數值摘要

- 81 種四組三選一政治組合均已枚舉。
- 全 A = 政治 +20／動亂 +11；全 B = 政治 +2／動亂 −12；全 C = 政治 −40／動亂 +36。
- 零影響選項 F01–F20 共 60 條各自回應；嚴禁寫入任何好感、政治、動亂或永久路由旗標。
- ACT04 數值不重發；固定劇情與結果畫面不二次結算。
