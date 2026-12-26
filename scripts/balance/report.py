import csv,json,os,statistics
from collections import Counter,defaultdict
from pathlib import Path
from tempfile import gettempdir

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'docs/balance'
CONTENT=ROOT/'content'
CORE=ROOT/'packages/narrative-core'
MANIFEST=json.loads((CONTENT/'manifests/story.json').read_text(encoding='utf-8'))
OVERRIDES=json.loads((CORE/'alpha-balance.json').read_text(encoding='utf-8'))
PLAN=json.loads((CONTENT/MANIFEST['planningFile']).read_text(encoding='utf-8'))
DIMS=('ps','unrest','alinda','shalia','tamara','finley')
PEOPLE=DIMS[2:]
SCENES={}
for chapter in MANIFEST['chapters']:
    if chapter.get('file') and chapter['status']!='DEMO_ONLY':
        for scene in json.loads((CONTENT/chapter['file']).read_text(encoding='utf-8'))['scenes']:
            SCENES[scene['id']]=scene
POLITICAL={x['id']:x for x in MANIFEST.get('politicalEvents',[])}
RANDOM={x['id']:x for x in MANIFEST.get('randomActs',[])}

def compact(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':')) if obj else ''

def csv_write(name, rows):
    with (OUT/name).open('w',encoding='utf-8-sig',newline='') as file:
        writer=csv.DictWriter(file,fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)

def patch_numeric():
    rows=[]
    for patch in OVERRIDES:
        scene=SCENES[patch['scene']]
        effect=scene
        for part in patch['path']:
            effect=effect[part]
        assert effect['delta']==patch['before'] and effect['type']==patch['type']
        effect['delta']=patch['after']
        path=patch['path']
        rows.append(dict(chapter=scene['chapter'],act=scene['act'],scene=scene['id'],
            choice=scene['choices'][path[1]]['id'] if path[0]=='choices' else '',
            effect='/'.join(map(str,path)),metric=patch.get('key',patch['type']),
            before=patch['before'],after=patch['after'],reason=patch['reason']))
    return rows

def summarize_effects(effects):
    sums=Counter()
    flags={}
    other=[]
    for e in effects:
        kind=e['type']
        if kind in ('points','unrest','clear'):
            sums[{'points':'ps','unrest':'unrest','clear':e.get('key')}[kind]]+=e['delta']
        elif kind=='flag':flags[e['key']]=e['value']
        else:other.append(e)
    return sums,flags,other

