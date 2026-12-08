"""Grounded political cases v2.0: reviewed reader-text-only deltas, applied after EP10 Act05."""
from pathlib import Path
import json, sys, hashlib
from tempfile import gettempdir
ROOT=Path(__file__).resolve().parents[1]
TMP=Path(gettempdir())
BASE=json.loads((TMP/'le-act05-reader-before.json').read_text(encoding='utf8'))
SC=BASE['scenes']; inv=json.loads((TMP/'le-act05-choice-inventory.json').read_text(encoding='utf8'))
groups=[]
def group(scene, case, context, choices, lines=(), grade='B_ENTAILED_CASE'):
    groups.append(dict(scene=scene,case=case,context=context,choices=choices,lines=lines,grade=grade))
group('EP04_ACT05_SC04','戰時官署撤編後的任命與職務重疊','剛姆已提出查閱設立、任命、改組、撤編沿革；不增加調閱權。',
 {'1':'「請您把官署設立、任命、改組與撤編的沿革列成索引。」','2':'「先查任命和職務重疊最嚴重的幾個職位。」'},
 [('EP04_ACT05_SC04','L030','「那您願意幫我查查，這些臨時職位究竟是怎麼留下來的嗎？」')])
group('EP04_ACT05_SC05','復辦議會時的舊任命及舉薦資料','既有公開沿革與審核流程；不對姓名作有罪推定。',
 {'1':'「整理可公開查證的沿革，讓各方依席位與舉薦資格的依據協商。」','3':'「保留任命與舉薦紀錄，未查明的先不用。」'},
 [('EP04_ACT05_SC05','L035','「而且不能把他們當成同一種人。這些任命和舉薦紀錄，殿下準備怎麼用在復辦議會上？」')])
group('EP05_ACT01_SC02','港口工會船期爭執','工會擔憂被精簡；兩支分別公開澄清與尋替代航線。未增加承諾。',
 {'A':'「先向工會說清楚，我們沒有下令裁撤他們。」','B':'「貨不能一直卡在港口，先查查還有沒有別的航線。」'},
 [('EP05_ACT01_SC02','L019','她得想想，怎樣才能讓工會放行這些等候已久的貨物。')])
group('EP05_ACT05_SC04','第三團接收路恩流亡貴族','莎莉雅承擔暫住費用，當事人自願；不是用庇護換商路。',
 {'A':'同意由第三團接手願意移交的路恩貴族。','B':'「莎莉雅，妳願意出錢安置他們，想從這些人身上得到什麼？」'},
 [('EP05_ACT05_SC04','L015','兩個騎士團已談妥接收的方向，現在還得等奧莉薇雅答覆。')])
group('EP06_ACT01_SC04','第六團求援與奧特丹貨運異常','危機先後順序本來如此，沒有新出兵或教會權限。',
 {'4':'「先擱住奧特丹的貨運追查，別讓艾拉那邊的事再鬧大。」'},
 [('EP06_ACT01_SC04','L051','兩份文件擺在面前。奧莉薇雅得決定，先處理哪一邊。')])
group('EP07_ACT01_SC03_W','裁撤官署後的轉任、親屬安排與採購席位爭議','兩組舊官員爭薪俸與轉任職級、地方代表索求採購席位；只具體化妥協幅度，不能宣稱已授出新席或任命。',
 {'W-A':'只就轉任與交接必須解決的爭議作有限讓步。','W-B':'把轉任、親屬安排與採購席位的請求一併帶上談判桌，擴大交換。','W-C':'盡量答應各方提出的轉任與新職務安排，儘快取得支持。'},
 [('EP07_ACT01_SC03_W','L008','沒有人想讓已裁撤的辦公室復活。有人要保住原來的薪俸，有人要替親屬討差事，還有人盯著採購席位。奧莉薇雅得決定能談到哪一步，才能讓交接繼續。'),('EP07_ACT01_SC03_W','L009','這些人爭著要新位置，奧莉薇雅打算讓步到什麼程度？'),('EP07_ACT01_SC03_W_W-B','L001','更多代表簽下合作紀錄，帶著轉任和其他請託談出的不同承諾離開。')])
