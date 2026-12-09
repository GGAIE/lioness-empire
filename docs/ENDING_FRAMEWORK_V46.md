# 結局框架 v4.6 — 實裝／遷移／後續劇本接入

版本 MIEL2026.12.09 / 0.40.0-ending-framework-v4.6.reader-v1
來源：Lioness_Empire_Ending_Startup_v4.6.zip（2026-12-07）。
來源 ZIP SHA-256: a63a9f04d4171d613590b8722d713c93aff2287f2bde2bd192356b3a705769b7。
包內 14 項 SHA-256 全通過，原始 15 檔完整保存在 content/sources/endings/v4.6/（含 atlas 原圖、規格、CSV、65 向量）。不把參考圖當正式卡面或劇情 CG。

## 已接入與實際程式位置

| 規格 | 實際位置 | 目前行為 |
|---|---|---|
| 鎖定政治聯盟及塔羅路線 | GameState.politicalRoute / tarotRoute，campaign 同步；engine.ts applyEffects(reinforce)、positionAtScene | S=0 或不出征的純判定皆 Tower，保留 Sacred/World；現有幕間演出與歷史旗標不重寫。World S>0 現稿固定志願軍出征，尚無拒絕出征正文，未新增選項或直接替代劇情。 |
| 政治點數、動盪 | state.campaign.politicalPoints / unrest | 不用舊 politicalScore。既有扣點交易、clamp、章初費及 +160 回復原樣。 |
| 角色進度 | state.clear.{alinda,shalia,tamara,finley} | 舊權威 CLEAR 保留；A/T/F 缺席和 F7/F8 的純判定使用這些已存在的值。 |
| Game Over | engine.ts finalizePointSettlement/applySettlement；ENDINGS/GAME_OVER_RESOURCE_EXHAUSTED；App.tsx | 有效交易耗盡立即封存，黑場空資料只是内部狀態，不呈現任何舊 VI 對白，不登錄卡牌。回標題後終止自動存檔不可「繼續」，可讀較早存檔。封存後不能靠後續回復或章末加點復活。 |
| 高塔第二幕死亡牌 | EP10_TOWER_ACT02_C_SC03；EP10_TOWER_ACT02_BRANCH / _S / _F / _XIII_COMMITTED | S=F=0 已實裝分支 C 的既有正文和 CG 完全保留；實際讀完最後黑場、旗標成立後收藏 T01，XIII 死神；不添加角色死亡。Game Over 優先。 |
| 高塔第四幕流亡 | EP10_TOWER_ACT04_T_SNAPSHOT、_BRANCH/_ESCAPE_METHOD/_OTTEDAN_ARRIVED/_OTTEDAN_RECEIVER；towerExileCandidateV46 | T=0 且走 B 傳送；原 Sacred→T02、World→T03 的資格已接入，只在開發檢查顯示，不提前終止。最新 ACT05-B 正文明示接續 EP11（奧特丹後續），現有演出只確認談判破裂、緊急傳送及暫時安置，未確認 v4.6 所述傀儡政權的完整結果。保留原稿，需後續正式結局節點／銜接決議。 |
| 高塔復國／偏安 | campaign.eventParts、plan.events、randomActs.records；alindaEventEvidence | 啟用只讀證據檢查，分別列計畫事件全部成功及隨機事件成功。實際主線大量 CLEAR 透過固定劇情旗標／效果取得，計畫 eventParts 並未普遍填寫。權威事件完成總數與門檻保持 null。先前 ACT03 A CLEAR>=5 接應人演出保留，不冒充 EP11 復國條件。 |
| EP11 終局快照 | packages/narrative-core/ending-schema-v46.ts；ending-v46.ts captureEp11EndingSnapshot；engine.ts markRead | 只於實際 EP11 章末最後可見句、所有有效效果完成且未終止時保存 PS/UNREST/A/S/T/F、鎖定 route/origin、來源 scene ID；寫入一次，封存不再改值。Tower 必須真實 A 路徑並有作者為完成復國或偏安的 EP11 結尾指定 endingV46TowerOutcome，不使用臆造布林。無 EP11 正文，尚不產生真實快照。 |
| EP12 | SceneSchema、enterPlayerChapter、campaign.ts openingCost、settlement.ts | 免扣點已確認，拒絕任何有效選項、場景結算／旗標／入場效果；目前無正式 EP12 正文，入口不開。下一輪來稿需建立經核准的候選→實際結局場景綁定。 |
| 判定／待決 | ending-v46.ts previewEndingV46 與 assessFinalEndingV46 | 65 輸入純規格驗證，開發結果不寫進遊戲收藏。動亂 >90 的優先序、45/100 邊界、多重缺席、正史門檻不偽裝核准；不會 fallback 到舊結局。唯一正式結局目前是已實裝的 T01。 |
| 收藏／圖鑑 | Library.tsx；endingCatalogV46、collectedEndingIdsV46、completedEndingV46；App.tsx markRead effect | 22 張正位依 0–21 排序；未取得顯示無劇透文字卡背。條件判定使用 S/C/T ID 而非牌號；實際完成才收藏，讀檔重複完成不重計；自由閱讀不頒獎。沒有成品卡面就不虛構美術。 |
| 歷史資料 | content/endings/rules.json、legacy-v2-rules.json、原 VI scene | 完整保留 30 槽舊規則和文本，resolveEnding 只保留舊資料回歸測試用途；正式 App 和封面解鎖不再使用。 |