def audit_rows():
    rows=[]
    def add(*,chapter,act='',scene='',event='',phase,choice='',route='',when=None,effects=(),exclusive='',receipt='',repeat_risk='',source=''):
        sums,flags,other=summarize_effects(effects)
        rows.append(dict(chapter=chapter,act=act,scene=scene,event=event,phase=phase,
            choice=choice,route=route,conditions=compact(when),
            **{dim:sums[dim] for dim in DIMS},flag_writes=compact(flags),other_effects=compact(other),
            mutually_exclusive=exclusive,receipt=receipt,repeat_risk=repeat_risk,source=source))
    for scene in SCENES.values():
        sid=scene['id']
        eid=scene.get('politicalEventId') or scene.get('randomActId','')
        event=POLITICAL.get(eid) or RANDOM.get(eid)
        gate=dict(scene=scene.get('availableWhen'),next=scene.get('nextWhen'))
        if event:
            gate['event']=event if eid.startswith('RPE') else dict(anchors=event['anchors'],window='EP04–09')
        data=dict(chapter=scene['chapter'],act=scene['act'],scene=sid,event=eid,
                  route=scene.get('entryTarot') or (event or {}).get('route',''),source=scene.get('source',''))
        add(**data,phase='scene',when=gate,exclusive=eid if eid else '')
        for c in scene['choices']:
            add(**data,phase='choice',choice=c['id'],when={'scene':gate,'choice':c.get('when')},
                effects=c['effects'],exclusive='choice:'+sid,receipt='decisionLog',repeat_risk='單輪同一選擇場景一次')
            if c.get('survivalEffects'):
                add(**data,phase='choice_survival',choice=c['id'],when={'scene':gate,'choice':c.get('when')},
                    effects=c['survivalEffects'],exclusive='choice:'+sid,receipt='decisionLog')
            for p in c.get('previewEffects',[]):
                add(**data,phase='affordability_preview',choice=c['id'],when=p['when'],effects=p['effects'],
                    exclusive='choice:'+sid,repeat_risk='支付預檢，非實際入帳')
        for kind in ('completionEffects','settlements','entryFlagSettlements'):
            entries=scene.get(kind,[])
            if isinstance(entries,dict):entries=[entries]
            for i,entry in enumerate(entries):
                add(**data,phase=f'{kind}.{i}',when={'scene':gate,'effect':entry['when']},effects=entry['effects'],
                    receipt='依條件與同場旗標',repeat_risk='核對條件、先後順序及後續旗標；不假設互斥')
        for key,val in (scene.get('completionFlags') or {}).items():
            add(**data,phase='completion_flag',effects=[dict(type='flag',key=key,value=val)],receipt='同值寫入')
        for x in ([scene['entryClearSnapshot']] if 'entryClearSnapshot' in scene else [])+scene.get('entryClearSnapshots',[]):
            add(**data,phase='entry_clear_snapshot',effects=[dict(type='snapshot',**x)],receipt='旗標為 -1 才寫入')
    for ch in MANIFEST['chapters']:
        if e:=ch.get('entryEffects'):
            add(chapter=ch['id'],phase='chapter_entry_effects',when=e['when'],effects=e['effects'],receipt='路線條件')
    for ch in PLAN['chapters']:
        if ch['id'] in ('PROLOGUE','EP12'):continue
        for band in PLAN['rules']['resource']['bands']:
            add(chapter=ch['id'],phase='upkeep',when=band,effects=[dict(type='points',delta=-band['cost'])],
                exclusive='upkeep:'+ch['id'],receipt='campaign.upkeep',repeat_risk='每章一次')
    for event in RANDOM.values():
        for branch in event['outcomes']:
            add(chapter='EP04–EP09',event=event['id'],scene=event['end'],phase='random_character_outcome',
                choice=branch['first']+'+'+branch['second'],when=dict(anchors=event['anchors'],result=branch),
                effects=[dict(type='clear',key=event['character'],delta=1)] if branch['success'] else [],
                exclusive=event['id']+'；每章至多一個角色委託',receipt='randomActs.records',
                repeat_risk='單輪一次，CLEAR 受角色上限截斷')
    for event in PLAN['events']:
        for part in event['parts']:
            add(chapter=str(event.get('chapters')),act=part.get('actId'),event=event['id'],
                phase='plan_only_character_part',when=part,
                repeat_risk='規劃資料；不可當成正式 GameState.clear 收益',source=compact(event.get('source')))
    initial=PLAN['rules']['resource'].get('initial')
    add(chapter='PROLOGUE',phase='initial_state',effects=[
        dict(type='points',delta=initial or 50),dict(type='unrest',delta=PLAN['rules']['unrest']['initial']),
        *(dict(type='clear',key=k,delta=1) for k in PEOPLE),
        dict(type='legacyPoliticalScore',value=60)],receipt='initialState')
    return rows

def get_trials(mode):
    results=[]
    for batch in (('before','before-extra') if mode=='before' else ('after-release',)):
        p=Path(gettempdir())/f'lioness-balance-{batch}.path'
        if p.exists():
            results.extend(json.loads(Path(p.read_text(encoding='utf-8')).read_text(encoding='utf-8')))
    return results

def distribution(rows):
    result={}
    for k in DIMS:
        a=sorted(row[k] for row in rows)
        if a:
            result[k]=dict(min=a[0],p10=a[int((len(a)-1)*.1)],median=statistics.median(a),
                p90=a[int((len(a)-1)*.9)],max=a[-1])
    return result

def summarize(runs):
    groups=defaultdict(list)
    for row in runs:
        groups[row['route']].append(row)
        groups[row['route']+'/'+row['strategy']].append(row)
    results={}
    for key,trials in groups.items():
        levels=defaultdict(list)
        for t in trials:
            for c,v in t['chapters'].items(): levels[c].append(v)
        results[key]=dict(samples=len(trials),endings=dict(Counter(x['ending'] for x in trials)),
            final_all=distribution([x['final'] for x in trials]),
            final_route=distribution([x['final'] for x in trials if x['ending'].startswith({'STAR':'S','CHARIOT':'C','TOWER':'T'}[x['route']])]),
            chapter_end={ch:dict(samples=len(x),distribution=distribution(x)) for ch,x in sorted(levels.items())},
            blocks=[dict(scene=k[0],error=k[1],count=n) for k,n in Counter(
                (x['position'],x.get('error')) for x in trials if x['ending']=='BLOCKED').most_common()])
    return results

