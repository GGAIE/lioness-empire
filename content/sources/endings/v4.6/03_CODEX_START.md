# Codex 接手指令（可直接複製）

讀取本 ZIP 所有規格；以 01、07 和 ending_contract.json 作為新一輪規劃基線。先檢查現有 repo、路線鎖、政治點數更新、事件完成度欄位、EP10 高塔 ACT02／ACT04、World EP10 章尾補點、EP11／EP12 入口、存檔和結局收藏。輸出實際路徑、函式、旗標、已實作與缺件對照表。禁止先猜檔名、欄位或 ID，再強行接入。

第一步：以只讀方式盤點並比對 06 決議清單，標記新規格與舊 resolver 衝突。保護已完成 EP01–EP10 的正文、CG、音效、存檔格式。不要將本包當完整劇本，也不要把規劃稿當成現有實作。

第二步：建立純判定層／測試，不讓遊戲流程立即切到未完工結局。使用實際 repo 欄位的 adapter；本包 S/C/T ID 維持原規劃，實際 repo 綁定須核對。保持幕間原聯盟和鎖定路線獨立；每次點數扣除後檢查歸零，且不能在已歸零後靠章尾回復復活。World 不新增政爭勝負旗標，不將 250 設為入線要求。保留現有補點與動盪系統，勿任意重平衡。

第三步：核對 Tower ACT02、ACT04 的現有終止場景；保留已核准正文。依 ACT02→ACT04→EP11 分支的時間順序接入。艾琳達門檻未定，先保留介面及測試用條件，不要在正式流程硬填 A>=4 或以任意布林替代真實事件完成數。EP11 實際完成復國／偏安；EP12 不再執行玩家決策。

第四步：建立 Star／World EP12 結局對照，新增 EP11 動亂值 >90 的快照檢查（S09/C08）。先查動亂值實際欄位與章尾結算時序；優先序按草案測試，未核准不得上線。單一缺席、低點數、逆轉、普通、好分級；遇到多重缺席及正史規則，標 TBD，提供可重現測試與建議，等待定案後才啟用。不得用 debug 的 BAD_UNRESOLVED/PENDING 作玩家結局，不得讓未完成路線靜默進 fallback。普通、好及正史正文與所有 CG 不自動生成／覆蓋。

第五步：在 feature branch 或開發隔離環境完成測試，逐項列出已通過、未通過、待人類決議與受影響檔案。未批准的內容不要進正式 build；保留可回退舊版資產，不需刪除歷史結局資料。若改存檔欄位，先提供遷移計畫，不可無提示破壞存檔。最後提交 diff 與 QA 報告；沒有真實 repo 就只輸出實作計畫，不聲稱已合併。

## 邏輯參考（非 repo 程式）
```
on_committed_ps_change: if exhausted -> game_over_once()
interlude: lock_route(S_at_interlude, send_shalia, origin)
Tower ACT02: if S==0 and F==0 -> play_existing_T01_once()
Tower ACT04: if T==0 -> play_existing_exile_by_origin_once()
Tower before EP11: resolve actual Alinda event count against approved threshold
EP11: complete the corresponding story and freeze ending snapshot
EP12: if terminal already set -> do not enter
      if Tower -> use completed restoration/southern branch
      else -> if frozen EP11 UNREST>90 -> S09/C08 (priority DRAFT)
              if multiple missing -> developer-only pending, not player ending
              if one missing -> route-specific bad
              if low PS -> F>7 ? reverse : low bad
              else -> evaluate approved canon gate if available; then normal/good band
```
正史優先序仍待定，上述只說明預留點，非正式正史 resolver。沒有核准門檻不開放正式發行。

## v4.6 牌位接入
先讀 07 與 arcana_manifest.csv；將牌位視為展示元資料。結局 resolver 仍回傳 S/C/T ID，不回傳牌號作劇情路由。以既有正式結局完成／提前終止成功事件登錄收藏，一個 ID 對一張正位，排序 0–21；Game Over 不登錄。核對同名 S02/C02、同類 T02/T03 不會合併。圖鑑僅作視覺參考，程式不得從圖片 OCR 取得規則。存檔遷移及 UI 先出 diff 與方案，禁止按舊序號直接覆蓋。
