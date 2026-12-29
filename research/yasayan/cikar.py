"""How the people of NLSY97 felt, slept and stood for money, why they left their jobs, whether whoever they live with worked, and what they
themselves thought the chance was of what came next. Goes beside the months of `research/ufuk/cikar.py`; nothing of it goes in the repo.

Source: U.S. Bureau of Labor Statistics, public use, https://www.nlsinfo.org/accessing-data-cohorts
Run: python cikar.py <folder with nlsy97.zip and sdf.json>
"""
import json, re, subprocess, sys
import numpy as np, pandas as pd
D = sys.argv[1]
KEEP = [r'^PUBID$', r'^CV_INTERVIEW_DATE[~_][MYD]$', r'^YSAQ-282[C-G]$', r'^YHEA-SAQ-282[C-G]$', r'^YHEA-650$', r'^YINC-7990$', r'^CV_INCOME_(FAMILY|GROSS_YR)$', r'^CV_HH_(SIZE|POV_RATIO)$', r'^YAST-44(20|22|26)$', r'^YEMP-58400(\.\d\d)?$', r'^YEMP_UID\.\d\d$', r'^YEMP_STOPDATE\.\d\d[~_][MY]$', r'^YEMP-101200\.\d\d$', r'^CV_HRS_PER_WEEK\.\d\d$', r'^YINC-(1700|2400|2510|2520|2600)$', r'^YHEA-(100|1880A?|1890A?|1005|1006)$', r'^YEXP-(210|500|600|700|750A?|900A?|1000A?|1400|1900A)$', r'^YLOC-1500$', r'^CVC_(ASSETS_FINANCIAL|HH_NET_WORTH|HOUSEHOLD_NET_WORTH|ASSETS_DEBTS|DEBTS)_\d\d', r'^YHEA-29(00A?|20~00000\d)$', r'^YHEA-27(00A?|20~00000\d)$', r'^YTEL-.*', r'^CV_MARSTAT']
rows = [r for r in json.load(open(D + '/sdf.json')) if any(re.search(p, r[3]) for p in KEEP)]
name = {r[0].replace('.', ''): (r[3] + '@' + r[1], r[2]) for r in rows}; print('wanted', len(name), flush=True)
p = subprocess.Popen(['unzip', '-p', D + '/nlsy97.zip', 'nlsy97_all_1997-2023.csv'], stdout=subprocess.PIPE, bufsize=1 << 24)
head = [h.strip().strip('"') for h in p.stdout.readline().decode('latin-1').split(',')]
at = [i for i, h in enumerate(head) if h in name]; print('found', len(at), flush=True); out = []
for n, line in enumerate(p.stdout):
    f = line.rstrip(b'\r\n').split(b',')
    if len(f) == len(head): out.append(np.array([int(x) if (x := f[i].strip(b'"')).lstrip(b'-').isdigit() else -9 for i in at], dtype=np.int64))
    if n % 1000 == 0: print(n, flush=True)
df = pd.DataFrame(np.stack(out), columns=[name[head[i]][0] for i in at]); df = df.loc[:, ~df.columns.duplicated()]; df.to_parquet(D + '/hal.parquet'); print(df.shape)
json.dump({name[head[i]][0]: name[head[i]][1] for i in at}, open(D + '/hal-ad.json', 'w'))
