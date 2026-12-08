# 艾爾維爾全幕人物鎖定｜必須遵守

角色：ROY_ELVIR，Elvir Auguste d’Anduvence。現行資料確認年老多病、仍能清醒交談且自主決定；早期 EP02 既有正文以暗色王室內袍和遮蔽側影表現，不能由此推定精確臉型、髮色或鬍型。

**本包未取得核准的老王原圖，不可假稱已有參考。** 首先搜尋官方美術專案的現有核准人設；若有，使用同一版本的三視圖、臉部/服裝圖及其實際檔名。若僅有舊側影或尚無完整人設，先依既有造型建立一張候選三視圖與臉部服裝圖，送作者確認，未核准前不批次出 CG。候選不得視為新正式 canon。

## 生成流程
1. 鎖定核准參考檔案 SHA-256、角色版本與衣著；不得每張單獨重新生成設定。
2. 先製作 `EP10_STAR_ACT04_SC02_CG01` 作為本幕基準圖。核對人物臉部與服裝後，由作者/美術負責人核准。基準圖也計入20張，不另增加 CG。
3. 其餘老王出場 CG 必須同時引用核准原始參考與基準圖；固定容貌、髮線、髮型髮色、鬍型（依核准圖有或無）、眼睛、膚色、年齡、身形、消瘦程度、暗色王室內袍、披肩、飾品、座椅與身體狀態。只有表情、自然手勢、鏡頭與時間光線可變。任何局部入鏡同樣遵守，不得以不同人物替代。
4. 逐張與基準圖做對照，錯誤只重做該圖，不更動基準圖；若基準圖有誤，先重新核准，再檢查全部相關 CG。不可接受不同年齡、忽然恢復健壯、不同衣服、突增鬍鬚、王冠交接、躺回病榻或死亡畫面。
5. 使用 `elvir_lock.json` 的 ID 清單逐張記錄參考檔 hash、基準圖 hash、目視檢核與驗收人。沒有核准不得標成完成。實際圖為獨立1920×1080 PNG。

共 13 張含艾爾維爾（包括基準圖）：
- EP10_STAR_ACT04_SC02_CG01
- EP10_STAR_ACT04_SC02_CG02
- EP10_STAR_ACT04_SC02_CG03
- EP10_STAR_ACT04_SC03_CG01
- EP10_STAR_ACT04_SC03_CG02
- EP10_STAR_ACT04_SC03_CG03
- EP10_STAR_ACT04_SC04_CG01
- EP10_STAR_ACT04_SC04_CG02
- EP10_STAR_ACT04_SC04_CG05
- EP10_STAR_ACT04_SC04_CG06
- EP10_STAR_ACT04_SC05_CG01
- EP10_STAR_ACT04_SC05_CG02
- EP10_STAR_ACT04_SC05_CG03

## 可用候選參考提示詞（只在缺少核准圖時）
Create an orthographic full-body front, side and back turnaround of the SAME living elderly King Elvir, matching every available established silhouette and approved design element. Frail but lucid royal father, dark royal indoor robe and restrained mantle, neutral background. Do not invent definitive hair or facial hair against source references; mark the design provisional until author approval. Also prepare matching face and wardrobe close-ups if needed. Reference sheets are not narrative CGs.
