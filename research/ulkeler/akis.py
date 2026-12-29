"""Of a hundred who work, how many do not three months later and are not looking for work either (Eurostat, lfsi_long_q, the last four quarters).
Half of it is taken for people who left by themselves: the other half are pensions, illness, seasonal work. That half is an assumption."""
import json, urllib.request, urllib.parse
B = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/lfsi_long_q'
def flow(geo, status='EMP_INAC', unit='PC_EMP', n=4):
    q = urllib.parse.urlencode({'format': 'JSON', 'lang': 'EN', 'geo': geo, 'wstatus': status, 'unit': unit, 'sex': 'T', 's_adj': 'NSA', 'sinceTimePeriod': '2024-Q4'})
    with urllib.request.urlopen(B + '?' + q, timeout=60) as r: j = json.load(r)
    v = [x for _, x in sorted(((int(k), x) for k, x in j['value'].items()))][-n:]; m = sum(v) / len(v) / 100; return round(1 - (1 - m) ** (1 / 3), 5)
if __name__ == '__main__': print(json.dumps({g: flow(g) for g in ['TR', 'EU27_2020', 'DE', 'NL', 'FR', 'ES', 'IT', 'PL']}))
