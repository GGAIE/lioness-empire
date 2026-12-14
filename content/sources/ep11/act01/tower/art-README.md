# 母獅帝國 EP11 高塔 ACT01 CG v1.1

本包交付 34 張 1920×1080 PNG，對應啟動包的 32 個 CG ID。A／B／C／D 四線的圖片位於 `CG/A/`、`CG/B/`、`CG/C/`、`CG/D/`。

A 線 SC01 的兩個 CG ID 各有 `_SACRED` 與 `_WORLD` 差分，分別對應艾莉西亞與艾拉接應。CSV 的 `cg_id` 沿用場景契約，`variant` 記錄差分，`file_path` 是 ZIP 內相對路徑。

## v1.1 修正

- 修正 D 線 `SC02_CG01`（早餐）與 `SC04_CG01`（夜間休息）中艾莉從同側肩膀延伸出的重複手臂。保留朝畫面左側的示意手勢。
- 兩張皆以 v1.0 的同 ID 圖片進行局部修整，沿用啟動包新版艾莉外觀。其餘 32 張 PNG 與 v1.0 逐位元相同。
- 保留全部原 CG ID、檔名、路徑和 Sacred／World 差分。CSV 的 `version` 表示該張圖片最近一次修訂的版本。

## v1.0 修正

- D 線 SC01–SC04 的 8 張 CG 全數重新生成。艾莉唯一的角色視覺來源為啟動包的 `LE_REF_ELIA_TURNAROUND_CANDIDATE_v0.1.png`，包括銀髮、細框眼鏡及紫色金邊披肩。奧莉維亞、芬利使用各自的基準圖。
- A／B／C 線的 26 張圖片經比對與 v0.1 逐位元相同。
- 已核對全部 PNG 尺寸、CG ID、差分與 ZIP 內路徑。D 線已目視比對新三視圖。
- `cg_manifest.csv` 記錄角色參考與檔案路徑，`CG_PROMPTS_EN.md` 記錄所採用的提示，`MANIFEST.sha256` 可用於校驗全部圖片及配套文件。
