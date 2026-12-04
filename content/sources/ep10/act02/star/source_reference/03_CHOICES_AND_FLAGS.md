# 03｜選項、事件與旗標

## 有效選項設計（DRAFT，未核准數值不得執行）
ACT01/04：無有效選項；可有純對話三選一，全部0政治、0動亂、0 CLEAR、0永久旗標。ACT02可規劃軍功與補償、救濟、領主利益三組政治選項。ACT05只推進事件，不結算尼爾斯。不得為了增加選項量新增隱藏好感或無來源政治規則。

| ID提案 | 場景 | A | B | C | 效果 |
|---|---|---|---|---|---|
| P02_01 | ACT02 SC02 | 優先核定傷兵與復員 | 依既有軍務程序分期 | 先給軍功承諾、延後核銷 | PS/動亂待核准 |
| P02_02 | ACT02 SC03 | 王室與教會共同確認救濟 | 延續既定地方救濟程序 | 先承諾擴大、暫無配套 | PS/動亂待核准 |
| P02_03 | ACT02 SC04 | 按已核定制度記錄各方進展 | 暫不增加新承諾 | 口頭允諾但不明定權責 | PS/動亂待核准；不能改既成席次 |
| M03_01 | ACT03 SC03B | 授永久王室秘書印 | 與芬利共同協調 | 王室自行處理 | A寫現有印旗標；B進談判；C本次不通過；精確點數待核准 |
| M03_02 | ACT03 SC04B | 保障既有合規代表權 | 保留提案待核對 | 未協商便否決其利益 | 談判結果待核准 |
| M03_03 | ACT03 SC05B | 依資格協調新家族 | 保留現有席次先確認 | 直接作未授權承諾 | 談判結果待核准 |
| M03_04 | ACT03 SC06B | 兼顧其他學派並確認代表程序 | 延後未決部分 | 只保障兩大集團而忽略其他 | 談判結果待核准 |

以上選項標籤為新草案，不可將A固定視為正確或硬設 +/- 點數。已有印分支不出現任何有效選項、不消耗PS；新授印是一次有效選項，該選項本身數值尚未核定，後續自動協調無額外選項。協調成功只記一次事件完成，不因秘書印或重播重複累加。無印共同協調成功不授印。失敗不扣除此前CLEAR。

## 資料欄位（先映射既有，禁止平行計分器）
| 欄位 | 讀寫及語義 |
|---|---|
| `ROUTE_06` / `TAROT_ROUTE` | 只讀 SACRED / STAR |
| `FINLEY_SECRETARY_SEAL` | 既有永久旗標；SC03B選A才新增true，不重設false |
| `ACT04_NILS_INTERMEDIARY` | EP09既有，只讀 SHALIA/TAMARA；缺失請核對存檔，不亂選 |
| `AIVIS_TRIUMPH_RETURN` | SC02後，事實旗標（新ID提案） |
| `SHALIA_RETURNED` | SC02後，事實旗標（新ID提案） |
| `AIVIS_SUCCESSION_DEFERRED` | SC07後，只是暫停競爭 |
| `STAR_MAGIC_SEATS_RESOLVED` | ACT03協調完成（不可用於宣稱增席） |
| `STAR_EP10_FINLEY_CLEAR` | ACT03事件完成標記；對接既有事件計分規則，最多一次 |
| `STAR_EP10_FINLEY_RESOLUTION` | AUTO_EXISTING_SEAL / AUTO_NEW_SEAL / JOINT_SUCCESS / JOINT_FAILED / ROYAL_ONLY；提案 |
| `ELVIR_ABDICATION_INTENT` | ACT04 SC03後，僅意願，不改正式王室身份 |
| `DRAGON_THROAT_PROBE_TRANSFERRED` | ACT05 SC03後，生前交付 |
| `GERHARD_DEAD` | ACT05 SC05後，死亡事實 |
| `NILS_FACTION_INVOLVED` | ACT05 SC07後，黨羽造成死亡；非本人定罪 |
| `NILS_EVENT_PENDING_EP11` | ACT05結尾，延續EP11，不寫成功／失敗或最終CLEAR |

## EP11 唯一交接（不實作EP11）
保存既有PS、動亂、所有角色CLEAR、秘書印、議席協調結果、艾維斯暫停競爭、讓位意願、尼爾斯聯絡管道與未完成狀態、龍喉探針與格哈德死亡。EP11才正式登基、檢驗芬利與逆位資格、完成尼爾斯事件。秘書印是逆位必要資格之一，不單獨保證逆位，也不能由EP10直接覆蓋結局。EP12不改動。
