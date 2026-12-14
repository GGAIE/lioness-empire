# 重要角色事件完成度（0.40.2）

遊戲中資源欄「角色事件」顯示目前存檔已核實成功的事件總數，點擊開啟艾琳達（A）、芬利（F）、塔瑪拉（T）、莎莉雅（S）的分項與已出現事件紀錄。一般玩家可直接使用；自由閱讀使用獨立狀態並清楚標示，不會寫入正式存檔。

## 計數原則
- 總數 = 每名角色已確認成功的主線事件 + 成功的隨機事件；失敗、進行中及未核實的重複歸類不算成功。跨章事件只計一次。
- 既有權威 CLEAR 原值另外展示。新遊戲起始 CLEAR=1，但尚未完成事件時顯示 0 件；即使 CLEAR 已滿，完成一個新隨機事件仍能記一件。
- 唯讀讀取目前遊戲狀態，不新增計分、無改旗標、無改存檔結構、無改選項或結局規則。舊版缺少可靠記錄不推測為成功。
- 尼爾斯 EP09 調查里程碑、EP10 留待 EP11 的事件仍為進行中。舊計畫中的跨章事件必須所有部分成功，且當新稿已有專用紀錄時以該紀錄優先。
- EP08 ACT04 莎莉雅救濟有專用 COMPLETE／FAILED 旗標；與歷史 S3 的映射仍待核，成功時顯示補充完成紀錄，不重複併入總數。
- 星星線 EP10 芬利協調的真實完成收據與學派協調結果確認後才記一次；舊 F7 記錄不與其重覆累加。v4.6 結局門檻暫不改動。

## 實際資料對照

| 角色 | 主線完成證據 |
|---|---|
| A | A1_STATUS=SUCCESS；ALINDA_A2_CLEAR；EP08 Sacred 艾琳達結算成功／World 事先知會成功（互斥）；尼爾斯調查僅顯示進度，未自動判成成功 |
| F | FINLEY_RESEARCH_F1_STATE=CLEARED；F2_CLEAR；F3_CLEAR；F4_CLEAR；EP08 Sacred/World F5 完成收據（互斥）；STAR_EP10_FINLEY_CLEAR 和 STAR_MAGIC_SEATS_RESOLVED |
| T | T1_STATUS=SUCCESS；T2_CLEAR |
| S | S1_STATUS=SUCCESS；S2_REFUGEE_OUTCOME=SUCCESS；S3_CLEAR；EP08 ACT04 補充事件另列 |
| 全部 | manifest.randomActs 指定的角色、結局及兩次選擇均吻合 randomActs.records 中的成功收據；已記錄失敗則顯示未達成 |

實作：packages/narrative-core/character-event-progress.ts；apps/web-vn/src/screens/CharacterEvents.tsx、ResourceHud.tsx、App.tsx。

驗證：6 個新增單元測試（初始值、真實 F1 完成、雙世界線、跨幕、隨機事件、芬利協調）；桌機、Android、iPhone 共 9 個網頁回歸測試通過。2105 項發布素材 SHA 與原正式劇情 JSON 皆未變。GitHub Pages ZIP 完整性及根 index.html 確認，已更新本機，未推送。
