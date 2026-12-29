"""Real lives month by month, out of the public file NLSY97: work week by week with the employer, who they live with, college, moves, births.

Source: U.S. Bureau of Labor Statistics, public use, https://www.nlsinfo.org/accessing-data-cohorts. Nothing of it goes in the repo.
Run: python cikar.py <folder with nlsy97.zip and sdf.json>
"""
import json, re, subprocess, sys
import numpy as np, pandas as pd
D = sys.argv[1]
KEEP = [r'^PUBID$', r'^KEY!(SEX|BDATE_M|BDATE_Y)$', r'^EMP_STATUS_\d{4}\.\d\d$', r'^MAR_STATUS_\d{4}\.\d\d$', r'^SCH_COLLEGE_STATUS_\d{4}\.\d\d$', r'^YHHI-3700$', r'^YHHI-41(00|\d\d)?', r'^YHHI-42(00)?', r'^YLOC-1500$', r'^CV_INTERVIEW_DATE[~_][MYD]$', r'^BIOCHILD_DOB|^CV_CHILD_BIRTH', r'^CVC_(HIGHEST_DEGREE_EVER|BA_DEGREE)$', r'^YEMP-58400(\.\d\d)?$', r'^YEMP-STOP|^YEMP_STOPDATE', r'^YHEA-(1880|1890|2308|2700|2600|2600A)$', r'^YSAQ-(517|518|520)', r'^ASVAB_MATH_VERBAL_SCORE_PCT$']
rows = [r for r in json.load(open(D + '/sdf.json')) if any(re.search(p, r[3]) for p in KEEP)]
name = {r[0].replace('.', ''): (r[3] + '@' + r[1], r[2]) for r in rows}; print('wanted', len(name), flush=True)
p = subprocess.Popen(['unzip', '-p', D + '/nlsy97.zip', 'nlsy97_all_1997-2023.csv'], stdout=subprocess.PIPE, bufsize=1 << 24)
head = [h.strip().strip('"') for h in p.stdout.readline().decode('latin-1').split(',')]
at = [i for i, h in enumerate(head) if h in name]; cols = [name[head[i]][0] for i in at]; print('found', len(at), flush=True); out = []
for n, line in enumerate(p.stdout):
    f = line.rstrip(b'\r\n').split(b',')
    if len(f) == len(head): out.append(np.array([int(x) if (x := f[i].strip(b'"')).lstrip(b'-').isdigit() else -9 for i in at], dtype=np.int32))
    if n % 1000 == 0: print(n, flush=True)
df = pd.DataFrame(np.stack(out), columns=cols); df = df.loc[:, ~df.columns.duplicated()]; df.to_parquet(D + '/aylik.parquet'); print(df.shape)
json.dump({name[head[i]][0]: name[head[i]][1] for i in at}, open(D + '/aylik-ad.json', 'w'))
