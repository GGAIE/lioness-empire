# Codex 導入指引

1. 先讀完整劇本與 `ROUTE_GRAPH.json`。ACT03 A=church、B=finley，從已存 route 旗標讀取；沒有 success/failure 分歧，不得重新結算上一幕教會 -40、卡拉交易 -10、交付艾琳達 +15。
2. SC01-A 與 SC01-B 互斥；SC02–13 合流；SC14-A／B 依原 route 互斥；SC15–16 合流。ACT04 正式進入時若舊 `act04_second_half_unlocked` 為 true 視為歷史資訊已交付，而不是要通過第二次鎖門。
3. `F01–F21` 各三個對話選擇，對白分歧後立刻合流，沒有任何數值、旗標、關係或場景路線變化。
4. `L01`–`L05` 分別位於 SC07、SC08、SC09、SC10、SC11，是各自一次性有效決策。依選項讀 JSON 的 political_delta、unrest_delta；AAAAA 的合計 +40/+25；CCCCC 的合計 -45/+33；BBBBB 為 0/-8；其餘混合結果用直接加法，不另設結果獎勵。
5. 動亂根據專案現行機制保留 0–100，邊界採引擎既有範圍限制。ACT04 選項造成的動亂留到 EP10 開局按既有門檻（60/80）檢查；勿在此提前扣點。不得自行創造新的資源不足或歸零 Bad End；如現有引擎已規定，按照既有規則。
6. SC12 依 AAAAA/CCCCC/其他演出三種 **結果文本**；這個 scene 的效果必須是 0，不得重複結算五次會談。
7. SC15 M01 是真正有效的 route flag `ACT04_NILS_INTERMEDIARY = SHALIA/TAMARA`，立即政治/動亂 0。後續才會開始聯繫，不能此幕讓莎莉雅或塔馬拉突然找到尼爾斯。
8. CG04-01/02 與 33/34 互斥；29 只在 AAAAA、30 只在 CCCCC；混合結果沿用議事室 BG/CG21。每張 CG 是一張 16:9；未生成時可用 BG+對白作 fallback。
9. 所有委託均只求自願轉達善意，不要求教會交出難民私人名冊，沒有證據顯示教會收留尼爾斯。本幕不出現尼爾斯本人。
10. 角色視覺：Kara 請引用 `../02_Character_Reference/KARA_KAZIMIR_USER_ORIGINAL.jpeg`；Finley 不得有非人外形；Olivia 未加冕不戴冠；Alinda 灰金低馬尾；Miyer 成年金髮女性。

11. 五個談判點必須沿劇情分散呈現，SC07 的商隊資料授權不可被 SC09 的運輸協議取代；SC08 的兩家聯絡擔保不可與 SC10 史料核查合併。一次確認只結算各自選項一次，之後讀存檔不可重複發放。
