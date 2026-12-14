"""Reapply the v4.6 data-only framework after rebuilding historical chapter imports.
The source script and old rules are deliberately retained.
"""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def load(path): return json.loads((ROOT/path).read_text(encoding='utf-8-sig'))
def write(path,data): (ROOT/path).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def main():
    m=load('content/manifests/story.json')
    if m['version'].startswith('0.39.0-ep10-act05'):
        m['version']='0.40.2-character-event-progress'
    m['resourceExhaustionEnding'].update(scene='GAME_OVER_RESOURCE_EXHAUSTED',ending='GAME_OVER')
    push='content/episodes/endings/chapter.json'
    pack=load(push)
    old=next(s for s in pack['scenes'] if s['id']=='ENDING-VI-TREATY')
    marker={**old,'id':'GAME_OVER_RESOURCE_EXHAUSTED','sceneNumber':2,'title':'政治點數耗盡','pov':'OLIVIA','cast':['OLIVIA'],'source':'sources/endings/v4.6/01_ENDING_RULES_ZH.md','version':'4.6.0','specialEnding':'GAME_OVER','knowledge':{'knows':['政治點數已耗盡；非收藏結局。'],'withheld':[]},'segments':[{'id':'L001','kind':'caption','visual':'BLACK','text':' '}],'choices':[]}
    pack['scenes']=[s for s in pack['scenes'] if s['id']!=marker['id']]+[marker]
    write(push,pack);write('content/manifests/story.json',m)
if __name__=='__main__':main()
