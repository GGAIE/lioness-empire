# 《母獅帝國》生活感與人物演出優化 v2.0｜實作驗收報告

日期：2026-12-02（UTC+8）  
基準：`fb81897`（`act1 10`），劇情版本 `0.32.0-ep10-star-act01.reader-v1`。開始工作前 Git 工作樹乾淨。  
來源：`Lioness_Empire_Lifestyle_Patch_v2.0.zip` 的五份說明，全部已閱讀；實裝劇本及 CG 優先。

## 1. 實作結果

已將 **283 段**原本存在的文字改為較自然、符合人物及情境的繁體中文。其中對白 230、心聲 1、旁白 52，涵蓋 251 個實際節點、229 個邏輯場景群組。原劇本、翻譯／名稱正規化、原有精確修訂以及開發入口均保持原本機制。以兩份既有 reader 精確替換清單實作，逐一對照 sceneId、segmentId、原文及本次修訂，不使用全域替換。原始劇本 JSON 與原始來源一律不覆寫。

- 減少反覆的公文語句、抽象行政措辭與制式轉折；在不遺漏資訊的前提下拆句、改用自然口語、使行政過程更貼近人物當下的處境。
- 芬利保留謹慎與精確，奧莉薇雅保留決策與私人關心，塔瑪拉的語氣較直接，莎莉雅優先關心實際人員處境，艾拉保留研究者的實務負擔，艾琳達保持軍事與責任界線。
- 不新增道具、人生史、肢體動作、出場人物、互動回合、分支或 CG。正式儀式、法統、數值、政治承諾、原話證據及莊重段落採保守處理。

## 2. 涵蓋範圍與場景統計

掃描全部非 Demo 2,733 個節點、17,178 個文字段、1,707 個選項（含既有角色事件、對話趣味選項的分支結果、共同節點、幕間與已實作結局）。以章、路線、幕、sceneNumber、原始場名合併分支節點計算邏輯 SC 群組，合計 408 群。依行政／重複句型、人物語氣與段落類型篩選候選，再跨章檢視候選及代表重點場景上下文、分批改寫。以下「未改」是原文合適、低風險保留或未選中候選的合計；**未逐一通讀全部 17,178 段，未改欄不能一概標為已確認 KEEP**。未作修改不等於劇本不存在。

| 章節 | 路線 | 掃描 SC 群 | 修改 SC 群 | 未改 SC 群 | 實際節點（修改／全部） | 改寫段數 |
|---|---|---:|---:|---:|---:|---:|
| PROLOGUE | COMMON | 8 | 0 | 8 | 0 / 8 | 0 |
| EP01 | COMMON | 25 | 17 | 8 | 18 / 81 | 24 |
| EP02 | COMMON | 25 | 16 | 9 | 17 / 124 | 19 |
| EP03 | COMMON | 25 | 11 | 14 | 12 / 105 | 13 |
| EP04 | COMMON | 27 | 19 | 8 | 19 / 100 | 28 |
| EP05 | COMMON | 25 | 17 | 8 | 19 / 104 | 20 |
| EP06 | COMMON | 34 | 22 | 12 | 23 / 189 | 24 |
| EP07 | SACRED+WORLD | 2 | 0 | 2 | 0 / 2 | 0 |
| EP07 | SACRED | 33 | 22 | 11 | 26 / 228 | 28 |
| EP07 | WORLD | 33 | 23 | 10 | 27 / 245 | 27 |
| EP08 | SACRED | 25 | 17 | 8 | 21 / 283 | 23 |
| EP08 | WORLD | 28 | 13 | 15 | 15 / 286 | 18 |
| EP09 | SACRED | 48 | 26 | 22 | 28 / 371 | 28 |
| EP09 | WORLD | 36 | 12 | 24 | 12 / 372 | 14 |
| EP_INTERLUDE_EAST_ALARM | SACRED | 10 | 6 | 4 | 6 / 87 | 6 |
| EP_INTERLUDE_EAST_ALARM | WORLD | 10 | 4 | 6 | 4 / 98 | 4 |
| EP10 | CHARIOT | 6 | 3 | 3 | 3 / 26 | 3 |
| EP10 | STAR | 7 | 1 | 6 | 1 / 23 | 4 |
| ENDINGS | COMMON | 1 | 0 | 1 | 0 / 1 | 0 |
| **合計（不含 Demo）** |  | **408** | **229** | **179** | **251 / 2733** | **283** |

