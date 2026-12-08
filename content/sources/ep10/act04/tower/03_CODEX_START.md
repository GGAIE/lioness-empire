# CODEX START｜Tower EP10 ACT04 Full Startup v1.0
請先讀取：
1. 00_README.md
2. 05_CANON_PATCH.md
3. 01_FULL_SCRIPT_ZH.md
4. 02_CG_PROMPTS_EN.md
5. cg_manifest.csv
6. references/LE_REF_ALICIA_OTDAN_TURNAROUND_v0.1.jpg（僅 Sacred 接應 CG 使用）
7. references/LE_REF_DRAGON_EMPRESS_TURNAROUND_v0.1.jpg（所有龍女帝出場 CG 必用）

實作規則：
- 本幕先判定 T，T>0 走 A 路線，T=0 走 B 路線。
- A 路線不再檢查 F。芬利一定在塔頂待命並能啟動魔法守衛。
- B 路線不再檢查 F。芬利一定能提供緊急傳送符文，且與奧莉薇雅一起傳送。
- B 路線尾端依 ROUTE_06（SACRED/WORLD）決定接應者。
- A 達標與否只影響撤離目的地／對白，不改變 ACT04 大分支。
- 不回寫 ACT03；僅在本幕以對白補述艾琳達於日出前離開。
- T=0 路線的飛船不是「不存在」，而是被龍女帝部隊阻擋，無法抵達東北塔。
- 不新增有效選項，不變動任何前台數值顯示。

- 所有涉及龍女帝之 CG，必須優先對照 references/LE_REF_DRAGON_EMPRESS_TURNAROUND_v0.1.jpg，不得自行改造其服裝、髮色、角型、尾巴與披風紋樣。