CONDITIONS={
 'S01':'PS 1–44，F≤7，UR≤90；低 PS 先於零 CLEAR','S02':'PS≥45，F>0，A=0，UR≤90',
 'S03':'PS≥45，F=0，UR≤90','S04':'PS≥45，F>0、A>0、T=0，UR≤90',
 'S05':'PS 1–44，F>7，UR≤90','S06':'PS=45 且未觸發壞結局，或 PS>45、四人合計≤10 且未觸發正史或壞結局',
 'S07':'PS>45 且 CLEAR 合計>10；排除 S08 與壞結局','S08':'PS≥100、UR≤50、A=7、F=10、T≥3、S≥3',
 'S09':'UR>90 與 PS>0','C01':'A/T/F>0、PS 1–44、F≤7、UR≤90',
 'C02':'A=0、F>0、UR≤90','C03':'T=0、A/F>0、UR≤90','C04':'F=0、UR≤90',
 'C05':'A/T/F>0、PS 1–44、F>7、UR≤90','C06':'A/T/F>0、UR≤90、PS≥45 且非 C07',
 'C07':'A/T/F>0、UR≤90、PS>45 且 CLEAR 合計>10','C08':'UR>90 與 PS>0',
 'T01':'高塔 S=F=0 啡爾斯敦，艾莉救援完成 EP11','T02':'T=0 奧特丹流亡，神聖來源',
 'T03':'T=0 奧特丹流亡，世界來源','T04':'卡拉丁・德羅格完成 EP11 偏安',
 'T05':'卡巴剛得完成 EP11 復國','GAME_OVER':'實際交易或扣款邊界 PS=0',
 'RETURN_TO_TITLE':'EP06 既有離場與二次確認，獨立於 22 張正位卡',
}
ZERO={'S02':'艾琳達','S03':'芬利','S04':'塔瑪拉','C02':'艾琳達','C03':'塔瑪拉','C04':'芬利',
      'T01':'莎莉亞與芬利','T02':'塔瑪拉','T03':'塔瑪拉與世界線的莎莉亞'}