EP06 包含現有 ACT06 幕間；東方警報幕間為獨立章節。EP07 的兩個共用入口保留原樣。EP10 戰車與星星線只涵蓋已實作的 ACT01。Tower、EP11/12 尚無可讀正文。

## 3. 真實改寫前後對照

### `EP01_ACT03_SC03/L008`（FINLEY）

**原文：** 「至少現在不能直接拿這些摘要下結論。它們不是同一種資料，也不是同一時間的完整紀錄。」

**修改後：** 「先別急著下結論。這幾份摘要的種類不同，也不在同一個時間點，資料還都不完整。」

### `EP01_ACT03_SC02_C/L004`（OLIVIA）

**原文：** 「我不是要責備你。只是下一次，如果事情關係到家人的健康，請不要讓我只剩猜測。」

**修改後：** 「我沒有怪你的意思。只是下次碰到家人健康的事，請別再讓我一路猜著。」

### `EP06_ACT04_SC02_FLAVOR_03_B/L002`（SHALIA）

**原文：** 「不只是人數。我得知道哪些人需要藥、哪些人能繼續上路、哪些人無法離開。」

**修改後：** 「先別只算人頭。我得知道哪些人缺藥，誰還能繼續走，誰已經走不了了。」

### `EP04_ACT03_SC01/L027`（ELLA）

**原文：** 「若只是旁人來看，會以為皇家學院與奧特丹學會都在做研究。可實際上，我們每天面對的第一個問題，不一定是研究，而是怎麼讓研究能繼續。」

**修改後：** 「外人看皇家學院和我們奧特丹學會，還不都在做研究？可每天第一個讓我們頭痛的問題，有時候根本不是怎麼研究，是怎麼撐著把研究做下去。」

### `EP01_ACT04_SC02/L001`（旁白）

**原文：** 桌上分別放著接待行程、往來信函、內廷協調資料與轉呈清單。奧莉薇雅翻開最上方文件，注意到這些東西看似同屬「請王女協助」，卻沒有清楚寫明要求她做的究竟是哪種工作。

**修改後：** 桌上有接待行程、往來信函、內廷協調資料與轉呈清單。奧莉薇雅翻開最上面的一份，每件事看起來都在『請王女協助』，可到底要她做什麼，倒沒有寫清楚。

## 4. 結構、資產與存檔

| 檢查 | 結果 |
|---|---|
| 深層結構比對 | PASS — 將修改前完整 reader story 複製，僅按 283 個精確 ID 替換文字，與修改後完整物件比較完全相同。包括 manifest、角色索引、場景與分段順序、speaker/POV/標記、條件、CG/BGM/SFX、計分、選項文字／效果／目標、資產映射、章末、黑畫面、旗標、結局與規劃等欄位。 |
| Reader 連續載入 | PASS — 再次套用文字補丁，結果深層完全相同；原劇本不需遷移。 |
| 基礎劇本驗證、說話者稽核 | PASS — `validateStory`、`auditSpeakers` 無錯誤。 |
| 既有閱讀存檔 | PASS — Playwright 實際匯入進度，原場景、段落、政治點數 73、動盪值 41、CG 正常；另外自由閱讀的 Sacred／World／Star 切換與回到原主線進度驗證成功。 |
| 既有回顧文字 | PASS（原始精確原文）— 98 則原始旁白回顧遷移與原保存物件不被改寫通過驗證。依舊有函式，非精確匹配、使用者自訂回顧保留。例如此次 15 段旁白若舊存檔僅存名稱已正規化後的不同字串，舊回顧可能保持原文，但目前閱讀畫面、段落定位與選擇不受影響。本次未修改存檔程式。 |
| GitHub Pages 劇本 | PASS — 11 個輸出章節依基準發布 JSON 逐欄深層比較，只允許本次 283 個 `text` 改動；dist 和開發 public 資料也同步。 |

### CG 檔案驗證

