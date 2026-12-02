# Codex 啟動指令
先閱讀本包 README、完整劇本、CG 提示詞、manifest 與 scene_contract。核對現行 repository 的 scene registry、角色 ID、資產路徑、存檔 schema 與原 Tower v1.0 contract。僅新增或替換 EP10 Tower ACT01 COMMON，不修改其他路線或後續幕。
1. 按四 SC 依序實裝。SC01 難民段及 SC04 艾琳達段無選項；只有 Olivia 三處各二項對話選項。每項只播對應台詞再合流，不扣點、不加點、不寫旗標、不變更 CLEAR、動盪、PS、路線、支線完成或道具。一般播放位置可正常存檔。
2. T 報告只讀取現行 T CLEAR，依四區間顯示；不改 T、不提前解散或決定留守。若 schema 不同先核對，不以 T=0 作缺值預設。
3. SC04 優先復用現行格哈德交付正文與既有事件接口，避免重複交付或計分；缺來源報告 SOURCE_REQUIRED，不自行變更尼爾斯或道具規則。
4. 只引用九張 manifest CG；未取得圖片時保持專案既有缺圖處理，不生成假資產，不將 prompt 當圖。核對角色參考及檔名。
5. ACT01 末進 EP10_TOWER_ACT02_COMMON_SC01，莎莉雅死亡與龍女帝事件留後幕。保留 EP06 來源，不觸發子路線 resolver。
6. 測試三處選項共八種組合、T=0至6、Sacred/World 兩種來源；比較前後 gameplay state 完全相同（播放位置除外）。測試非 Olivia 無選項、九張 CG ID 唯一、SC04 不重複事件、章初既有扣點不重跑。回報實際測試與缺失，不宣稱未測功能完成。
