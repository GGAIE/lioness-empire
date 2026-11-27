# QA Test Matrix

| Case | Path | Expected result |
|---|---|---|
| 01 | Non-World save | ACT03 World 不開啟 |
| 02 | No Secretary Seal | FINLEY 路線選項不顯示 |
| 03 | Valid Secretary Seal | FINLEY 路線無問答、0 PS、自動得到所在地 |
| 04 | AYLA A1=B A2=B A3=C | 扣 40 一次，INFO_SUCCESS=true，可進 M02 |
| 05 | AYLA 每關任一錯誤 | 扣 40 不退；INFO_SUCCESS=false；M02 不顯示 |
| 06 | AYLA 支付後讀檔再進 | `costPaid` 防止重扣 |
| 07 | AYLA PS=40 或不足 | 扣費觸及 0 時由全域 Bad End 接手，不顯示後續場景 |
| 08 | HEBE H1=B H2=B H3=B | 0 PS，資訊成功，記長期人脈但不創造土地或席次 |
| 09 | HEBE 每關任一錯誤 | 資訊失敗，無其他來源重試 |
| 10 | 所有情報管道成功 | 尼爾斯所在地都是 KAZIMIR，但血緣真相 unknown |
| 11 | M02_A + AYLA | ACT03_SUCCESS=true + 艾拉尾聲，保留人情成本 |
| 12 | M02_A + HEBE | ACT03_SUCCESS=true + 赫碧尾聲 |
| 13 | M02_A + FINLEY | ACT03_SUCCESS=true + 芬利尾聲 |
| 14 | M02_B 任一來源 | 額外尋人三段完整演出、找不到尼爾斯、成本−12暫定、失敗 |
| 15 | M02_C 任一來源 | 卡拉拒絕越權要求，第九團地方矛盾、成本−22暫定、失敗 |
| 16 | M02_B/C + AYLA | 前段 40 + 末端成本可累計；後者 0 點優先全域失敗 |
| 17 | 全部線 | 尼爾斯畫面／配音／人物設定**均不存在** |
| 18 | 全部線 | 父親 EP09 仍存活，遺囑只表示事先安排 |
| 19 | M02_C | 卡拉不叛變、不成敵人、不交出尼爾斯 |
| 20 | Success and failure | EP10 前置狀態對接，不能提早公布血緣結果 |
| 21 | CG | 每個 ID 只一張獨立 prompt，分支資產不亂載入 |
| 22 | 角色視覺 | 赫碧原圖與卡拉 v0.1 圖正確存在；其餘等待專案正式圖 |
| 23 | UI | 正式版不直接揭露政治點數、正解或成功徽章 |
| 24 | 回退/儲存 | 不能靠反覆選擇同一段刷免費情報或規避成本 |