## 塔羅對應（依已核准規格）

| 0–21 | 牌位名 | ID | 暫名／已確認名 | 狀態 |
|---|---|---|---|---|
| 0 | 愚者 | T02 | 奧特丹的異鄉人 | 待正式提前結尾 |
| I | 魔術師 | C05 | 地脈之恩 | 待 EP12 |
| II | 女祭司 | S03 | 最後的聖母 | 待 EP12 |
| III | 女皇 | C06 | 黃金與魔法 | 待正文／規則核准 |
| IV | 皇帝 | S06 | 安度因女王 | 待正文／規則核准 |
| V | 教皇 | S01 | 被供奉的人 | 待 EP12 |
| VI | 戀人 | T03 | 政治家的第二人生 | 待正式提前結尾 |
| VII | 戰車 | S02 | 諸侯之王 | 待 EP12 |
| VIII | 力量 | C02 | 諸侯之王 | 獨立 ID，待 EP12 |
| IX | 隱者 | S09 | 神所遺棄之人 | 待優先序／正文 |
| X | 命運之輪 | C08 | 無家可歸的女王 | 待優先序／正文 |
| XI | 正義 | S08 | 獅王編年史 | 正史門檻待定，不能解鎖 |
| XII | 吊人 | C03 | 王冠之下 | 待 EP12 |
| XIII | 死神 | T01 | 王國的最後一天 | 已綁定原 ACT02-C 完成事件 |
| XIV | 節制 | T04 | 南方的王冠 | 待 EP11 偏安完成、EP12 |
| XV | 惡魔 | C01 | 權力的鴆毒 | 待 EP12 |
| XVI | 高塔 | S04 | 遺落的王冠 | 待 EP12 |
| XVII | 星星 | S05 | 必要之惡 | 待 EP12 |
| XVIII | 月亮 | C04 | 理性之國 | 待 EP12 |
| XIX | 太陽 | S07 | 母獅的時代 | 待正文／規則核准 |
| XX | 審判 | T05 | 母獅歸來 | 待 EP11 復國完成、EP12 |
| XXI | 世界 | C07 | 世界理論 | 待正文／規則核准 |

## 遷移與回退

- 既有 GameState schemaVersion 2 保持。新增可選的 endingSnapshotV46 欄位，舊存檔無需填寫。載入資料不修改原檔；仍採現有備份確認流程。舊耗盡存檔依精確的 ENDING-VI-TREATY 或已封存耗盡旗標轉新 Game Over 狀態，不改舊文本或舊歷史。
- 原 Meta.endings string[] 保持，新增收藏直接使用 T01 等穩定 ID；顯示時以舊 ARCANA_13 的已知 ACT02 實際結局映射 T01，不改寫既有收藏欄位。ARCANA_06 永不映射 T03，舊收藏留歷史紀錄且不計入 22 張；其他舊結局亦不按序號推算。既有 CG、封面完成路線、已讀、選擇及分數完全保留。
- 未生成 EP12 場景、未造假新 CG、未自行核定的門檻。若剩餘劇情製作時需變更優先序，先在純規則層驗證後，以明確可播放綁定開放。
- scripts/import-ending-v46.py 可在重匯入舊故事包後重建資料標記；原 ACT05 匯入器會在來源存在時自動保留較新的結局框架。已有版本不會因重套本框架被降版。

## 驗證／發布

- ZIP 14 SHA 項校驗通過；原圖鑑原檔保留。
- 65 規格向量全部匹配（包括尚未核准的開發測試結果）；22 個配對、0–21 一對一、所有正位。
- TypeScript 型別檢查、正式劇情靜態結構與說話者稽核通過。53 個單元測試檔、388 個測試全通過。
- 與更新前 Git HEAD 的全部正式章節 JSON 比較：原有場景完全相同，包括舊 VI 六段原稿。只新增一筆不播放的 Game Over 標記。2105 個 Web 發布素材 SHA-256 全數一致。
- 發布目錄 2129 檔，927194030 bytes；ZIP 2131 檔、927609484 bytes、CRC 通過、根 index.html 正確。SHA-256: 9cf7fe743e56de48238688cbe81767759ddaa0dce7219f8c45a2fa9628a2862f。
- 預覽已回應 0.40.0-ending-framework-v4.6.reader-v1。本機更新，未推送 GitHub。
- 已知全狀態圖探索的既有 EP09_ACT04_SC03_W_F10_COMMON 條件死路提醒未修改，超出本結局框架範圍。

- 網頁最終驗收：桌面 Chrome、Android、iPhone 共 36 個 Pages 測試全數通過（直接 Game Over、舊存檔續讀、T01 完成收藏／重載、隨機事件、EP09、EP10 三線續讀、自由閱讀隔離）。已查看桌面及手機圖鑑截圖。