group('EP08_ACT02_SC03_W_F03_COMMON','新議會的貨運協作與救濟議程','商會已表明貨運不能久等、領主擔心無限費用、教會等救濟；A先調既有可合作項目，B先確責任。',
 {'A':'先讓各方提交可調度的貨運與救濟協作項目，爭議後續審議。','B':'先核對貨運與救濟的承辦責任、費用和監督，再准聯合議程。'},
 [('EP08_ACT02_SC03_W_F03_COMMON','L005','第一次真正要議定的事已擺上桌：誰能先拿出人手和運輸資源，誰負擔費用，又要怎樣讓救濟早些送到需要的人手裡？'),('EP08_ACT02_SC03_W_F03_COMMON','L006','一邊主張先把各方已能調度的貨運與救濟項目做起來；另一邊堅持先把各方承辦範圍、費用與監督寫清，免得地方再背上說不清的義務。'),('EP08_ACT02_SC03_W_F03_COMMON','L012','貨運與救濟，先動手還是先把責任寫清？'),('EP08_ACT02_SC03_W_P01_A','L001','「諸位，商會的貨不能一直等，救濟也一樣。先請各位拿出今日就能辦的項目。」')])
group('EP08_ACT02_SC04_S','議會未滿席時教會提出地方聯絡與議程前期整理','C既有條件包含經費、往來權限、預審與列席資格；保留原先過渡授權，不增永久席位。',
 {'C':'接受教區與慈善院協助地方聯絡、整理議程的過渡方案及其條件。'},
 [('EP08_ACT02_SC04_S_M02_C','L002','「議會椅子還沒有坐滿，各地的事卻不能等。教區與慈善院願意維持地方聯絡，也可以先替重要議程整理資料。」')])
group('EP08_ACT05_SC02_S_FL03_COMMON','米椰爾談安置、醫療轉介與異常通報','後續SC03具體列出救濟等項目；本場仍是談判問法，不成立新授權。',
 {'A':'「安置與救濟能幫多少，我願意聽，但核定仍是另一回事。」','C':'「妳們能調多少人手和資源？希望王室怎麼配合？」','D':'「若能讓地方救濟早點辦起來，我當然樂意。」'},
 [('EP08_ACT05_SC02_S_FL03_COMMON','L001','「聖女大人希望我們能多分擔地方救濟的工作，別讓每次有人需要安置，都得等王宮來決定。」'),('EP08_ACT05_SC02_S_P01_C','L001','「既然要救人，就先談教會能拿出多少人手，王室又要負擔什麼。別光談善意。」')])
group('EP08_ACT05_SC03_S_FL06_COMMON','救濟站、安置、醫療轉介與地方協調的責任','前段米椰爾明列原案；A明確責任，B現有救濟，C增加協調不等於核定。',
 {'A':'「安置、醫療轉介、異常通報各由誰提出、核定、負責？先寫清楚。」','B':'「安置與醫療轉介先照原有救濟範圍做，其餘另談。」','C':'「為了少讓地方民眾等，妳們可以先多做些地方聯絡與協調。」'},
 [('EP08_ACT05_SC03_S_FL06_COMMON','L001','米椰爾想讓教會更容易聯絡地方承辦人。這份救濟協作要怎麼答覆？'),('EP08_ACT05_SC03_S_P02_BOUND','L001','「安置和醫療轉介先辦。異常通報、議案之類的其他條件另拿一份紙談，不要全寫在一起。」')])
group('EP08_ACT05_SC04_S_FL08_COMMON','本次救濟與地方聯絡將來能否沿用','後續三項既有判定保持，不能以救災擴張領主契約或術式權利。',
 {'A':'「安置、醫療和地方聯絡只按個案協助，下次別拿今日的話當常設授權。」','B':'「今日談好的救濟協作先辦，下次有需要再核對。」','C':'「若這次救濟與地方聯絡順利，同樣的做法可繼續沿用。」'},
 [('EP08_ACT05_SC04_S_FL08_COMMON','L006','今日談妥的救濟協作，是只辦這一次，還是下次也能照辦？')])
group('EP09_ACT04_SC03_W_F09_COMMON','卡茲米爾舊投靠紀錄的查詢','卡拉只能查第九團家族舊知，不能替瓦肯決定家產。保持三種姿態及反應。',
 {'A':'艾琳達自己問瓦肯家的事；我陪她來核對尼爾斯的舊線索。','B':'我們先把手上的線索說一說，還有些事沒有確認。','C':'既然尼爾斯的線索指向這裡，希望第九團配合王室查人。'},
 [('EP09_ACT04_SC03_W_F09_COMMON','L003','來查尼爾斯舊事的人，該以瓦肯家客人的身分開口，還是以王室名義請第九團協助？')])
