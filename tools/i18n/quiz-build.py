# Writes js/lang/<lang>-quiz.js from translation batches (JSON files: {id: [q, [o1..o4], hint, x]}), checking every id
# exists in js/data/quiz.js with the same number of options. Usage: python3 tools/i18n/quiz-build.py tr batch1.json batch2.json ...
# (an existing js/lang/<lang>-quiz.js is read first, so batches add to it)
import json,re,sys,subprocess
lang,files=sys.argv[1],sys.argv[2:]
ids=json.loads(subprocess.check_output(['node','-e','const g=require("./test/load.js")();console.log(JSON.stringify(Object.fromEntries(g.QUIZ.map(q=>[q.id,[q.tier,q.o.length]]))))']))
out={}
try:
    s=open(f'js/lang/{lang}-quiz.js').read();body=s[s.index('{',s.index('I18NQ.')):s.rindex('};')+1];out=json.loads(body)
except FileNotFoundError:pass
for f in files:
    for k,v in json.load(open(f)).items():
        q,o,h,x=v;assert k in ids,f'unknown id {k}';assert len(o)==ids[k][1],f'{k}: {len(o)} options';out[k]={"q":q,"o":o,"hint":h,"x":x}
order=[k for k in ids if k in out]
lines=['"use strict";',f'/* The questions in {"Turkish" if lang=="tr" else lang}, by id (see js/core/i18n.js quizText): the options in the same order as in js/data/quiz.js, the',
       '   right one first. Built by tools/i18n/quiz-build.py from translation batches; edit here or in a batch. */',f'I18NQ.{lang}=']
lines.append('{'+',\n'.join(json.dumps(k)+':'+json.dumps(out[k],ensure_ascii=False) for k in order)+'};')
open(f'js/lang/{lang}-quiz.js','w').write('\n'.join(lines)+'\n')
from collections import Counter
c=Counter(ids[k][0] for k in order);tot=Counter(v[0] for v in ids.values())
print(f'{len(order)}/{len(ids)} questions:',', '.join(f'tier {t} {c[t]}/{tot[t]}' for t in sorted(tot)))
