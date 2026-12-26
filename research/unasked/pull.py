"""Two more things about the same 8,984 people: whether they moved between two visits, and how many jobs they held each year.
Same public file as ../crossroads/extract.py. Nothing of it goes in the repo."""
import json, re, subprocess, sys
import numpy as np, pandas as pd
D = sys.argv[1]; rows = json.load(open(D + '/sdf.json')); KEEP = [r'^PUBID$', r'^CV_MIGRATE\.\d\d$', r'^CVC_TTL_JOB_YR_(ET|ALL)\.\d\d$']
name = {ref.replace('.', ''): q + '@' + str(year) for ref, year, title, q in rows if any(re.search(p, q) for p in KEEP)}
p = subprocess.Popen(['unzip', '-p', D + '/nlsy97.zip', 'nlsy97_all_1997-2023.csv'], stdout=subprocess.PIPE, bufsize=1 << 24)
head = [h.strip().strip('"') for h in p.stdout.readline().decode('latin-1').split(',')]; at = [i for i, h in enumerate(head) if h in name]; print('found', len(at), flush=True); out = []
for n, line in enumerate(p.stdout):
    f = line.rstrip(b'\r\n').split(b','); out.append([int(f[i].strip(b'"') or -9) for i in at])
    if n % 1500 == 0: print(n, flush=True)
df = pd.DataFrame(np.array(out, dtype=np.int32), columns=[name[head[i]] for i in at]); df = df.loc[:, ~df.columns.duplicated()]; df.to_parquet(D + '/moves.parquet'); print('done', df.shape)
