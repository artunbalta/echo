"""The other arm: Graphiti (graphiti-core 1.0.1, embedded relate-db 1.0.1) over the very same rows, with multilingual-e5-small for meaning.

No language model and no network: the facts are the ones the desk keeps, handed over ready-made with their two times. Run with the network shut:
    HF_HUB_OFFLINE=1 GRAPHITI_TELEMETRY_ENABLED=false python graf.py <in.json> <out.json>
"""
import asyncio, json, os, resource, sys, time, uuid
from datetime import datetime, timezone

os.environ['GRAPHITI_TELEMETRY_ENABLED'] = 'false'
os.environ['EMBEDDING_DIM'] = '384'
for k in list(os.environ):
    if k.endswith('_API_KEY'): del os.environ[k]
from sentence_transformers import SentenceTransformer
from graphiti_core import Graphiti
from graphiti_core.driver.relate_driver import RelateDriver
from graphiti_core.edges import EntityEdge
from graphiti_core.cross_encoder.client import CrossEncoderClient
from graphiti_core.embedder.client import EmbedderClient
from graphiti_core.llm_client import LLMRuntime, LLMTransport
from graphiti_core.llm_client.client import LLMClient
from graphiti_core.llm_client.config import LLMConfig
from graphiti_core.nodes import EntityNode
from graphiti_core.search.search_filters import ComparisonOperator as C, DateFilter as D, SearchFilters
from graphiti_core.utils.bulk_utils import add_nodes_and_edges_bulk

ME = 'ben'
model = SentenceTransformer('intfloat/multilingual-e5-small', device='cpu')
enc = lambda l, p: [v.tolist() for v in model.encode([p + ': ' + s for s in l], normalize_embeddings=True, batch_size=64)]

class E5(EmbedderClient):
    async def create(self, input_data): return enc([input_data if isinstance(input_data, str) else input_data[0]], 'passage')[0]
    async def create_batch(self, input_data_list): return enc(input_data_list, 'passage')

# Left out, it goes to OpenAI by itself. These say no to everybody.
class Shut(LLMClient):
    async def _generate_response(self, *a, **k): raise RuntimeError('no language model here')
class Plain(CrossEncoderClient):
    async def rank(self, query, passages): raise RuntimeError('no second ranking here')

# "To" is not included and "seen" is: a day is put at its noon, its end at midnight.
at = lambda d, h=0: datetime.fromisoformat(d + f'T{h:02d}:00:00').replace(tzinfo=timezone.utc)
nid = lambda g, n: str(uuid.uuid5(uuid.NAMESPACE_URL, g + '|' + n))

async def main(src, dst):
    worlds = json.load(open(src, encoding='utf8')); driver = await RelateDriver.open(':memory:'); g = Graphiti(driver, embedder=E5(), cross_encoder=Plain(), llm_runtime=LLMRuntime(model=LLMTransport(Shut(LLMConfig(model='yok')), models=['yok']).model('yok')))
    await g.build_indices_and_constraints(); t0 = time.time(); back = {}
    for w in worlds:
        gid = w['id']; names = sorted({ME} | {r['who'] for r in w['rows'] if r.get('who')} | {r['what'] for r in w['rows'] if r.get('what')})
        nodes = [EntityNode(uuid=nid(gid, n), name=n, group_id=gid, labels=['Entity'], created_at=at('2026-01-01'), summary='', name_embedding=v) for n, v in zip(names, enc(names, 'passage'))]
        edges = []
        for i, (r, v) in enumerate(zip(w['rows'], enc([r['text'] for r in w['rows']], 'passage'))):
            a, b = (r['who'], r['what']) if r.get('rel') else (r.get('who') or ME, ME); u = nid(gid, f'e{i}'); back[u] = (gid, r['of'])
            edges.append(EntityEdge(uuid=u, group_id=gid, source_node_uuid=nid(gid, a), target_node_uuid=nid(gid, b), name=(r.get('rel') or 'anlattı').upper(), fact=r['text'], fact_embedding=v,
                                    created_at=at(r['seen']), expired_at=at(r['gone']) if r.get('gone') else None, valid_at=at(r['from']), invalid_at=at(r['to']) if r.get('to') else None))
        await add_nodes_and_edges_bulk(driver, [], [], nodes, edges, g.embedder)
    built = time.time() - t0; out = []; leaks = 0
    for w in worlds:
        qv = enc([q['text'] for q in w['questions']], 'query')
        for q, v in zip(w['questions'], qv):
            a = q['asked']; on, by = at(a['on'], 12), at(a['by'], 12); none = [D(comparison_operator=C.is_null)]
            f = dict(valid_at=[[D(date=on, comparison_operator=C.less_than_equal)]], invalid_at=[none, [D(date=on, comparison_operator=C.greater_than)]], created_at=[[D(date=by, comparison_operator=C.less_than_equal)]], expired_at=[none, [D(date=by, comparison_operator=C.greater_than)]])
            who = [nid(w['id'], x) for x in a['who']]; what = nid(w['id'], a['what']) if a.get('what') else None; row = {'id': q['id']}
            for arm, more in {'graf': {}, 'grafKisi': {'edge_source_node_uuids': who} if who else {'edge_target_node_uuids': [what]} if what else {}}.items():
                t = time.time(); r = await g.search(q['text'], group_ids=[w['id']], limit=12, search_filters=SearchFilters(**f, **more), query_vector=v); ms = (time.time() - t) * 1000
                got = [back[e.uuid] for e in r.edges]; leaks += sum(x[0] != w['id'] for x in got); row[arm] = list(dict.fromkeys(x[1] for x in got))[:5]; row[arm + 'Ms'] = round(ms, 1)
            # The same, told besides which kind of thing is asked about, as our own search is: that kind first, then the rest of that person's.
            only = {'edge_types': [a['rel'].upper()]} if a.get('rel') else {}; t = time.time(); r = await g.search(q['text'], group_ids=[w['id']], limit=12, search_filters=SearchFilters(**f, **more, **only), query_vector=v); got = [back[e.uuid] for e in r.edges]; leaks += sum(x[0] != w['id'] for x in got)
            row['grafKonuMs'] = round((time.time() - t) * 1000 + row['grafKisiMs'], 1); row['grafKonu'] = list(dict.fromkeys([x[1] for x in got] + row['grafKisi']))[:5]; out.append(row)
    json.dump({'built': round(built, 1), 'leaks': leaks, 'edges': len(back), 'mb': round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6), 'rows': out}, open(dst, 'w', encoding='utf8'), ensure_ascii=False)
    print('kurulum', round(built, 1), 's, kenar', len(back), ', sızıntı', leaks); await g.close()

asyncio.run(main(*sys.argv[1:3]))