group('EP09_ACT04_SC03_W_F10_COMMON','先前尋人交涉後重新核對舊紀錄','沿用各條已知前情、三個原回覆共用目的地；不將線索當確證。',
 {'SUCCESS_B':'這次核對尼爾斯舊投靠紀錄，就由王室統籌吧。','SELF_FAIL_B':'上次主要是來了解領地狀況，舊投靠紀錄還沒仔細談。','PRESSURE_FAIL_B':'上次請第九團找人的說法有些誤會，這次先聽妳說。','PRESSURE_FAIL_C':'上次請第九團查找尼爾斯的要求依然有效，請妳優先處理。'},
 [('EP09_ACT04_SC03_W_F10_COMMON','L004','卡拉願意查舊投靠紀錄，奧莉薇雅得先說清楚上次尋人的事。')])
group('EP09_ACT05_SC01_S_F06_COMMON','舊貴族三份陳情、安置與私產爭議','教會地方聯絡，法庭確認私產；原選項A統一卷號、B轉介、C承諾卻拖卷。',
 {'A':'三份陳情各給可追蹤卷號，安置由教會協調、私產由法庭回覆。','B':'讓米椰爾依原聯絡清單轉介地方教會，按既定程序辦。','C':'先口頭答應三位貴族儘快辦，陳情卷宗稍後再交。'},
 [('EP09_ACT05_SC01_S_F06_COMMON','L009','米椰爾能聯絡地方教會，但三份陳情還得有人正式受理。奧莉薇雅怎麼安排？')])
group('EP09_ACT05_SC02_S_F08_COMMON','霍爾斯特的重建捐款與王室人事資格','A公開同時核定，B捐款人事分案，C先收款口頭額外影響力。未改交易結果。',
 {'A':'公開登記霍爾斯特的捐款，迅速依程序核定人事。','B':'捐款走重建帳，議員資格另案審查並揭露利益。','C':'先收捐款，口頭答應額外席位影響力，文件日後再補。'},
 [('EP09_ACT05_SC02_S_F08_COMMON','L004','重建捐款和議員資格，該一起辦還是分開核定？')])
group('EP09_ACT05_SC04_S_F16_COMMON','議會承接結果與地方公告','原文公開權責申訴監督、低調公告地方教會、壓縮詢答但司法未廢；不另創申訴制度。',
 {'C':'今天就表決，不再延長議場詢答；原有司法途徑保留。'},
 [('EP09_ACT05_SC04_S_F16_COMMON','L001','議會已談到承接結果。接下來要怎麼向地方說明，誰負責、哪裡能申訴？')])
group('EP10_CHARIOT_ACT02_SC05','透過既有家族或攝政府暫緩王儲支持','前段赫碧提出憑與教會、家族人脈勸暫不決定；保留三種出面方式與成本。',
 {'A':'請赫碧透過家族熟識的教會與其他家族，勸支持王儲的人暫緩表態。','B':'請艾拉找她熟識的人出面交涉，暫緩王儲的支持。','C':'直接以攝政府名義與準備支持王儲的人交涉。'},
 [('EP10_CHARIOT_ACT02_SC05','L001','「如果只是想請那些原本打算支持艾維斯殿下的人先別急著表態，我家裡應該有幾個人能幫上忙。」'),('EP10_CHARIOT_ACT02_SC05','L005','誰出面勸那些原本準備支持王儲的人等一等？'),('EP10_CHARIOT_ACT02_SC05_M02_01_A','L001','「赫碧，麻煩妳請家裡熟識教會和那些家族的人去談談吧。」'),('EP10_CHARIOT_ACT02_SC05_M02_01_C','L001','「那就由攝政府出面，請他們先等等再表態。」')])
group('EP10_CHARIOT_ACT02_SC05_M02_01_COMMON','未表態魔法學派的研究資源與商業合作','原文研究資源疑慮，芬利靠人脈、艾拉研究經費商業合作、攝政府行政資源；不設定新研究所有權。',
 {'A':'請芬利找熟悉的學派，逐一談研究資源與對安排的疑慮。','B':'請艾拉拿研究經費與商業合作方案去談。','C':'由攝政府追加研究資源與行政支援。'},
 [('EP10_CHARIOT_ACT02_SC05_M02_01_COMMON','L010','還沒表態的兩成學派，誰去談研究資源與合作條件？'),('EP10_CHARIOT_ACT02_SC05_M02_02_B','L001','「艾拉，研究經費和商業合作這部分就請妳想辦法了。」')])
