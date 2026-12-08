# Codex 匯入及實作指令

1. 先核對現有遊戲 repo、事件帳本、旗標命名、資產路徑、存檔遷移規格。僅在 SACRED + STAR 的 EP10 ACT05 路徑匯入，不碰戰車、高塔、其他ACT或結局表。入口從新版 ACT04 SC05 指向 ACT05 SC01；舊四場ACT04不得覆蓋新版。
2. `act05_content.json` 為劇本節點資料，與 `01_FULL_SCRIPT.md` 同源。按 nodes 順序渲染 line/cg/choice/variant/commit/transition。保留9個SC與原27個CG ID，新增9個；CG路徑沿用現有資產根目錄及 manifest filename，不自創專案根目錄。SC06原CG01–03因畫面語義改變，標成需重新生成／驗收，不能套用舊死訊告知版本。每張PNG獨立1920×1080。
3. 本幕僅玩家奧莉薇雅可選對話。四組各三選一，response播放完回到下個共通節點。選項不寫旗標、好感、資源或CLEAR；UI可以不顯示任何數值。不要將對白提案當作真正指令或政治承諾。只有固定commit可寫事實旗標。
4. 讀取 ACT04_NILS_INTERMEDIARY、ALINDA_CLEAR、STAR_EP10_FINLEY_RESOLUTION；沿用實際資料欄位及原Nils入口資格。缺失或非法枚舉走UNKNOWN，不猜測莎莉雅／塔馬拉、不當成A=0、不製造Nils事件入口。若ACT03結果與既有印章或完成狀態矛盾，先核對，暫走UNKNOWN。入幕快照只供演出／續播，不是平行計分系統。SC01 CG02/03互斥；SC06 CG05只在STABLE/CORE出現；缺圖應以明確開發缺件訊息處理，不能借錯角色圖。
5. 固定寫入依序：SC03交劍後 DRAGON_THROAT_PROBE_TRANSFERRED；SC05確定死亡後 GERHARD_DEAD；SC07初步證據核對後 NILS_FACTION_INVOLVED（僅黨羽涉案）；SC09 NILS_EVENT_PENDING_EP11（未決交接，不代表入口或成功）。映射既有等價欄位，原子且冪等；若缺少前置進度，先修復存檔而非跳過交劍直接標死亡。重播／圖鑑只讀，絕不回寫舊狀態或覆蓋更後期結果。事件本幕不另加A+1。
6. 正式繼承、加冕、尼爾斯處置與結局判定留EP11；父親案完整追責留第二部；不要指定尼爾斯血緣、性別、本人犯罪或等同瑟維恩。章末只顯示章末轉場並交接存檔，不能執行普通Ending Resolver。保留全域政治點數歸零立即失敗，禁止重新扣章首政治成本。不得覆蓋其他角色CLEAR、秘書印、伊賽斯或妻女行程。
7. 美術先找核准原圖；依 `character_reference/visual_locks.json` 先驗收 SC02_CG01（格哈德、艾琳達）及 SC03_CG01（龍喉探針），再製作其餘CG。芬利不可銀髮、不可戴眼鏡、不可有龍族特徵。逐張目視填寫QA，不因提示詞存在即視為圖片已完成。
8. 執行 `python test_contract.py` 核對離線參考契約，再於真正遊戲引擎測試入口、選項合流、未知資料、SC05/SC06時序、章末交接、存讀檔、重播、政治歸零。現有repo未提供，不能宣稱已匯入或執行遊戲。回報所有待映射欄位、缺少的正式素材與引擎測試結果。
