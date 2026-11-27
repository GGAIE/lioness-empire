# Lioness Empire EP09 World ACT04 — Complete Story & CG Production Startup v1.0

**中文標題：**《母獅帝國》EP09 World ACT04〈卡茲米爾的秘密〉\
**包裝版本：** v1.0\
**包裝內容：**可編輯的完整繁體中文互動劇本、42 張英文 CG 個別提示詞、42 鏡 CSV/JSON 索引、30 道 Choice 資料、五關點數系統、四面事件旗標規格、QA、Codex 指令、赫碧與卡拉兩張真正人物設定 PNG。

## 快速目錄

- `01_STORY/ACT04_FULL_SCRIPT.md`：完整六 SC 劇本（包括四種 ACT03 開場與結果差分、所有對白、25 道無影響 A/B/C 對話、5 道計分選項）。
- `01_STORY/SCENE_SYNOPSIS.md`：六場景摘要，方便編劇審閱。
- `02_CHOICES/CHOICE_SCHEMA.json`、`CHOICE_INDEX.csv`：30 道選項資料（5 有效＋25 無影響）。
- `02_CHOICES/SCENE_BRANCH_MAP.md`：Mermaid 分支流程。
- `03_CG/CG01-42_ALL_EN_PROMPTS.md`：一次檢視 42 張獨立英文生圖提示詞。
- `03_CG/Individual/`：42 個獨立 prompt 檔，每個鏡號一個檔案，請勿四合一生圖。
- `03_CG/CG_MANIFEST.csv`、`CG_MANIFEST.json`：鏡號、SC、條件、角色、參考素材、圖片預期檔名。
- `04_CHARACTER_REFERENCES/HEBE_EP08_WORLD_ACT05_ORIGINAL.png`：赫碧 EP08 ACT05 World 原始核准角色圖。
- `04_CHARACTER_REFERENCES/KARA_KAZIMIR_CHARACTER_SHEET_v0.1.png`：卡拉本次生成的東洋女戰士三視圖（候選 v0.1）。
- `04_CHARACTER_REFERENCES/CHARACTER_CANON_AND_ASSETS.md`：角色美術一致性、命名與 Canon。
- `05_SYSTEM/`：政治分數、四取三里程碑、測試矩陣、可移植 pseudocode 與枚舉結果。
- `06_CODEX/CODEX_START.md`：可直接用於 Codex 接續 HTML5 視覺小說開發的指示。

## 內容清點

| 項目 | 數量 | 注意 |
|---|---:|---|
| 主場景 SC | 6 | 王都只有 SC01 與 SC06 |
| ACT03 條件開場 | 4 | 全部分支仍赴第九團領地 |
| 會影響 PS 的 Choice | 5 | +40 到 −50，SC05 一次結算 |
| 完全無影響 Choice | 25 | 75 個 A/B/C 台詞差分，不改 GameState |
| CG 英文提示詞 | 42 | 42 個檔案，且有合併閱讀版；非已生成 CG |
| 真正人物參考圖 | 2 | 赫碧原圖；卡拉候選三視圖 |
| 尼爾斯事件總旗標 | 4 | 至少 3 個成立才算大事件完成 |

## 應立即保持的一致性

1. 卡拉丁・德羅格位於王都南南東、距王都和卡巴剛得都遠，通常需要飛船長途往返。
2. 艾琳達在 ACT04 一定會自行到卡拉領地；奧莉薇雅是唯一可選人物。
3. 赫碧與塔瑪拉王都留守只需輕描淡寫，不發展權力背叛或奪權戲。
4. 尼爾斯不出場；家族舊紀錄只確認他大戰前曾以該名義投靠，現況未知。
5. 「卡拉曾除掉私生子」當場不詳談，返都由八卦王塔瑪拉揭露：那名**另一個**私生子策畫謀反，消息洩露後卡拉親自率軍鎮壓。
6. ACT04及格成功不等於尼爾斯已被找到，更不能等同完成四旗標總事件。

**注意：**本包沒有生成 42 張正式 CG，只有足以逐張生成的完整提示詞與兩張既存／本輪生成的角色參考圖片。
