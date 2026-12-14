# Lioness Empire EP11 Tower ACT01 Full Startup v1.0

## 用途
本啟動包用於《母獅帝國》第一部 EP11「高塔」路線 ACT01 的劇情、CG 與 Codex 實裝啟動。範圍包含四條分支：

- A 奧特丹談判線
- B 卡巴剛德復國線
- C 卡拉丁・德羅格偏安線
- D 啡爾斯敦特殊救援線

本包以目前對話中確認之最新規劃為準，目標是讓後續可直接進入文字實作、CG 生成與場景接線。

## 本版確定事項
1. ACT01 四線統一為 4 個 Scene。
2. 全幕無有效選項，僅建立新舞台與情勢。
3. A 線需保留 Sacred／World 接應差分：
   - Sacred：艾莉西亞接應
   - World：艾拉接應
4. A 線需明確呈現：奧莉維亞與芬利先在奧特丹過了幾天，之後艾琳達與其他領主才陸續到來。
5. B、C 線需較其他線更豐富，著重地方秩序、軍事現況與未來方向。
6. D 線直接接黑畫面，睜眼即由艾莉叫兩人起床。
7. 艾莉外觀年齡感約 29 歲，但實際年齡不詳。

## 隨附角色圖
- `art/turnarounds/LE_REF_ELIA_TURNAROUND_CANDIDATE_v0.1.png`
- `art/references/LE_REF_ALICIA_USER_REFERENCE_v0.1.jpg`
- `art/references/LE_REF_KARA_USER_REFERENCE_v0.1.jpg`

## 主要文件
- `01_FULL_SCRIPT_ZH.md`：ACT01 全四線劇情啟動稿（繁中）
- `02_CG_PROMPTS_EN.md`：CG 英文提示詞
- `03_CODEX_START.md`：Codex / JSON / flag 啟動說明
- `04_QA.md`：QA 與一致性檢查表
- `cg_manifest.csv`：CG 一覽表
- `scene_contract.json`：場景契約與最小資料結構

## 注意
- 本包為啟動包，不宣稱所有台詞均為最終定稿。
- CG 一律 16:9、無可讀文字、無浮水印。
- 非 Olivia POV 不給 Choice。
- 需要後續延伸到 ACT02 時，應沿用 scene_id 與 cg_id 命名規則。
