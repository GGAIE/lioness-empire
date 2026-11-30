# QA 驗證報告 v1.1

- 五幕：5；場景：10。
- 無影響對話：每次遊玩 15 組；製作定義 18 個分支對話組（F13–F15 各有 S/T 兩種版本），每組 3 選項，且每項已有獨立回應。
- 有效主線選項：R01 唯一 1 組；只對 `SHALIA_CLEAR>=1` 顯示。
- 政治點數、動亂值、全部角色 CLEAR：全幕變化量均為 0。
- CG：腳本引用 28 個鏡號，manifest 28 個，逐一匹配。
- 人物三視：**僅 1 張使用者指定的米椰爾 JPG 原圖**（1536×1024）；其他角色 PNG/SVG 全部排除。已核對輸入與包內檔案的 SHA-256 相同。
- 路線：幕間只寫 `EAST_RESCUE`；在 `EP10 ACT02` 才正式寫 STAR/TOWER。
- `SHALIA_CLEAR=0`：無 R01，莎莉雅不出兵也不明確拒絕。

## 路由驗證

- CLEAR=0, choice=None, decision=NO_OFFER, EP10 ACT02=TOWER, delta=0
- CLEAR=1, choice=A, decision=DISPATCHED, EP10 ACT02=STAR, delta=0
- CLEAR=1, choice=B, decision=HELD, EP10 ACT02=TOWER, delta=0
- CLEAR=6, choice=A, decision=DISPATCHED, EP10 ACT02=STAR, delta=0
- CLEAR=6, choice=B, decision=HELD, EP10 ACT02=TOWER, delta=0

## 製作層提醒

- CG 提示詞已齊，但 **28 張正式 CG 尚未出圖**。
- **不再提供 FINLEY / SHALIA / TAMARA / ALINDA / AIVIS / OLIVIA 的人物圖**；這些角色仍依外部既有專案立繪及文檔設定製作。
- 本 QA 驗證套件內容一致性；並未實際接入使用者的 Codex 引擎、執行整合測試。

## 人物參考使用防呆（v1.1）

- CG-I-05 和 CG-I-06 的 `reference_image` 指向米椰爾上傳三視圖；其他 CG 無 `reference_image` 欄位。
- 中英 CG 提示詞及 manifest 均移除「使用附帶塔馬拉三視圖」等舊敘述。
- 米椰爾外觀鎖已細化為金色低位編髮盤髻、背後金色太陽髮飾、藍白金高領禮服及書袋。