group('EP10_CHARIOT_ACT02_SC05_M02_02_COMMON','恢復運作的機構建立相互合作','原文目標為相互利益防止王儲拆除；A已存在合作、B正式協議、C議會制度保障，不新增指定特許案。',
 {'A':'讓已經往來的各機構增加合作項目，把共同利益留住。','B':'請各機構把彼此的合作事項寫成正式協議。','C':'把現有機構的制度保障送交議會討論。'},
 [('EP10_CHARIOT_ACT02_SC05_M02_02_COMMON','L013','如何讓已恢復運作的機構不願再被王儲拆散？'),('EP10_CHARIOT_ACT02_SC05_M02_03_A','L001','「有往來的那幾家就請他們多做幾筆合作吧。各自做生意，哪比得上彼此都有生意做？」')])
group('EP10_CHARIOT_ACT03_SC05','卡拉請託路恩優先貿易與赫碧引介、莎莉雅請託東線工程','三條實際請託在SC05明說；A既有管道，B另訂方案，C研議額外補助；不宣稱路恩已授權。',
 {'A':'循現有外交管道談路恩貿易、安排赫碧家引介，東線工程優先由莎莉雅處理。','B':'由攝政府分別擬定路恩貿易、家族引介與東線工程方案。','C':'除三項原有請託，另研議財政補助與優惠。'},
 [('EP10_CHARIOT_ACT03_SC05_M03_01_C','L001','「路恩貿易、家族引介和東線工程照談。要是有需要，我們也可以研議額外補助或優惠。」')])
group('EP10_CHARIOT_ACT03_SC05_M03_02_COMMON','塔瑪拉要求第一騎士團原領地','第一團傷亡後治安行政整備；A原重整制度提出接管、B議會重新分配、C攝政府資源未完成移轉。',
 {'A':'循既有戰後重整程序，提出由塔瑪拉接管第一團原領地的安排。','B':'把第一團原領地重新分配方案送交議會。','C':'由攝政府擬第一團領地重整、行政與軍事整備的資源方案。'},
 [])
group('EP10_STAR_ACT02_SC04','宴會上領主遞交未定的新請求','原劇本未指定請求項目；只能具體化已核定事項與新請求的收件，不虛構工程。',
 {'A':'請領主將已核定事項與新請求分開送件，讓承辦人逐項核對。','B':'今晚只聽領主的請求，正式批覆等官署核對。','C':'先口頭答應協助推進，細節再交承辦人談。'},
 [])
group('EP10_STAR_ACT03_SC03B','學院代表協議的王室確認與芬利秘書印','永久印照原規則，B共同會談，C王室原程序；不新增印章作用或席次。',
 {'B':'與芬利一起談這次學院代表協議，王室決定由自己確認。','C':'由王室承辦官署接手這次學院代表協調。'},
 [('EP10_STAR_ACT03_SC03B','L011','「您也可以跟我一起去見那些學派。研究資源與代表的意見由我整理，需要王室確認的部分由您決定。」')])
group('EP10_STAR_ACT03_SC04B','葛拉維茨原設備、研究資源合作與代表窗口','家族要穩定窗口不新增議席；A保障合法舊安排，B核資格，C否決新保障不撤存量。',
 {'A':'保障葛拉維茨既有合規的代表與研究合作安排，新增請求另審。','B':'先帶回葛拉維茨的代表資格與合作提案核對。','C':'直接否決葛拉維茨本次提出的保障要求。'},
 [('EP10_STAR_ACT03_SC04B_M03_02_A','L001','「你們原有合規的代表權和研究合作不會因為這次安排失效。新要求另外送件。」')])
group('EP10_STAR_ACT03_SC05B','赫碧家研究資料與代表資格核查','實際研究者表達意見，不另配席；原C越權承諾仍不生效。',
 {'A':'把赫碧家研究資料送入原有審查，依既有代表資格協調。','B':'維持原代表安排，先核對赫碧家的研究資料。','C':'直接口頭承諾赫碧家新的代表權。'},
 [])
group('EP10_STAR_ACT03_SC06B','其他學派各自提交研究經費、規範與技術意見','不新增正式席次；A提案窗口，B保留共識延後未決，C僅兩大家族。',
 {'A':'讓各學派分別依既有代表與提案程序提交意見。','B':'先記下已談妥的代表與提案安排，研究經費等未決請求日後再談。','C':'只談葛拉維茨與赫碧家兩大家族的代表權。'},
 [])
group('EP10_CHARIOT_ACT04_SC07_M04_02_COMMON','七領地教會據點交涉','撒拉非尼亞要據點，赫碧家掌握土地；A教會自付整備，B攝政府有限資源，C替別人承諾免費。莊園修正與費用不變。',
 {'A':'承諾回王都與赫碧家族協調七領地的教會據點。','B':'協調七領地據點，另由攝政府支援部分教會整備資源。'},
 [('EP10_CHARIOT_ACT04_SC07_M04_02_COMMON','L004','撒拉非尼亞等著奧莉薇雅答覆七領地教會據點的請託。')])
