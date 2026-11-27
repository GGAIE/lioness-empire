# ACT04 分支計分與「尼爾斯事件四取三」規則

## A. 這包採用的決議

- EP09 World ACT04 六 SC，王都僅 SC01 和 SC06。
- 在 SC01 以 ACT03 的「成功／情報失敗／自尋失敗／施壓卡拉失敗」播放不同對白；所有人仍搭遠程飛船赴卡拉丁・德羅格，艾琳達從卡巴剛得另外出發，必定到場。
- ACT04 **五個**有效政治選項，分數一次加總，從 +40 至 −50。**二十五個**無影響三選一只變台詞、不改任何系統。
- ACT04 的旗標只須**及格**：累積增減 `>= +5`、M05 選 A；若 ACT03 曾施壓卡拉，M02 必須選 A 以明確撤回前次要求。
- 全局尼爾斯大事件**四面旗標，至少三面成立**才算成功；ACT03 一面、ACT04 一面，EP10 前後段各預留一面。EP10 後兩面名稱、劇情功能目前僅為作者前輪同意的方向，正式機制和章節位置依後續設計。
- 成功僅代表政治合作、私下追查信件與保留證據，不代表找回尼爾斯、確認親子關係、發生繼承裁決或找出寄信人。

## B. 主要關卡配置

| ID | 所在 SC | 題意 | A | B | C |
|---|---|---|---:|---:|---:|
| `W09_A4_M01` | SC03 | 對卡拉表明來意 | +5 | 0 | −5 |
| `W09_A4_M02` | SC03 | 承認／補救 ACT03 的操作 | +5 | 0 | −10 |
| `W09_A4_M03` | SC04 | 正確理解大戰前紀錄 | +10 | 0 | −10 |
| `W09_A4_M04` | SC05 | 改查匿名信的來源 | +10 | 0 | −10 |
| `W09_A4_M05` | SC05 | 最後處置方式 | +10 | 0 | −15 |
| **總計** |  | | **+40** | **0** | **−50** |

`M02` 的台詞按前幕結果切換，**選項次序與得分同構**；施壓舊案只有 M02=A 才能令 `PRESSURE_WITHDRAWN=true`。若玩家前幕沒有施壓，該額外條件不適用。

### 評價（展示用製作分層；玩家 UI 不公開）

| 累積增減 | 政治表現 | 是否自動取得本幕旗標？ |
|---|---|---|
| +35～+40 | 大成功 | 否，仍需 M05=A 及必要撤回 |
| +20～+34 | 成功 | 同上 |
| +5～+19 | 小成功／及格 | 同上 |
| −4～+4 | 普通 | 否 |
| −5～−19 | 失敗 | 否 |
| −20～−39 | 大失敗 | 否 |
| −40～−50 | 災難性失敗 | 否 |

## C. 狀態機語義（全部為候選映射鍵，先檢查目前 GameState）

```
W09_A3_SUCCESS                # 前包已有，第一面旗標；不可改寫
W09_A3_FINAL_ACTION           # INFORM_ALINDA/SELF_SEARCH/PRESSURE_KAZIMIR/UNAVAILABLE
W09_A3_INFO_SUCCESS           # 前包已建立
W09_A3_SELF_SEARCH_FAILED     # 前包已建立
W09_A3_KAZIMIR_FRICTION       # 前包已建立

W09_A4_M01..M05               # enum A/B/C，只在玩家第一次選取時寫入
W09_A4_SCORE_PENDING          # +40..-50, chapter-local accumulator, not yet main PS
W09_A4_SCORE_SETTLED          # bool，防止反覆結算
W09_A4_PRESSURE_WITHDRAWN     # bool，施壓路線 M02=A
W09_A4_SUCCESS                # bool，第二面里程碑
W09_A4_RECOVERY_SUCCESS       # bool，ACT03失敗 AND ACT04成功
W09_A4_COMPLETED              # bool，完成該幕後續結算（非BadEnd）
W09_A4_NIELS_HISTORICAL_LEAD  # bool；任何正常抵達SC04的人均成立；不等於確定現址
W09_A4_NIELS_CURRENT_STATUS   # 'UNKNOWN'；不可寫定位成功

NIELS_EP10_EVIDENCE_SUCCESS   # 第三面；EP10預留，正式命名待確認
NIELS_EP10_CONFLICT_SUCCESS   # 第四面；EP10預留，正式命名待確認
NIELS_EVENT_COMPLETE          # EP10收束時 four-of-three 判定
```

### 重要的 ACT03 地點資料修訂

原 ACT03 包將 `W09_A3_NIELS_LOCATION=KAZIMIR` 記作當時「查到所在地」。**ACT04 現在揭露那是大戰前歷史線索而非當前位置**，不能偷偷把 ACT03 改成玩家根本沒有取得消息。對既有存檔：保留原 A3 記錄，ACT04 設 `W09_A4_NIELS_CURRENT_STATUS=UNKNOWN` 並將 `A3_NIELS_LOCATION` 視為「消息指向卡茲米爾」，另在 UI 或劇情說明這份資料的時效性。別將 A3 的成功旗標追溯變失敗。

### 大事件四取三

1. `MILESTONE_1 = W09_A3_SUCCESS`。
2. `MILESTONE_2 = W09_A4_SUCCESS`。
3. `MILESTONE_3 = NIELS_EP10_EVIDENCE_SUCCESS`（待 EP10 設計）。
4. `MILESTONE_4 = NIELS_EP10_CONFLICT_SUCCESS`（待 EP10 設計）。
5. **僅在 EP10 大事件最終結算時**，`NIELS_EVENT_COMPLETE = sum(milestones)==3 OR sum(milestones)==4`。
6. 尼爾斯大事件失敗可能阻擋既有 XI 必要條件；成功不自動給 XI，也不改 World/Sacred/Tower 的既有結局邏輯。

## D. 實際政治點數與動盪的雙系統

- 一幕五題得分先累積到本幕區域，SC05 的結果場景前結算一次；**不要**在對話選項中即時扣主政治分、又在結果場景扣第二次。
- 政治點數是行動成本與可動用資源；正向取得資源依既有「補充資源提高動盪」制度處理。這包不創作不存在的動盪公式、政治點數上限或 EP 開局扣分規則。
- 如果扣分令主政治點數歸零／觸發現有失敗閘門，改走共通無 CG 黑幕結局〈被寫回條約〉；**最後一句保持**「遊戲結束了，你該回主畫面了。」
- ACT03 已扣的 -40、-12 暫定、-22 暫定等不是「退款」：ACT04 的正向分數是新政治成果；ACT03 的交易義務、結果旗標都保留。
- 無影響選項 F01–F25 **完全不**修改 PS、動盪、角色好感、任何旗標、支柱 CLEAR、成就、CG 解鎖、調查方向或可選路線；其按鈕只跳到一段回應文字再合流。

## E. 辨別成功、分數與劇情的三層邏輯

- `W09_A4_SCORE_PENDING` 是政治資源的本幕變化量，不等於事件完成。
- `W09_A4_SUCCESS` 是 ACT04 本幕里程碑，需合適處置及足夠分數，與 `W09_A3_SUCCESS` 相互獨立。
- `NIELS_EVENT_COMPLETE` 是 EP10 完結時的四取三總判斷。**即使 ACT03 與 ACT04 都未通過也不能提前宣告全事件失敗，除非剩餘旗標數在數學上已不足達三。** 兩面都失敗時最多取得 2/4，可標記未達完成門檻，但仍可正常敘事進 EP10。
