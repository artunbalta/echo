"""Real lives, pulled out of the public file: NLSY97, 8,984 people born 1980-84, asked again and again from 1997 to 2023.

The file is 8 GB of answers. What is kept is what a life at a crossroads is made of: school month by month, work
year by year, money, marriage, children, and how often they said they had been happy, calm, nervous, down.
Source: U.S. Bureau of Labor Statistics, public use, https://www.nlsinfo.org/accessing-data-cohorts. Nothing of it goes in the repo.
"""
import json, re, subprocess, sys
import numpy as np, pandas as pd
D = sys.argv[1]
rows = json.load(open(D + '/sdf.json'))
KEEP = [r'^PUBID$', r'^KEY!(SEX|BDATE_M|BDATE_Y|RACE.*)$', r'^ASVAB_MATH_VERBAL_SCORE_PCT$', r'^CV_HGC_(RES|BIO)_(DAD|MOM)$', r'^CV_INCOME_GROSS_YR$', r'^CV_HH_NET_WORTH_P$', r'^CV_CENSUS_REGION$', r'^CV_URBAN-RURAL$',
        r'^CVC_(HS_DIPLOMA|AA_DEGREE|BA_DEGREE|MA_DEGREE|PHD_DEGREE|PROF_DEGREE|HIGHEST_DEGREE_EVER)$', r'^CVC_HH_NET_WORTH_\d+$', r'^CVC_(WKSWK|HOURS_WK)_YR_(ALL|SE|ET)\.\d\d$', r'^SCH_COLLEGE_DEGREE_\d{4}\.\d\d$', r'^SCH_COLLEGE_STATUS_\d{4}\.\d\d$',
        r'^EMP_STATUS_\d{4}\.(05|18|31|44)$', r'^MAR_STATUS_\d{4}\.(06|12)$', r'^CV_BIO_CHILD_(HH|NR)$', r'^YINC-(1700|2000|2100)$', r'^YSAQ-282[C-G]$', r'^YTEL-TIPI', r'^CV_CESD_SCORE_R\d+$', r'^CV_INTERVIEW_(CMONTH|DATE~[MY]|DATE_[MY])$', r'^SAMPLING_WEIGHT_CC$', r'^SAMPLING_PANEL_WEIGHT$',
        r'^PSTRAN_DGR_(CCMCODE|DATE_Y|TYPE)', r'^YSCH-21300\.', r'^CVC_SAT_', r'^YSAQ-282[A-Z]*\d*$|^YHEA-SAQ', r'^RACE_ETHNICITY$|^KEY!RACE_ETHNICITY$', r'^YCCA-450$', r'^YEMP-81000\.0[1-3]$', r'^YEMP_SELFEMP\.0[1-4]$']
want = [r for r in rows if any(re.search(p, r[3]) for p in KEEP)]
name = {}
for ref, year, title, q in want: name[ref.replace('.', '')] = (q, year, title)
print('columns wanted', len(name))
p = subprocess.Popen(['unzip', '-p', D + '/nlsy97.zip', 'nlsy97_all_1997-2023.csv'], stdout=subprocess.PIPE, bufsize=1 << 24)
head = [h.strip().strip('"') for h in p.stdout.readline().decode('latin-1').split(',')]
at = [i for i, h in enumerate(head) if h in name]; cols = [head[i] for i in at]; print('found', len(at), 'of', len(head))
out = []
for n, line in enumerate(p.stdout):
    f = line.rstrip(b'\r\n').split(b',')
    if len(f) != len(head): print('row', n, 'has', len(f)); continue
    out.append([f[i].strip(b'"') for i in at])
    if n % 1000 == 0: print(n, flush=True)
a = np.array([[int(x) if x.lstrip(b'-').isdigit() else -9 for x in r] for r in out], dtype=np.int32)
df = pd.DataFrame(a, columns=[name[c][0] + '@' + name[c][1] for c in cols])
df = df.loc[:, ~df.columns.duplicated()]
df.to_parquet(D + '/nlsy97.parquet'); print(df.shape)
json.dump({c: name[c][2] for c in cols}, open(D + '/titles.json', 'w'))
