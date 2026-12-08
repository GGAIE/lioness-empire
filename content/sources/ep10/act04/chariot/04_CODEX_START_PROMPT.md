# Codex 啟動指令
先讀 README、完整劇本、選項旗標、scene_contract 與兩份 JSON/CSV；檢查既有 EP10 Chariot 工程、ACT03 SC07 出口及 ACT05 SC01 入口。僅替換 ACT04 內容，保留其他路線。用 scenes.json 的 blocks 順序實裝 line / choice / result；choice 查 choices.json。F 題先播放奧莉薇雅 label，再播放 dialogue；M 題 label 僅供 UI，dialogue 已含決策台詞，不重複朗讀。result 只播放所選答案的結果。每次 M 原子扣點、立即歸零判定、存檔防重入；禁止額外扣點、補點、動盪及 CLEAR。

SC09 赫碧回應邏輯：
1. 先讀 M04-02、M04-03。
2. 兩題皆 A -> GOOD 分歧。
3. 若任一題 C -> WARN 分歧。
4. 否則 -> MIXED 分歧。
GOOD：赫碧對合作表示開心，主動表示會找葛拉維茨家族多談談。  
MIXED：赫碧友善接受，但提示殿下其實花了不必要的額外代價。  
WARN：赫碧仍幫忙收尾，但明確表示「下不為例」。

候選旗標必須核對 repo 語義，不造新鍵或直接覆蓋歷史。若缺 CG 用現行缺圖策略並報告，禁止以三視圖直接代替事件 CG。CG manifest 是唯一檔名清單。測試三題逐次歸零、27 條路徑、F 題零效果、SC09 三種收束、ACT05 接續、既有旗標保留。完成後列出實際修改檔案、測試結果與未解映射。