def write_reports(stats,checks,changes):
    before,after=stats['before'],stats['after']
    def fmt(group,key):
        d=group.get(key)
        return '—' if not d else f"{d['min']} / {d['p10']} / {d['median']:g} / {d['p90']} / {d['max']}"
    def endings(group):
        return '、'.join(f'{k} {v}' for k,v in sorted(group['endings'].items()))
    routes={'STAR':'星星','CHARIOT':'戰車','TOWER':'高塔'}
    counted=[c for c in checks if c['ending'][0] in 'SCT']
    witnessed=sum(c['status']=='合法開局重播' for c in counted)
    impossible=[c['ending'] for c in counted if c['status']=='零值不可達']
    pending=[c['ending'] for c in counted if c['status']=='未取得合法證據']
    report=[
      '# 《母獅帝國》Alpha 前置全局數值平衡', '',
      f'共調整 {changes} 筆既有數值。調整前後各執行 {stats["counts"]["before"]:,} 與 {stats["counts"]["after"]:,} 局，'
      f'其中抵達遊戲終點的局數分別為 {stats["actual_terminals"]["before"]:,} 與 {stats["actual_terminals"]["after"]:,}。'
      '正式遊戲的 22 張結局中，使用合法開局及對應選項完整重播確認 '
      f'{witnessed} 張。零值不變量排除 {len(impossible)} 張，另有 {len(pending)} 張尚待合法見證。', '',
      '## 生效的數值調整', '',
      '- 第四章早期支出與第七章神聖線必付救濟下修。戰車線教會支持的單次補點由 160 降為 40，仍是有條件的大額回報。',
      '- 一般政務的高額得失縮小。16 篇事件各有一條不需支出且能避免即刻增加動亂的處置。危機仍保留高成本、大幅降動亂與忽視後的重大惡化。',
      '- 固定人物事件只調整已存在的 CLEAR 獎勵。多人事件的觸發與互斥、成功旗標、隨機角色委託的 +1 和章節名額沿用現行資料。',
      '- PS 上限 1000、動亂區間 0–100、初值 50／30、章首費以及正式 Resolver 依現行設定運作。',
      '- 所有新數值集中在 alpha-balance.json。原場景 JSON 是基準，覆寫逐筆核對原值與類型，前後值及理由另列於 CSV。', '',
      '## 路線終點數值', '',
      '只統計確實抵達該路線 EP12 結局的紀錄。每格依序列出最小、P10、中位數、P90、最大。提前終止、不同路線或卡關各自出現在下一節。', '',
      '| 目標路線 | PS 調整前 | PS 調整後 | 動亂調整前 | 動亂調整後 |',
      '|---|---|---|---|---|',
    ]
    for route,label in routes.items():
        old,new=before[route]['final_route'],after[route]['final_route']
        report.append(f'| {label} | {fmt(old,"ps")} | {fmt(new,"ps")} | {fmt(old,"unrest")} | {fmt(new,"unrest")} |')
    report+=['','## 人物 CLEAR','',
             '範圍為有抵達同一路線終點的抽樣最小值與最大值。起始值 1 與上限 7、6、6、10 為靜態界線，並非每條路線都達得到各上限。'
             '角色好感、政治支柱旗標、計畫事件完成度及舊 politicalScore 都是不同來源。只有 GameState.clear 供現行數值 Resolver 使用。','',
             '| 目標路線 | 艾琳達前 → 後 | 莎莉亞前 → 後 | 塔瑪拉前 → 後 | 芬利前 → 後 |',
             '|---|---|---|---|---|']
    def span(group,k):
        d=group.get(k)
        return '—' if not d else f"{d['min']}–{d['max']}"
    for route,label in routes.items():
        old,new=before[route]['final_route'],after[route]['final_route']
        report.append(f'| {label} | '+' | '.join(f'{span(old,k)} → {span(new,k)}' for k in PEOPLE)+' |')
    report+=['','## 十種策略與結局分布','',
             '每個路線意圖與策略使用同一組固定種子。高塔意圖樣本測試兩種政治出身，世界出身目前可能被鎖回戰車，故如實列在分布裡。純隨機策略也以選盟及分流作為路線設定，其餘從合法選項隨機選擇。'
             '「無隨機」是關閉事件觸發的壓力比較，與正式流程見證分開。所有可達性證據以前台既有規則及正常事件排程重播。','',
             '| 路線意圖 | 調整前 | 調整後 |','|---|---|---|']
    for route,label in routes.items():
        report.append(f'| {label} | {endings(before[route])} | {endings(after[route])} |')
    report+=['','普通與穩健策略另列如下。模擬反映一組可重現的選擇偏好，分布是診斷資訊，不能當作玩家實測機率。','',
             '| 路線與策略 | 調整前 | 調整後 |','|---|---|---|']
    for route,label in routes.items():
        for strategy,zh in [('steady','穩健'),('ordinary','普通'),('noRandom','無隨機')]:
            key=f'{route}/{strategy}'
            report.append(f'| {label}／{zh} | {endings(before[key])} | {endings(after[key])} |')
    ordinary_star=after['STAR/ordinary']
    ordinary_chariot=after['CHARIOT/ordinary']
    report+=['',f"普通策略的 S06 為 {ordinary_star['endings'].get('S06',0)}／{ordinary_star['samples']}，"
              f"C06 為 {ordinary_chariot['endings'].get('C06',0)}／{ordinary_chariot['samples']}。"
              '兩線在此策略模型仍偏向好結局，應列為 Alpha 實測項目。',
             '','## 各章趨勢','',
             '下表使用普通玩家策略的章末中位數，僅納入實際走到該章章末的局。完整 JSON 含所有路線、策略、章別、樣本數、分位及觀測極值。'
             '靜態局部包絡另存於 JSON，逐章累計每個正負效果一次，保留互斥與條件造成的高估；它與引擎實際觀測極值分開。','',
             '| 路線意圖 | 章節 | PS 前 → 後 | 動亂前 → 後 |','|---|---|---|---|']
    for route,label in routes.items():
        old,new=[v[route+'/ordinary']['chapter_end'] for v in (before,after)]
        for ch in sorted(set(old)|set(new)):
            def mid(values,dim):
                return str(values[ch]['distribution'][dim]['median']) if ch in values else '—'
            report.append(f'| {label} | {ch} | {mid(old,"ps")} → {mid(new,"ps")} | {mid(old,"unrest")} → {mid(new,"unrest")} |')
    report+=['','## 定向驗證','',
             '合法見證從初始狀態出發，完整重播每一場。另在走到有結算的場景時連續重讀，檢查重複結算。未走到的條件分支仍以盤點表列出。','',
             '| 案例 | 種子 | 結果 | PS | 動亂 | 艾琳達／莎莉亞／塔瑪拉／芬利 | 重複入帳異常 |',
             '|---|---:|---|---:|---:|---|---|']
    for key in ('S05','C05','S08','S09','C08','T04','T05','GAME_OVER','NO_RANDOM_STAR','NO_RANDOM_CHARIOT'):
        if record:=stats['directed_checks'].get(key):
            v=record['final']
            counts='／'.join(str(v[name]) for name in PEOPLE)
            repeat='、'.join(record.get('repeatAnomalies',[])) or '未見'
            report.append(f"| {key} | {record['seed']} | {record['ending']} | {v['ps']} | {v['unrest']} | {counts} | {repeat} |")
    report+=['','## 正式規則核對及作者待決','',
             '- 真實章末快照採當前 PS、動亂及四人 CLEAR。PS 歸零為獨立失敗，S09／C08 走 UR>90 優先。星星低 PS 逆轉先於零 CLEAR；戰車先看零 CLEAR，再看低 PS 逆轉。',
             '- S08 採現有 PS≥100、UR≤50、A=7、F=10、T≥3、S≥3。現行 Resolver 沒有另外讀取獨立的正史旗標。',
             '- 世界來源在莎莉亞大於 0 時會入戰車，神聖來源可經幕間的正式不出征選項進高塔。復國與偏安沿用高塔主線實際分支記錄；艾琳達 CLEAR 的接應門檻不等同結局判定。流亡與死神仍使用實際歷史收據。',
             '- 下列結局需要正式遊戲中目前取得不到的 CLEAR 零值。可在單元測試造出條件以檢查 Resolver，但這些測試沒有列為可達。'
             ' '+('、'.join(impossible) or '無')+'。',
             '- 部分主線選項群在點數不足時全部停用。另有正點數低於下一章章首費的「處理尚未定案」狀態。兩種都在 JSON 逐位置計數；前者需要作者確認可合法退場或替代支出，後者需要決定章首欠費規則。',
             '- CSV 區分已結算選項、章首費收據、事件收據、劇情旗標條件、純顯示／支付預檢，以及未進正式流程的計畫人物事件。',
             '', '## 重現方式','',
             '從專案根目錄執行以下命令。模擬從正常初始狀態出發，只操作既有選項與接續入口。抽樣可略過無結算、無條件、無邀請的線性敘事；結局見證逐場走正式引擎並核對最終收集 ID。','',
             '```powershell',
             'node --import tsx scripts/balance/run.ts before 180 10',
             'node --import tsx scripts/balance/run.ts before-extra 90 6 180',
             'node --import tsx scripts/balance/run.ts after-release 270 12',
             'node --import tsx scripts/balance/evidence.ts',
             'python -X utf8 scripts/balance/report.py',
             '```','',
             '## 修改檔案','',
             '- 執行檔與數值資料：`packages/narrative-core/alpha-balance.ts`、`alpha-balance.json`。',
             '- 載入及本機建置：`scripts/load-content.ts`、`apps/web-vn/src/engine/load.ts`、`content/manifests/story.json`、`scripts/stage-ep10-act05.ts`，以及其產生的本機 dist/public 場景、清單與前端入口。',
             '- 模擬與稽核：`scripts/balance/play.ts`、`worker.ts`、`run.ts`、`evidence.ts`、`report.py`。',
             '- 針對性驗證：`tests/unit/alpha-balance.test.ts`、`tests/unit/political-events.test.ts`。',
             '- 輸出：`docs/balance` 的六份交付檔與 `ending_witnesses.json`。',
             '- 回復數值時關閉正式載入的 Alpha 覆寫，使用原場景資料與 `balance_changes.csv` 核對。現有已結算的存檔進度和終局快照照舊載入。',
    ]
    (OUT/'BALANCE_REPORT.md').write_text('\n'.join(report)+'\n',encoding='utf-8')
    readiness=[
      '# 《母獅帝國》Alpha 準備狀態','',
      '## 可進行測試的部分','',
      f'- 本機 Alpha 版已完成數值載入。已確認 {witnessed}／22 張正式結局有從正常開局重播的合法路徑。',
      '- 事件一次結算、低點數可作出零成本止損決定、PS 歸零退場，以及舊存檔的現行欄位格式均可進行測試。',
      '- Alpha 建議追蹤實際玩家如何選擇治理與人物事件，特別是普通結局比例、轉入高塔的理由和中段支出壓力。','',
      '## 完整驗收尚待作者決議','',
      f'- CLEAR 零值：{"、".join(impossible) or "無"}。',
      '- 普通玩家策略中，星星與戰車的普通結局仍少於好結局。將普通結局的可辨識度和取得頻率列為 Alpha 觀察項目。',
      '- 決定是否及如何提供已有敘事支持的 CLEAR 歸零途徑。尤其是世界來源進高塔、奧特丹流亡與啡爾斯敦。',
      '- 決定低點數無合法選項及章首欠費時的處理。數值調整只能縮小卡關區間。',
      '- 這一輪只製作本機 Alpha，GitHub Pages 仍使用上一版。完整結局可達性通過前，報告狀態為「可開始測試，未達完整驗收」。','',
      '詳見 [完整平衡報告](BALANCE_REPORT.md)、[模擬數據](balance_simulation.json) 與 [結局可達性表](ending_reachability.csv)。',
    ]
    (OUT/'ALPHA_READINESS.md').write_text('\n'.join(readiness)+'\n',encoding='utf-8')

