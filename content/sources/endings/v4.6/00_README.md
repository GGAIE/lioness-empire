# 《母獅帝國》第一部｜結局重構啟動包 v4.6
日期：2026-12-07。用途：交給 Codex／劇情開發對話作為新版結局設計基線；不是已合併的遊戲更新。

**權限**：本次對話使用者明示決議優先。舊結局規劃停用為判定依據，不刪除歷史檔案或核准正文；不因本包而推定所有提案獲核准。

| 檔案 | 用途 |
|---|---|
| 01_ENDING_RULES_ZH.md | 最新章節、數值、優先序、例外及待決項目 |
| 02_ENDING_STORY_ZH.md | 22 個候選結局的故事走向與演出草案 |
| ending_contract.json | 機器可讀的規格，非現有程式 API |
| ending_manifest.csv | 結局索引、名稱、品質、條件與狀態 |
| 03_CODEX_START.md | Codex 接手指令與實作順序 |
| 04_QA.md | 驗收、版本遷移及測試說明 |
| resolver_test_vectors.json | 規格測試向量（包含待決邊界） |
| 05_CG_PLANNING_ZH.md | 結局美術需求與候選鏡頭，不是核准生圖批次 |
| 06_DECISIONS_AND_SOURCES.md | 決議來源、衝突與保留項目 |
| 07_ARCANA_MAPPING_ZH.md | 22 張大阿爾克納對應表、配對理由與接入規則 |
| arcana_manifest.csv | 依 0–21 排序的獨立卡牌索引 |
| art/LE_22_Major_Arcana_Ending_Atlas.png | 已生成的圖鑑參考圖（1055×1491） |
| VALIDATION_REPORT.md | 本包校驗結果（非遊戲實測） |
| SHA256SUMS.txt | 包內檔案完整性 |

候選 22 個：Star 9、World 8、Tower 5；其中 13 壞、5 普通（含 2 逆轉）、3 好、1 正史。為配合大阿爾克納 22 張正位，A=0 兩路線及奧特丹兩版本保留獨立候選 ID；22 張牌位配對已確認，實際收藏欄位及遷移待查。多重缺席尚未新增 ID，Game Over 不列入。

狀態詞：CONFIRMED = 使用者明示規則／故事方向；DRAFT = 助手提案；TBD = 尚未決定；SOURCE_REQUIRED = 須取得既有核准內容。名稱除使用者確認者外一律暫名；本包包含已生成的結局總覽圖鑑，但沒有正式完整對白、成品劇情 CG、22 張獨立卡面或可直接覆蓋的工程程式。