獨立對原始 artwork 及三份發行/開發 CG 拷貝，包含未使用的圖片及封面，以相對路徑、大小與 SHA-256 逐檔比較。未進行縮放、編碼轉換、重新生成或移動。四份目錄中的拷貝分開計數，不代表有這麼多獨立 CG。

| 位置 | 修改前 | 修改後 | 新增／刪除／更名 | SHA-256 不同 |
|---|---:|---:|---:|---:|
| assets | 1,699 | 1,699 | 0 | 0 |
| apps/web-vn/public/assets | 1,699 | 1,699 | 0 | 0 |
| dist/assets | 1,699 | 1,699 | 0 | 0 |
| github-pages/assets | 1,687 | 1,687 | 0 | 0 |
| **共** | **6,784** | **6,784** | **0** | **0** |

上傳包內 1,687 個對應圖片亦逐檔驗證 SHA-256 相同；入口 index 指向存在的 JS。來源與同一發行目錄之間的原有圖片數差無變化。

### CG 畫面語意驗證

以原始 CG 依當前文字段落對應映射製作不入 repo 的接觸表，實際查閱了 **50 張圖的縮圖（涵蓋 52 段修訂旁白）**，核對在場人物、場域、明顯姿勢、道具與改寫中的既有可見動作。未另外改動圖片或 CG 錨點；其餘 231 段為對白／心聲的用語調整，沒有新增可見表演。

限制：未檢視全尺寸原圖細節、各路線每種條件下的每個對白畫面。這些屬 `IMAGE_UNVERIFIED`，不是畫面語義全面通過。下列完整節點清單用 CG ID 標記實際看過縮圖的旁白，未標記者為依原著保守改措辭，未逐圖驗證。

## 5. 測試與輸出

- PASS：TypeScript `tsc --noEmit`。
- 原始 Vitest 全套第一次執行為 341/345；兩個失敗為 EP07 第四幕、東方警報的分線文字固定語句，已把「查閱和轉交都留了痕」、「必須逐一確認」保留在潤飾後文字中，重新執行原測試兩章共 6 項全通過。
- 另兩個失敗是舊版 reader 測試寫死旁白/回顧筆數（47、46；對白固定 101 亦會不符新版）。正式測試不改。使用隔離暫時副本，僅按本次實際新增清單改預期計數（99、98、332），原判斷邏輯不動，3 項通過。共 9 項針對性複驗通過。完整新版計數全套複驗（略過原固定舊數字檔、納入僅調整預期筆數的臨時副本）：45 個測試檔、345/345 項 PASS。臨時副本僅供驗證，未保留於 repo。
- PASS：Vite 本機與 Pages 產物重新編譯（不清空輸出資料夾、不複製 public CG）。保留原始應用程式與舊發行版本文字，根目錄與 Pages 入口指向新版 JS。
- PASS：最終 Pages 產物 Playwright 桌面、Pixel 7、iPhone 13，各 4 項，共 12/12（新修訂旁白與對白、真實 CG 載入、匯入存檔，自由閱讀路線切換及恢復原進度、Star 直達等）。各裝置從序幕到所有已實作分線結局的全流程逐頁遊玩仍為 `NOT_RUN`。
- PASS：重新輸出根目錄含 index.html 的 `母獅帝國_GitHubPages_上傳包.zip`，內容雜湊驗證通過（966,035,358 bytes）。本地預覽 `http://127.0.0.1:4175/` HTTP 200 並回傳新版文字。
- 既有套件發出 Vite chunk 大小與 Rollup annotation 的非阻斷警告，未改建構設定。未提交 Git、未 push、未部署遠端。

## 6. 保留、限制與待作者確認項