# Resolve edits using exact authoring text, retaining previously reviewed name and dialogue transformations.
raw={}
for p in (ROOT/'content/episodes').rglob('chapter.json'):
 for s in json.loads(p.read_text(encoding='utf8'))['scenes']:raw[s['id']]=s
paths=[ROOT/'content/reader'/n for n in ['immersive-text-v1.json','dialogue-polish-v1.5.json','dialogue-polish-ep09-v1.json']]
overlays=[json.loads(p.read_text(encoding='utf8')) for p in paths]
def items(s,typ): return s['choices' if typ=='choiceId' else 'segments']
def get(s,typ,id): return next(p for p in items(s,typ) if p['id']==id)
def art(s):return sorted({c for c in [s.get('cg'),*[p.get('cg') for p in s['segments']],*[q.get('cg') for q in s.get('cgWhen',[])]] if c})
mappings=[]
for i,g in enumerate(groups):
 if 'sample' in sys.argv and i>=3:break
 s=SC[g['scene']]
 edits=[(g['scene'],'choiceId',id,text) for id,text in g['choices'].items()]+[(sid,'segmentId',id,text) for sid,id,text in g['lines']]
 for sid,typ,id,to in edits:
  assert SC[sid]['chapter'] not in ('PROLOGUE','EP01','EP02','EP03') and SC[sid]['status']!='DEMO_ONLY'
  old=get(SC[sid],typ,id);r=get(raw[sid],typ,id)
  assert old['text']!=to,(sid,id)
  found=None
  for o in (overlays[1:]+overlays[:1] if typ=='segmentId' else overlays[:1]):
   found=next((e for e in o['edits'] if e['sceneId']==sid and e.get(typ)==id),None)
   if found:break
  if found:found['to']=to
  else:overlays[0]['edits'].append(dict(sceneId=sid,**{typ:id},from_=r['text'],to=to,reason='Political Choice Patch v2.0 — '+g['case']))
  if not found:
   e=overlays[0]['edits'][-1];e['from']=e.pop('from_')
  record=dict(sceneId=sid,**{typ:id},source=SC[sid]['source'],before=old['text'],after=to,case=g['case'],context=g['context'],grade=g['grade'],cgIds=art(SC[sid]),group=g['scene'])
  if typ=='choiceId':
   record.update(effects=old.get('effects',[]),destination=old['next'],when=old.get('when'),response=[dict(id=p['id'],text=p['text']) for p in SC[old['next']]['segments']],responseCgIds=art(SC[old['next']]))
  mappings.append(record)
for path,o in zip(paths,overlays):path.write_text(json.dumps(o,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
if 'sample' not in sys.argv:
 effective={x[0] for v in inv.values() for x in v}
 updated={g['scene']:g for g in groups}
 inventory=[]
 for sid,s in SC.items():
  if s['status']=='DEMO_ONLY' or not s['choices']:continue
  status='SKIP_LOCKED' if s['chapter'] in ['PROLOGUE','EP01','EP02','EP03'] else 'UPDATED' if sid in updated else 'KEEP' if sid in effective else 'NOT_TARGETED'
  reason=updated[sid]['context'] if sid in updated else {'SKIP_LOCKED':'序幕與前期既有敘事鎖定，未調整。','KEEP':'已有具體原案、關鍵分支、人物選擇或隨機事件判定；未發現必須安全改寫的政治案件文字，保留原項目。','NOT_TARGETED':'非實質政治機制的選單，或原案／足夠依據不足；不強行政治化、不新增事件。'}[status]
  inventory.append(dict(sceneId=sid,chapter=s['chapter'],source=s['source'],status=status,reason=reason,choices=[dict(id=c['id'],text=c['text'],next=c['next'],effects=c.get('effects',[])) for c in s['choices']]))
 path=ROOT/'docs/grounded-political-case-patch-mapping.json'
 path.write_text(json.dumps(dict(version='2.0',date='2026-12-09',scope='reader text only',groups=[{k:v for k,v in g.items() if k not in ('choices','lines')} for g in groups],edits=mappings,choiceInventory=inventory,proposals=[dict(sceneId='EP10_STAR_ACT02_SC04',status='PROPOSAL_ONLY',reason='原案未描述領主新請求內容。未新增商會、建設或特許；如日後作者指定實案，再補正文。')]),ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print('groups', min(3,len(groups)) if 'sample' in sys.argv else len(groups),'edits',len(mappings),'choices',sum('choiceId' in r for r in mappings),'segments',sum('segmentId' in r for r in mappings))
