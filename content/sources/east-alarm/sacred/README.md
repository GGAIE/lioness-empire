# Lioness Empire｜Sacred EP09 Interlude〈東線告急〉完整製作啟動包 v1.1

**本次修正**：依使用者最新決議，**人物設計參考僅保留使用者上傳的米椰爾三視圖一張**。其餘所有角色三視圖／設計圖已實際從 ZIP 排除。對應的中英文 CG 提示詞與機讀 CG manifest 已同步修改，不再指向其他人物三視圖。

**劇情定位**：EP09 ACT05 完結、封緘軍報抵達之後的 Sacred 專屬幕間；EP10 ACT01 承接，**EP10 ACT02 才正式鎖定 STAR／TOWER**。

## 包內檔案

| 路徑 | 內容 |
|---|---|
| `01_Script/INTERLUDE_SACRED_FULL_SCRIPT.md` | **5 ACT／10 SC** 完整劇本、15 組三選一無影響對話、唯一主要救援決策 |
| `02_Character_References/MIYER_TURNAROUND_USER_APPROVED_v1.1.jpg` | **唯一人物參考圖**：使用者提供的米椰爾正／側／背面與表情、服裝細節，1536×1024；原圖未修改 |
| `02_Character_References/CHARACTER_REFERENCE_INDEX.md` | 米椰爾詳細外觀鎖、圖像使用規範；明確註明其他人物無隨附設計圖 |
| `03_CG_Prompts/CG_PROMPTS_28_EN_ZH.md` | **28 組獨立 CG** 的繁中構圖及英文製作提示詞，只有米椰爾的鏡頭指向這張角色圖 |
| `04_Codex/` | `CHOICES_AND_FLAGS.json`、`SCENE_INDEX.json`、`CG_ASSET_MANIFEST.json/.csv`、`EP10_ROUTE_HANDOFF.md` |
| `05_QA/` | 驗證報告與整合測試情境 |
| `06_Original_Source_Refs/` | 企劃與設定來源對照 |
| `00_Governance/CHANGELOG_v1.1.md` | 此次重新打包的差異及圖像驗證結果 |

## 劇情與實作約束（保留既有正式決議）

1. 聖光會不提供追加軍事支援，既有七領地救濟／治理工作仍持續。
2. 卡辛斯基戰後，第二與第六騎士團及王都部隊無法及時組成東線救援軍；有名冊兵力不代表能立即出戰。
3. 第三團領地位於東線戰場東北方。若 `SHALIA_CLEAR>=1`，莎莉雅會自行說明可由領地直接出兵；奧莉薇雅可同意或要求留守防禦。這不是強制軍令。
4. `SHALIA_CLEAR=0` 時，莎莉雅只分析當前局勢，不請纓也不拒絕；不出現 R01 救援選擇，記錄 `EAST_RESCUE=NO_OFFER`。
5. 全幕**政治點數、動亂值、角色 CLEAR 加減皆為 0**；15 組風格對話無影響。唯一重大選擇只記錄 `EAST_RESCUE`。
6. ACT04 寫入 `EAST_RESCUE=DISPATCHED/HELD/NO_OFFER`。**不得在幕間鎖定 STAR/TOWER**；EP10 ACT02 才正式讀取狀態並寫入路線。
7. 出兵後芬利分析新體制使艾維斯歸來也無法輕易推翻王國重構，但體制仍可能反過來架空奧莉薇雅；未出兵則警告莫里森龍女帝。
8. 幕間不提前確認東線崩潰、艾維斯死亡或莎莉雅戰死；Tower 後續自主攔截依 EP10 規劃進行。

## Codex 導入順序

1. 先讀本 README、`02_Character_References/CHARACTER_REFERENCE_INDEX.md`、`06_Original_Source_Refs/SOURCE_MAP.md`。
2. 依 `04_Codex/SCENE_INDEX.json`／完整劇本建立 5 ACT 10 SC；保持各選項回覆與合流位置。
3. 讀取既有 `SHALIA_CLEAR`，顯示／跳過 R01；所有 F01–F15 不變更數值或持久旗標。
4. 實作 `EAST_RESCUE` 寫入與 EP10 ACT02 路由，禁止提早鎖 Tarot。
5. 依 `04_Codex/CG_ASSET_MANIFEST.json` 產生 CG：**只有含 `MIYER` 的鏡頭使用唯一附圖**，其他角色僅讀外部已核定設定與劇情文字鎖。
6. 執行 `05_QA/TEST_CASES.md`；不把三視設計圖誤用作劇情 CG。

**語言**：繁體中文／台灣自然口語，CG 描述另附英文。  
**CG 規格**：2D 日本動畫風格，16:9／1920×1080，**一鏡一圖**；本包只有製作提示詞，**尚未生成 28 張正式 CG**。
