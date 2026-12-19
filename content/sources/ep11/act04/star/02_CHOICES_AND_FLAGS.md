# 選項、既有旗標與敘事差分契約

## 寫入政策
NO CHOICE：本幕無有效或裝飾性選項，不修改 PS、CLEAR、角色進度、路線、結局、學派協調、芬利秘書印或持久狀態。無結局卡。保留原引擎政治點數歸零流程，由既有機制優先處理，不在本幕重做或繞過。ACT04 不呼叫 Ending Resolver。既有結局判定仍由專案原邏輯處理；本幕只消費前幕已使用的敘事上下文。下列名稱是交接語義，不是新工程鍵名。

| 語義欄位 | 讀取的既有事實 | 允許值 |
|---|---|---|
| ending_tone_preview | ACT03 沿用的四方向顯示解析結果；不是 ACT04 結局判定 | true / good / normal / bad |
| finley_secretary_seal_access | 芬利既有永久王室秘書印持有情況；歷史文件使用 FINLEY_SECRETARY_SEAL，實際工程鍵須核對 | held / not_held |
| academy_cooperation_and_actual_information_access | 既有學派協調及實際資訊渠道 | coordinated / limited / unresolved / restricted_bad |
| shalia_information_access | 莎莉亞原有回報、協作渠道 | full / limited / restricted_bad |
| tamara_information_access | 塔馬拉原有回報、協作渠道 | full / limited / restricted_bad |
| alinda_information_access | 艾琳達原有回報、協作渠道 | full / limited / restricted_bad |
| progress_role | 各角色自身已累計進度，獨立讀取 | finley / shalia / tamara / alinda 各自的數值 |

- restricted_bad 僅在既有壞方向且該特定渠道實際受限時選用；不能因壞方向而強制所有渠道失效，更不能因真／好方向強行讓未成的協調成立。
- 既有資料明確可用時，保留其 full／coordinated 等回覆，即使方向是 bad；用相同鏡頭播放其應有台詞。
- 角色進度 ≥ 3 按 ACT03 的已確認規則獨立播放四組短篇。低於 3 不播放；不加分、不互斥、不衍生戀愛。私人附記屬關係內容，不能揭露受限的具體人事報告。
- 印只涉及既有行政登記／文書轉交用法，不創造新王權、授權範圍或永久效果；不回補前幕未取得的印。
- 每個 exclusive_variant 只取命中的一案；命中空陣列即直接省略該區塊，而非缺資料或 fallback。optional 達標才加原文，否則省略；不改 CG、時序、其他區塊。
- 未取得既有映射／進度資料，僅可在開發預覽標為 UNRESOLVED，使用契約的中性 fallback（optional 省略）；不是正式選擇。不得將缺值當成 0、未持印、壞方向或未合作，亦不得持久化。正式版本必須完成映射及驗證才可併入。
- SC03 CG03 的中性 fallback 保留核准第一批的最短台詞，以維持下一鏡頭連續性；其餘缺映射 fallback 不加台詞。所有製作標籤、未映射警示、CG ID 不出現在玩家畫面。

## 執行次序
既有存檔快照 → 既有方向與渠道解析（只讀）→ 依 scene_contract.json 的 scenes、segments 順序播放 → 共通正文 → 依 dialogue_blocks 順序進行排他或獨立選擇 → 最後淡出，ACT04_END。不得自行結算 ending、發卡、觸發 ACT05 或新增任何寫入。