def main():
    changes=patch_numeric()
    csv_write('balance_changes.csv',changes)
    audit=audit_rows()
    csv_write('balance_audit.csv',audit)
    before,after=get_trials('before'),get_trials('after')
    proof_path=OUT/'ending_witnesses.json'
    witnesses=json.loads(proof_path.read_text(encoding='utf-8')) if proof_path.exists() else {}
    checks=[]
    for id,condition in CONDITIONS.items():
        record=witnesses.get(id)
        counts=[sum(x['ending']==id for x in trials) for trials in (before,after)]
        checks.append(dict(ending=id,condition=condition,before_count=counts[0],after_count=counts[1],
            status='合法開局重播' if record else '零值不可達' if id in ZERO else '未取得合法證據',
            evidence=f"{record['route']}/{record['strategy']}/{record['seed']} → {record['position']}" if record else '',
            reason=ZERO[id]+' CLEAR 從 1 起算，正式效果均不減 CLEAR' if id in ZERO else
             '基準演算不寫旗標，由實際選項和遊戲結局收集機制進入' if record else '不能由抽樣缺席推論不可達'))
    csv_write('ending_reachability.csv',checks)
    stats=dict(seed_start=202612260,counts={'before':len(before),'after':len(after)},
        actual_terminals=dict(before=sum(x['ending']!='BLOCKED' for x in before),after=sum(x['ending']!='BLOCKED' for x in after)),
        hard_limits=dict(ps=[0,1000],unrest=[0,100],alinda=[1,7],shalia=[1,6],tamara=[1,6],finley=[1,10]),
        before=summarize(before),after=summarize(after),reachability=checks,
        directed_checks={k:{f:v[f] for f in ['route','strategy','seed','ending','final','repeatAnomalies'] if f in v} for k,v in witnesses.items()})
    envelopes=defaultdict(lambda:{k:[0,0] for k in DIMS})
    for row in audit:
        if row['phase'] in ('affordability_preview','initial_state','plan_only_character_part'):continue
        for dim in DIMS:
            qty=row[dim]
            envelopes[row['chapter']][dim][qty>0]+=qty
    stats['local_effect_envelopes_ignoring_exclusivity']=envelopes
    (OUT/'balance_simulation.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    write_reports(stats,checks,len(changes))
    print(stats['counts'],stats['actual_terminals'],len(audit),'audit rows')

if __name__=='__main__':main()
