# ACT02｜完成版旗標、選項、後續邊界

- 共 6 場、27 CG 換圖點、8 組三選一無數值影響選項（24 條選項）。
- 角色代稱須遵守世界觀聖經：莉姆斯完整姓名 `莉姆斯・瓦萊麗・F・坎貝爾`，英文 `Rimus Valérie F. Campbell`。故事對白使用簡稱「莉姆斯」。

| Flag | 寫入點 | 備註 |
|---|---|---|
| `EP09_SACRED_ACT02_AVIDA_ARRIVED` | SC02 | 阿維達一行已抵東北塔 |
| `EP09_SACRED_ACT02_REVENGE_PROMISED` | SC02 | 奧莉薇雅只答應報仇 |
| `EP09_SACRED_ACT02_SECOND_TESTIMONY` | SC03 | 卡巴岡德倖存領主情報送抵 |
| `EP09_SACRED_ACT02_COUNTEROFFENSIVE` | SC03–SC04 | 王室核准第三團、第六團地方反攻 |
| `EP09_SACRED_ACT02_KACZYNSKI_DEAD` | SC05 | 艾琳達於最後守望斬殺 |
| `EP09_SACRED_ACT02_AVIDA_REFERRED_CHURCH` | SC06 | 將家族轉介聖光會，未知是否接納 |

**重要**：以上旗標是本包新增建議命名，須先對照既有程式專案的 Flag registry。不得直接創建與現存同義旗標重複的值，也不得在這裡鎖定 `TAROT_ROUTE`。

`CHOICES_AND_FLAGS.json` 是機器可讀選項清單；所有選項數值變化皆 0、事件分支在同一場內收束。SC05 不開放玩家操作，也不可改變羅蘭死因。