- `KEEP / 保守保留`：序幕八個節點及既有結局 `ENDING-VI-TREATY`「被寫回條約」未改，保持莊重及原情緒。早期文件有 read_only/map_only/structure_locked 的歷史描述，實際載入的各章目前為 DRAFT_AVAILABLE；沒有將歷史版本鎖定視為自動解除，也未修改原稿或來源。現行擬稿中未找到能明確逐段列為仍鎖定的正文，本報告不假稱有 SKIP_LOCKED 結果。特別保留舊版歷史稿件、已明示語意需要完整引用的法律、誓詞或證據段落。
- `SOURCE_REQUIRED`：塔線、EP10 後續幕、EP11、EP12 缺已實作正文；不擅自新增劇情。
- Demo 8 個節點屬 DEMO_ONLY 非正式遊戲內容，全部排除。
- `PREEXISTING`：東方警報 `EP_INTERLUDE_EAST_ALARM_ACT01_SC02_W/L006` 原本就出現「World 線這幾年建立」的世界線名稱。此次不改非選定範圍，保留原文並單列。
- `IMAGE_UNVERIFIED / NOT_RUN`：見上方，所有未實際逐圖、逐段深讀的部分不視為完全驗收。若使用者另行指定更嚴格鎖定的有效段落或希望接續逐場深度導演，可由精確替換清單定位，不需變更原著。

## 7. 實際修改檔案

- `content/reader/dialogue-polish-v1.5.json`：新增 231 條（230 個對白、1 個心聲）。
- `content/reader/immersive-text-v1.json`：新增 52 條旁白。
- `github-pages/content/episodes/{ep01,...,ep10,east-alarm}/chapter.json`：實際發布文字同步。
- `github-pages/index.html`、根 `index.html`、新版 `github-pages/assets/index-z8W5aEv_.js`：必要的產物重編譯；保留既有 CG 與既有 bundle，舊 bundle 無新入口引用。
- 未追蹤的本機 dist、開發 public 內容與上傳包為同版生成品。獨立報告為本文件，未改原始劇本、引擎、UI、選項、測試或美術。

## 8. 完整修改節點明細

以下 251 個節點列出 **所有**實際修訂 segmentId；括號中的 CG ID 為已核對縮圖的旁白。未標 CG 的對白與心聲依原文保守改寫，不代表逐圖通過。

### EP01 · COMMON

- `EP01_ACT01_SC01`：L018
- `EP01_ACT01_SC04`：L016（旁白／CG EP01-ACT01-CG04-02）, L023
- `EP01_ACT02_SC02`：L025
- `EP01_ACT02_SC03_A`：L006
- `EP01_ACT02_SC04`：L009（旁白／CG EP01-ACT02-CG04-02）
- `EP01_ACT02_SC05`：L013（旁白／CG EP01-ACT02-CG05-02）
- `EP01_ACT03_SC02_C`：L004
- `EP01_ACT03_SC02_COMMON`：L003
- `EP01_ACT03_SC03`：L008, L012（旁白／CG EP01-ACT03-CG03-02）
- `EP01_ACT03_SC04_A`：L003
- `EP01_ACT03_SC05`：L006（旁白／CG EP01-ACT03-CG05-02）, L010
- `EP01_ACT04_SC02`：L001（旁白／CG EP01-ACT04-CG02-01）, L002, L006（旁白／CG EP01-ACT04-CG02-02）, L007
- `EP01_ACT04_SC03`：L007
- `EP01_ACT04_SC05`：L009
- `EP01_ACT05_SC01`：L026
- `EP01_ACT05_SC02_C`：L003
- `EP01_ACT05_SC04`：L028（旁白／CG EP01-ACT05-CG04-02）
- `EP01_ACT05_SC05_A`：L002

### EP02 · COMMON

- `EP02_ACT01_SC02`：L024
- `EP02_ACT01_SC03`：L026（旁白／CG EP02-ACT01-CG03-03）
- `EP02_ACT01_SC04`：L022
- `EP02_ACT01_SC04_COMMON`：L002（旁白／CG EP02-ACT01-CG04-04）
- `EP02_ACT02_SC01`：L027
- `EP02_ACT02_SC02`：L010
- `EP02_ACT02_SC03`：L005
- `EP02_ACT02_SC05`：L005, L027
- `EP02_ACT03_SC01_B`：L002
- `EP02_ACT03_SC03`：L003, L013（旁白／CG EP02-ACT03-CG03-02）
- `EP02_ACT03_SC04_A`：L002
- `EP02_ACT04_SC01_B`：L002
- `EP02_ACT04_SC02`：L021
- `EP02_ACT04_SC04`：L034
- `EP02_ACT04_SC05`：L009
- `EP02_ACT05_SC04_COMMON`：L018（旁白／CG EP02-ACT05-CG04-19）
- `EP02_ACT05_SC05_COMMON`：L001（旁白／CG EP02-ACT05-CG05-25）

