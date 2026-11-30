# EP10 ACT02 才分線：Codex 交接規格

**警告：舊版企劃把東線增援放在 EP09 直接鎖 Tarot；本次使用者已改定為「幕間軍事決定，EP10 ACT02 正式分線」。**

```ts
// 〈東線告急〉幕間 ACT04 SC08 執行
function decideRescue(shaliaClear: number, answer?: 'A'|'B') {
  if (shaliaClear === 0) return 'NO_OFFER';
  if (shaliaClear >= 1 && answer === 'A') return 'DISPATCHED';
  if (shaliaClear >= 1 && answer === 'B') return 'HELD';
  throw new Error('Missing or invalid rescue choice');
}

// 幕間不得執行 setTarotRoute()。
// EP10 ACT01：條件讀取 EAST_RESCUE 以演出不同戰況前奏，不再選增援。
// EP10 ACT02：演完「結果揭露」劇情，且只在此處正式鎖定：
function resolveTarotAtEP10ACT02(eastRescue: string) {
  if (eastRescue === 'DISPATCHED') return 'STAR';
  if (eastRescue === 'HELD' || eastRescue === 'NO_OFFER') return 'TOWER';
  throw new Error('Missing prior interlude rescue status');
}
```

## 劇情與畫面限制

- `DISPATCHED` 不意味救援毫無損失，只代表第三團及時投入救援方向，ACT02 需演出對應戰況結果，後進 Star。
- `HELD` 指奧莉薇雅明確要求第三團加強自己領地防禦；`NO_OFFER` 指莎莉雅 CLEAR=0，根本沒有提議出兵。兩者 Tower 的責任內涵不同，後續對白可分開讀。
- Tower 莎莉雅的**後續自主攔截**是敵軍突破後為保護王都的另一場軍事行動；不需要把本幕的留守改寫成先前已出兵。
- 王儲艾維斯合法、有能力。前線崩潰來自戰略與補給現實；其甲冑若後續被送回，亦不能確認他已死亡。
- `SHALIA_CLEAR` 是讀取以前角色事件的累積完成度，不是此幕情緒、好感或臨時獎懲。此次不加 CLEAR。
- 舊 `TAROT_ROUTE_LOCK` 若會在 EP09 自動觸發，應搬遷或旁路該 hook，避免雙重結算。
