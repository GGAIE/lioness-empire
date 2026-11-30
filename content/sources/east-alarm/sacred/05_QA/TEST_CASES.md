# Codex 整合測試案例

| case | 前置 | ACT04 玩家選項 | 幕間 `EAST_RESCUE` | EP10 ACT02 正式路線 | 值變化 |
|---|---|---|---|---|---|
| 01 | Sacred, S CLEAR=0 | **沒有選項** | `NO_OFFER` | `TOWER` | 全 0 |
| 02 | Sacred, S CLEAR=1 | 同意莎莉雅出兵 | `DISPATCHED` | `STAR` | 全 0 |
| 03 | Sacred, S CLEAR=1 | 阻止、要求留守 | `HELD` | `TOWER` | 全 0 |
| 04 | Sacred, S CLEAR=6 | 同意莎莉雅出兵 | `DISPATCHED` | `STAR` | 全 0 |
| 05 | Sacred, S CLEAR=6 | 阻止、要求留守 | `HELD` | `TOWER` | 全 0 |
| 06 | Sacred, S CLEAR=0 | 不得渲染任何 R01 按鈕或鎖定提示 | `NO_OFFER` | `TOWER` | 全 0 |
| 07 | Sacred, S CLEAR>=1 | F01~F15 任意對白選擇 | 不受影響 | 不受影響 | 全 0 |
| 08 | Sacred, S CLEAR>=1 | 任意完成 15 組 F 選項 | 不重複取得莎莉雅或芬利 CLEAR | 不受影響 | 全 0 |
| 09 | Sacred, S CLEAR>=1 | 同意出兵 | 出兵畫面是從莎莉雅**自己的東北領地**出發 | `STAR` | 全 0 |
| 10 | Sacred, S CLEAR>=1 | 阻止出兵 | ACT05 出現龍女帝警告；未在幕間確認東線全滅 | `TOWER` | 全 0 |
| 11 | Sacred, S CLEAR=0 | 無出兵 | ACT05 出現龍女帝警告；莎莉雅沒有明言拒絕 | `TOWER` | 全 0 |
| 12 | Sacred, any | 任意結果 | ACT05 結束後仍是 Sacred 幕間之後 | **EP10 ACT02 前不鎖 Tarot** | 全 0 |

## 技術防呆

- 必須存在且僅存在一個 `EAST_RESCUE` 值；讀不到時不可默認成 `NO_OFFER` 造成錯誤高塔。
- `TAROT_ROUTE_LOCK` 原在 EP09 的 hook 必須移至 EP10 ACT02；沒有雙寫、沒有執行兩次。
- `SHALIA_CLEAR` 只能讀取既有完成次數，不轉換為好感值、不能因幕間增加。
- 不用「政治點數歸零→Bad End」攔截本幕原本為 0 的加減，既有全域結算若在幕外獨立成立則維持既有系統。
- 若外部 CG 缺圖，使用既有背景或佔位素材，不可錯用三視 PNG 當劇情 CG。

## v1.1 唯一人物設計參考驗收

- ZIP 內只有 `MIYER_TURNAROUND_USER_APPROVED_v1.1.jpg` 一張人物設計圖，不含其他角色 PNG/JPG/SVG。
- `CG_ASSET_MANIFEST.json` 只有 `characters` 含 `MIYER` 的 CG 才附 `reference_image`，檔案路徑存在。
- `CG-I-05`、`CG-I-06` 依使用者新提供的米椰爾三視（髮型、太陽飾件、衣裝配色、書袋）保持一致。
- 除人物圖引用與說明外，全部既有劇情文本、分支與選項保持 v1.0 邏輯。