### EP03 · COMMON

- `EP03_ACT01_SC02`：L010
- `EP03_ACT01_SC02_B`：L001
- `EP03_ACT02_SC01_A`：L001
- `EP03_ACT02_SC04`：L019
- `EP03_ACT03_SC01`：L017, L038
- `EP03_ACT03_SC04`：L038
- `EP03_ACT04_SC02_CH02_COMMON`：L022
- `EP03_ACT04_SC03_CH01_COMMON`：L013（旁白／CG EP03-ACT04-CG12）
- `EP03_ACT04_SC05`：L021
- `EP03_ACT05_SC03`：L031
- `EP03_ACT05_SC04_CH02_COMMON_C`：L005
- `EP03_ACT05_SC05_C`：L003

### EP04 · COMMON

- `EP04_ACT01_SC01`：L007
- `EP04_ACT01_SC03`：L013, L021
- `EP04_ACT01_SC04`：L008
- `EP04_ACT02_SC02`：L003, L010（旁白／CG EP04-ACT02-CG02-03）
- `EP04_ACT02_SC03`：L006
- `EP04_ACT02_SC04`：L008
- `EP04_ACT02_SC05_COMMON`：L008（旁白／CG EP04-ACT02-CG05-04）
- `EP04_ACT02_SC06`：L014（旁白／CG EP04-ACT02-CG06-03）
- `EP04_ACT03_SC01`：L002（旁白／CG EP04-ACT03-CG01）, L004, L012, L016, L021（旁白／CG EP04-ACT03-CG03）, L022（旁白／CG EP04-ACT03-CG03）, L027
- `EP04_ACT03_SC02`：L013
- `EP04_ACT03_SC04`：L019（旁白／CG EP04-ACT03-CG17）, L031
- `EP04_ACT03_SC05`：L006
- `EP04_ACT04_SC01`：L008
- `EP04_ACT04_SC04`：L015
- `EP04_ACT05_SC01`：L013
- `EP04_ACT05_SC02_2`：L002
- `EP04_ACT05_SC03`：L004
- `EP04_ACT05_SC04`：L014
- `EP04_ACT05_SC05`：L006

### EP05 · COMMON

- `EP05_ACT01_SC01`：L025（旁白／CG EP05-ACT01-CG04）
- `EP05_ACT01_SC02_C1_A`：L005（旁白／CG EP05-ACT01-CG07）
- `EP05_ACT01_SC04`：L008（旁白／CG EP05-ACT01-CG13）
- `EP05_ACT01_SC05_C1_B`：L002
- `EP05_ACT02_SC01`：L006
- `EP05_ACT02_SC02`：L007
- `EP05_ACT02_SC02_C1_COMMON`：L020
- `EP05_ACT02_SC03`：L002
- `EP05_ACT02_SC05`：L012（旁白／CG EP05-ACT02-CG16）, L014
- `EP05_ACT03_SC02_C2_COMMON`：L016
- `EP05_ACT03_SC04`：L011
- `EP05_ACT03_SC04_C2_A`：L005
- `EP05_ACT03_SC05`：L027
- `EP05_ACT04_SC02_C1_COMMON`：L008
- `EP05_ACT04_SC05`：L040
- `EP05_ACT05_SC01`：L022
- `EP05_ACT05_SC02`：L013
- `EP05_ACT05_SC04_ACCEPT`：L001
- `EP05_ACT05_SC05`：L043

### EP06 · COMMON

