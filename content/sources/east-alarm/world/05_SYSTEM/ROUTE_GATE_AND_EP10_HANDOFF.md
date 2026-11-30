# World 幕間：唯一路線門檻與 EP10 ACT01 銜接

## 最新使用者決議（覆蓋舊版 World YES/NO）

1. World 線原本散見各來源的「增援 YES/NO」主選項 **撤銷**。
2. 領主們強力支持奧莉薇雅，王室已集結志願軍，莎莉雅第三騎士團 **固定領軍、固定出發**。
3. 只有 `莎莉雅事件 CLEAR == 0` 才可由 World 進入 Tower；`CLEAR > 0` 進入 Chariot。
4. 勝敗直到 **EP10 ACT01** 才向玩家揭曉。幕間不得播放提前勝利或敗北片段。
5. Sacred 線沿用自己的一套增援判定，**不要連帶修改**。
6. 本門檻不是全局「莎莉雅最後的生死」規則。既有 Tower 犧牲線仍由 EP10 後續情節處理，不在本幕寫死莎莉雅死亡。

## 建議旗標語義（非現有鍵名的保證）

- 讀取：既有主路線（必須 `WORLD`）、既有 `SHALIA_CLEAR`（莎莉亞＝莎莉雅的別名）、ACT05 已收到東線急報及其政治資源結果。
- 幕間 ACT01 SC02 寫入 `WORLD_VOLUNTEER_ASSEMBLY_STARTED`。
- 幕間 ACT02 SC02 寫入 `WORLD_VOLUNTEER_FORCE_FORMED`。
- 幕間 ACT03 SC02 寫入 `WORLD_VOLUNTEER_COMMANDER='SHALIA'`、`WORLD_VOLUNTEER_COMMAND_AUTHORIZED`。
- 幕間 ACT05 SC02 寫入 `WORLD_VOLUNTEER_FORCE_DISPATCHED`、`WORLD_INTERLUDE_COMPLETED`。
- **不**在幕間寫入戰果或公布最終路線。若引擎要求預計路線，可寫唯讀內部「未揭露門檻」，不可暴露給 UI 或不同 CG。
- EP10 ACT01 第一段戰報才依既有 `SHALIA_CLEAR` 定出路線：`0 -> TOWER`、`>=1 -> CHARIOT`。
- `SHALIA_CLEAR` 缺失／null／非法值，應報存檔遷移錯誤，不得默認為 0，否則舊檔會錯誤進 Tower。

## 實作示例（需對照實際 GameState schema 映射）

```js
function finishWorldInterlude(state) {
  if (state.mainRoute !== 'WORLD') throw new Error('Wrong main route');
  state.worldVolunteerForceFormed = true;
  state.worldVolunteerCommander = 'SHALIA';
  state.worldVolunteerDispatched = true;
  state.worldInterludeCompleted = true;
  // 不在這裡設定 TAROT_ROUTE，也不顯示出征成敗
}

function openEP10Act01World(state) {
  if (!state.worldVolunteerDispatched) throw new Error('World departure was not completed');
  const clear = state.characterEvents?.SHALIA_CLEAR; // 請映射既有正式欄位
  if (!Number.isInteger(clear) || clear < 0) throw new Error('SHALIA_CLEAR missing or invalid');
  const outcome = clear === 0 ? 'DEFEATED' : 'HELD';
  state.worldExpeditionOutcome = outcome;
  state.tarotRoute = clear === 0 ? 'TOWER' : 'CHARIOT';
  return outcome; // 在 ACT01 對應戰報正式揭露
}
```

## EP10 ACT01 銜接短劇本（非幕間提前播放）

**共同開場：** 奧莉薇雅在王都等遠征軍的第一份正式回報，莎莉雅的軍令回函已經過了原本預計抵達的時間。芬利持一份前線印璽完整的戰報進門。這個演出只在 EP10 ACT01，不能放入 ACT02 SC03。

### `SHALIA_CLEAR >= 1` → Chariot
芬利：「殿下，遠征軍已經和艾維斯殿下的部隊會合。」
奧莉薇雅：「……成功了？」
芬利：「東線仍然危險，但他們穩住了原先最吃緊的防區。第三團和領主志願軍終於把補給與聯絡接在同一條線上。」
奧莉薇雅：「艾維斯呢？」
芬利：「正重新整理部隊。等他回到王都，您大概還是得跟他談王權。」
奧莉薇雅：「至少我們有機會坐著談了。」
【鎖定 Chariot，但不等於東線戰爭已全面勝利，也不等於兄妹政爭已解決】

### `SHALIA_CLEAR == 0` → Tower
芬利：「殿下，東線送來……遠征軍的殘存報告。」
奧莉薇雅：「殘存？」
芬利：「他們確實抵達，也確實投入戰鬥。但面對莫里森龍女帝的攻勢，原本各領地互不熟悉的編組接連失去聯絡，補給與協同無法維持，戰線迅速潰散。」
奧莉薇雅：「莎莉雅呢？」
芬利：「我們還沒有完整名單。第三團正試著收攏潰退部隊。」
【鎖定 Tower；先呈現潰敗，不在 ACT01 立即宣告莎莉雅死亡，也不能把艾維斯直接判成無能或已死】

## 戲劇因果
- `CLEAR=0` 的後果不是「莎莉雅不會打仗」，而是志願軍缺乏之前累積的地方信任、共同作戰與後勤協調基礎。在龍女帝的壓力下，這些弱點演變成連鎖潰敗。
- `CLEAR>=1` 不代表莎莉雅神奇加成，而是她已經建立足夠的跨部隊合作基礎，使遠征軍得以維持戰鬥力。
- World 的「領主支持」本身不因 CLEAR=0 而消失；軍事失敗不等於奧莉薇雅失去所有政治盟友。


## EP 層級修訂（v1.1）
本幕間是獨立 EP `EP_INTERLUDE_EAST_ALARM`，而非 `EP09` 下的一個 ACT；固定出征旗標於 `ACT05_SC02` 寫入，戰果仍僅在 `EP10_ACT01` 揭露。

## v1.2：五幕場景定址
固定出征在 ACT05_SC02；命令授權在 ACT03_SC02。幕間仍不讀取並公開遠征結局，EP10 ACT01 才依 CLEAR 判定。
