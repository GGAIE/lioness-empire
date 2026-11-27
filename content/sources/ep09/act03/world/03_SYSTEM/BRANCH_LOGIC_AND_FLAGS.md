# ACT03 分支、政治成本、旗標與結算規則

## Canon／新決議區分
- 作者**本輪已定案**：三來源（艾拉−40且三題正解、赫碧免費但三題正解、芬利秘書之印自動成功）；中段確認尼爾斯位於卡茲米爾領地；最後只有告訴艾琳達才成功，依來源得到不同尾聲；自行去找與施壓皆失敗且要額外花點數。
- **開發暫定**：自行去找善後 −12；施壓善後 −22。具體數值可調，相關分支結算不可刪除。
- **舊官方名／待映射**：卡拉全名 `卡拉・伊爾莎・卡茲米爾` / `Kara Ilse Kazimir`；當期畫面採簡稱「卡拉・卡茲米爾」。芬利秘書之印原旗標名尚需在專案原 GameState registry 查明，不能另設平行實際旗標。

## 核心狀態機（語義鍵，非現成程式變數）
```text
SC01 story setup -> SC02 source choice M01
M01_A AYLA -> pay 40 once -> A1 -> A2 -> A3 -> success | failed
M01_B HEBE -> H1 -> H2 -> H3 -> success | failed
M01_C FINLEY (only SECRETARY_SEAL_GRANTED) -> success
source success -> NIELS_LOCATION = KAZIMIR -> SC04 final choice M02
source fail -> SC03_FAIL -> ACT03 failure exit; never show M02
M02_A INFORM_ALINDA -> success -> source-specific tail (AYLA / HEBE / FINLEY)
M02_B SELF_SEARCH -> separate comedic search scenes -> help/cost -> failure
M02_C PRESSURE_KAZIMIR -> Ninth order political friction/cost -> failure
```

## 成本時點
1. 艾拉路線：選管道後須確認交易，當下**只扣一次 40 PS**；此後 A1~A3 任一錯誤不退。PS 低於或等於 40 的邊界由既有政治資源 resolver 處理；若結果到 0 或以下，優先既有 Bad End。
2. 赫碧路線：0 PS；錯任一題當次交易終止，無第二次路線可選。
3. 芬利：0 PS；必須舊有秘書之印真正成立。
4. 自尋：完成額外尋人支線後扣 −12 PS（**暫定**）；即使情報路線已花40，也額外累加。
5. 施壓：善後發生時扣 −22 PS（**暫定**）；與前段成本累加。
6. 政治分數不可玩家直接見到，GUI 不顯示數值、正解、成功率；開發 QA 才看數值。
7. 若觸發零點 Bad End，切走之前所有額外 CG；不覆寫全域「遊戲結束了，你該回主畫面了。」結尾。

## 互動關卡答案
- AYLA: `A1=B`, `A2=B`, `A3=C`；任何一步錯誤→情報失敗；合法引薦與承擔人情是獨立於40 PS的劇情義務。
- HEBE: `H1=B`, `H2=B`, `H3=B`；任何一步錯誤→情報失敗；她獲得持續聯繫與信任，但不自動得到土地或職務。
- FINLEY: 無附加對話題。
- LAST: `M02=A` 才是 ACT03 成功。

## 候選存檔鍵（在 Codex 實作前對既有 registry）
| 語義鍵 | 類型 | 寫入時點 |
|---|---|---|
| `W09_A3_SOURCE` | enum `AYLA,HEBE,FINLEY` | M01 鎖定 |
| `W09_A3_AYLA_COST_PAID` | bool | 交易確認，避免重扣 |
| `W09_A3_AYLA_FAVOR_PROMISED` | bool | A3 成功 |
| `W09_A3_HEBE_LONG_TERM_CONTACT` | bool | H3 成功 |
| `W09_A3_INFO_SUCCESS` | bool | A3/H3/芬利成功 |
| `W09_A3_NIELS_LOCATION` | enum `KAZIMIR,UNKNOWN` | 來源成功合流 |
| `W09_A3_FINAL_ACTION` | enum `INFORM_ALINDA,SELF_SEARCH,PRESSURE_KAZIMIR,UNAVAILABLE` | M02 或情報失敗 |
| `W09_A3_ALINDA_INFORMED` | bool | SC05-A |
| `W09_A3_SELF_SEARCH_FAILED` | bool | SC05-B |
| `W09_A3_KAZIMIR_FRICTION` | bool | SC05-C |
| `W09_A3_SUCCESS` | bool | 只有 M02=A |
| `W09_A3_COMPLETED` | bool | 章節出口 |

## 不可更改的不變式
- 只有奧莉薇雅有有效 Choice。
- 尼爾斯不出場，也不得生成臉、衣裝或對白，不能確認血緣與正式繼承資格。
- 艾琳達父親 EP09 健在、遺囑事先存在但不是已死亡遺產正式分配。
- 卡拉不因王室施壓就成為敵軍或叛變，地方政治矛盾是行政和信任成本。
- 不能用官方系統核查他人的私人血緣：本幕全程非正式情報網，不做公開政務案號。
- 騎士團的權限、卡拉對尼爾斯的知情程度及尼爾斯與卡拉關係保持不明。
- 資訊成功與 ACT03 成功是兩個不同旗標；拿到所在領地之後仍可犯錯。
- ACT03 不自動結算 ACT04–05 國王議會土地分配，也不提前鎖定塔羅路線。