- `EP06_ACT01_SC02`：L023, L035
- `EP06_ACT01_SC04`：L015
- `EP06_ACT02_SC03`：L011
- `EP06_ACT02_SC04_COMMON`：L009
- `EP06_ACT02_SC05`：L086
- `EP06_ACT03_SC02_FLAVOR_04_A`：L002
- `EP06_ACT03_SC03_A`：L012
- `EP06_ACT03_SC04_A`：L002
- `EP06_ACT03_SC04_B`：L020
- `EP06_ACT03_SC04_FLAVOR_06C_COMMON`：L008
- `EP06_ACT04_SC01_FLAVOR_01_A`：L002
- `EP06_ACT04_SC02_FLAVOR_03_B`：L002
- `EP06_ACT04_SC04_AGREEMENT_A`：L002
- `EP06_ACT04_SC05_FLAVOR_10_COMMON`：L004
- `EP06_ACT05_SC01_FLAVOR_01_B`：L003
- `EP06_ACT05_SC03_FLAVOR_05_B`：L002
- `EP06_ACT05_SC04`：L018
- `EP06_ACT06_SC02_FLAVOR_02_COMMON`：L015
- `EP06_ACT06_SC03`：L015
- `EP06_ACT06_SC04`：L005
- `EP06_ACT06_SC05`：L014
- `EP06_ACT06_SC06`：L007
- `EP06_ACT06_SC06_FLAVOR_08_COMMON`：L017

### EP07 · SACRED

- `EP07_ACT01_SC01_S`：L002, L004
- `EP07_ACT01_SC01_S_FLAVOR_01_S_COMMON`：L003
- `EP07_ACT01_SC02_S_FLAVOR_02_COMMON`：L001（旁白／CG EP07-ACT01-C03）
- `EP07_ACT01_SC03_S_S-C`：L002
- `EP07_ACT01_SC04_S_FLAVOR_05_COMMON`：L007
- `EP07_ACT01_SC05_S_FLAVOR_06_COMMON`：L007
- `EP07_ACT01_SC05_S_FLAVOR_07_COMMON`：L003
- `EP07_ACT02_SC01_S_SC01_S_01_COMMON`：L003
- `EP07_ACT02_SC02_S_PROTECTED`：L007
- `EP07_ACT02_SC03_S_ACCURATE`：L010
- `EP07_ACT02_SC03_S_SC03_01_COMMON`：L005
- `EP07_ACT02_SC05_S`：L003
- `EP07_ACT03_SC02_S`：L006
- `EP07_ACT03_SC04_S_C06_COMMON`：L007
- `EP07_ACT03_SC05_S`：L006
- `EP07_ACT03_SC06_S`：L006
- `EP07_ACT03_SC06_S_C08_COMMON`：L002（旁白／CG EP07-ACT03-SACRED-26）
- `EP07_ACT03_SC07_S`：L004
- `EP07_ACT03_SC09_S`：L010
- `EP07_ACT04_SC01_S`：L011
- `EP07_ACT04_SC08_S`：L004
- `EP07_ACT04_SC09_S`：L002
- `EP07_ACT05_SC01_S`：L006, L022
- `EP07_ACT05_SC02_S_N03_B`：L002
- `EP07_ACT05_SC03_S`：L004
- `EP07_ACT05_SC05_S`：L022

### EP07 · WORLD

- `EP07_ACT01_SC01_W`：L002
- `EP07_ACT01_SC01_W_FLAVOR_01_W_COMMON`：L001
- `EP07_ACT01_SC02_W_FLAVOR_02_COMMON`：L001（旁白／CG EP07-ACT01-C03）
- `EP07_ACT01_SC03_W`：L005
- `EP07_ACT01_SC04_W_FLAVOR_05_COMMON`：L007
- `EP07_ACT01_SC05_W_FLAVOR_06_COMMON`：L007
- `EP07_ACT01_SC05_W_FLAVOR_07_COMMON`：L003
- `EP07_ACT02_SC02_W_PROTECTED`：L007
- `EP07_ACT02_SC03_W_ACCURATE`：L010
- `EP07_ACT02_SC03_W_SC03_01_COMMON`：L005
- `EP07_ACT02_SC05_W`：L003
- `EP07_ACT02_SC05_W_SC05_02_A`：L002
- `EP07_ACT03_SC02_W`：L026
- `EP07_ACT03_SC03_W`：L003
- `EP07_ACT03_SC05_W`：L005
- `EP07_ACT03_SC06_W_W08_COMMON`：L002
- `EP07_ACT03_SC07_W`：L013
- `EP07_ACT04_SC01_W_N01_COMMON`：L001
- `EP07_ACT04_SC03_W`：L012
- `EP07_ACT04_SC04_W`：L006（旁白／CG EP07-ACT04-WORLD-14）
- `EP07_ACT04_SC05_W`：L009
- `EP07_ACT04_SC06_W_N06_COMMON`：L006
- `EP07_ACT04_SC08_W`：L007
- `EP07_ACT04_SC09_W`：L003
- `EP07_ACT05_SC01_W_A`：L017
- `EP07_ACT05_SC02_W`：L001（旁白／CG EP07-ACT05-WORLD-09）
- `EP07_ACT05_SC05_W_N05_COMMON`：L008

### EP08 · SACRED

- `EP08_ACT01_SC01_S_C01_COMMON`：L017, L020（旁白／CG EP08-ACT01-SACRED-03）
- `EP08_ACT01_SC03_S_C03_COMMON`：L010
- `EP08_ACT02_SC01_S_C01_COMMON`：L026（旁白／CG EP08-ACT02-SACRED-04）
- `EP08_ACT02_SC02_S`：L004
- `EP08_ACT02_SC02_S_M01_B`：L007（旁白／CG EP08-ACT02-SACRED-05）
- `EP08_ACT02_SC03_S`：L004（旁白／CG EP08-ACT02-SACRED-07）
- `EP08_ACT02_SC04_S_M02_C`：L001（旁白／CG EP08-ACT02-SACRED-09）
- `EP08_ACT02_SC05_S_C04_COMMON`：L005
- `EP08_ACT03_SC01_S_C01_COMMON`：L002（旁白／CG EP08-ACT03-SACRED-02）
- `EP08_ACT03_SC02_S`：L018（旁白／CG EP08-ACT03-SACRED-14）
- `EP08_ACT03_SC02_S_M01_C`：L001
- `EP08_ACT03_SC05_S`：L008（旁白／CG EP08-ACT03-SACRED-22）
- `EP08_ACT04_SC01_S_M01_B`：L001
- `EP08_ACT04_SC02_S`：L005（旁白／CG EP08-ACT04-SACRED-CG05）
- `EP08_ACT04_SC05_S_F11_COMMON`：L001（旁白／CG EP08-ACT04-SACRED-CG28）
- `EP08_ACT04_SC05_S_RESULT_SMALL_FAILURE`：L002
- `EP08_ACT05_SC01_S`：L004
- `EP08_ACT05_SC03_S`：L010
- `EP08_ACT05_SC03_S_P02_LIMIT`：L001
- `EP08_ACT05_SC04_S`：L008
- `EP08_ACT05_SC05_S_RESULT_T4`：L001, L004（旁白／CG EP08-ACT05-SACRED-CG26）

### EP08 · WORLD

- `EP08_ACT01_SC03_W`：L018（旁白／CG EP08-ACT01-WORLD-12）
- `EP08_ACT01_SC05_W`：L018
- `EP08_ACT02_SC03_W`：L004, L008, L010, L011（旁白／CG EP08-ACT02-WORLD-12）
- `EP08_ACT02_SC03_W_F03_COMMON`：L007
- `EP08_ACT02_SC04_W`：L008
- `EP08_ACT03_SC02_W_P01_B`：L002
- `EP08_ACT03_SC04_W_NOTICE_FAILURE`：L006
- `EP08_ACT03_SC04_W_NOTICE_SUCCESS`：L006
- `EP08_ACT03_SC05_W_P02_A`：L001
- `EP08_ACT04_SC01_W`：L017
- `EP08_ACT05_SC01_W_F03_A`：L003
- `EP08_ACT05_SC02_W`：L001
- `EP08_ACT05_SC03_W_F5_B`：L006
- `EP08_ACT05_SC05_W_AUTEDAN_INVESTOR_A`：L001
- `EP08_ACT05_SC06_W`：L007（旁白／CG EP08-ACT05-WORLD-CG12）

### EP09 · SACRED

- `EP09_ACT01_SC01_S_C01_FLAVOR_02_A`：L001
- `EP09_ACT01_SC03_S_PACT_A`：L001
- `EP09_ACT01_SC04_S`：L005（旁白／CG EP09-ACT01-S-04-04）
- `EP09_ACT01_SC05_S`：L004
- `EP09_ACT02_SC03_S_S2_04_COMMON`：L005
- `EP09_ACT02_SC05_S`：L039（旁白／CG EP09-ACT02-SACRED-CG25）
- `EP09_ACT03_SC01_S`：L008
- `EP09_ACT03_SC02_S_A`：L003
- `EP09_ACT03_SC02_S_A_F02_COMMON`：L003
- `EP09_ACT03_SC04_S_A_F04_COMMON`：L001
- `EP09_ACT03_SC04_S_B`：L005
- `EP09_ACT03_SC05_S_B`：L005
- `EP09_ACT03_SC07_S_C_F12_COMMON`：L001（旁白／CG EP09-ACT03-SACRED-CG22）
- `EP09_ACT04_SC01_S_A`：L005
- `EP09_ACT04_SC02_S`：L002
- `EP09_ACT04_SC04_S`：L007
- `EP09_ACT04_SC06_S_F09_COMMON`：L001（旁白／CG EP09-ACT04-SACRED-CG17）
- `EP09_ACT04_SC07_S`：L003
- `EP09_ACT04_SC08_S_L02_B`：L002
- `EP09_ACT04_SC11_S`：L003
- `EP09_ACT04_SC11_S_L05_B`：L002
- `EP09_ACT04_SC12_S`：L003
- `EP09_ACT04_SC14_S_A`：L006
- `EP09_ACT04_SC15_S`：L007
- `EP09_ACT05_SC01_S_F06_COMMON`：L007
- `EP09_ACT05_SC03_S`：L019
- `EP09_ACT05_SC04_S_F14_COMMON`：L005
- `EP09_ACT05_SC05_S_F19_COMMON`：L001

### EP09 · WORLD

- `EP09_ACT01_SC03_W_M01_D`：L007
- `EP09_ACT01_SC04_W`：L003
- `EP09_ACT02_SC03_W`：L010
- `EP09_ACT03_SC01_W`：L013, L014, L022
- `EP09_ACT03_SC04_W`：L008
- `EP09_ACT03_SC05_W_B`：L029
- `EP09_ACT03_SC05_W_C`：L002
- `EP09_ACT03_SC06_W_A1`：L003
- `EP09_ACT04_SC01_W_F01_COMMON`：L027
- `EP09_ACT05_SC01_W_E01_B`：L002
- `EP09_ACT05_SC03_W_N25_COMMON`：L006
- `EP09_ACT05_SC06_W`：L005（旁白／CG EP09-ACT05-WORLD-CG28）

### EP_INTERLUDE_EAST_ALARM · SACRED

- `EP_INTERLUDE_EAST_ALARM_ACT02_SC01_S`：L001（旁白／CG EAST-ALARM-SACRED-CG05）
- `EP_INTERLUDE_EAST_ALARM_ACT02_SC02_S`：L002
- `EP_INTERLUDE_EAST_ALARM_ACT03_SC01_S`：L004
- `EP_INTERLUDE_EAST_ALARM_ACT03_SC02_S`：L005
- `EP_INTERLUDE_EAST_ALARM_ACT04_SC01_S_F12_COMMON`：L005
- `EP_INTERLUDE_EAST_ALARM_ACT04_SC02_S`：L001

### EP_INTERLUDE_EAST_ALARM · WORLD

- `EP_INTERLUDE_EAST_ALARM_ACT01_SC01_W_N01_COMMON`：L001
- `EP_INTERLUDE_EAST_ALARM_ACT03_SC02_W`：L008（旁白／CG EAST-ALARM-WORLD-CG14）
- `EP_INTERLUDE_EAST_ALARM_ACT04_SC02_W`：L010
- `EP_INTERLUDE_EAST_ALARM_ACT05_SC01_W`：L001（旁白／CG EAST-ALARM-WORLD-CG22）

### EP10 · CHARIOT

- `EP10_CHARIOT_ACT01_SC01`：L005
- `EP10_CHARIOT_ACT01_SC05`：L003
- `EP10_CHARIOT_ACT01_SC06`：L037

### EP10 · STAR

- `EP10_STAR_ACT01_SC06`：L006, L012, L014, L017

