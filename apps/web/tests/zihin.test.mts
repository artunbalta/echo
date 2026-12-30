/** The model on one's own computer (C147, C169): opened once however many ask at the same moment, and put away when nobody does. A stand-in for it is started, and nothing is read. */
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {createRequire} from 'node:module';

const pipes=process.env.FORENOD_TEST_TRANSPORT==='pipes';
const hook=createRequire(import.meta.url).resolve('./fixtures/pipe-http.cjs');
if(pipes){
  console.info('zihin fixture · HTTP over child IPC');
  const restore=createRequire(import.meta.url)(hook).connectMind();
  test.after(restore);
}
const dir = mkdtempSync(join(tmpdir(), 'zihin-')), book = join(dir, 'acilanlar'); writeFileSync(book, '');
writeFileSync(join(dir, 'llama-server'), `#!${process.execPath}
const { appendFileSync } = require('fs'); appendFileSync(${JSON.stringify(book)}, process.pid + '\\n'); const at = Date.now();
const standIn=require('http').createServer((q, r) => { if (q.url === '/health') { r.statusCode = Date.now() - at > 300 ? 200 : 503; return r.end('{}'); } q.resume(); q.on('end', () => setTimeout(() => r.end(JSON.stringify({ choices: [{ message: { content: String(process.pid) } }] })), 40)); });
${pipes?'require('+JSON.stringify(hook)+').worker(standIn)':"standIn.listen(process.argv[process.argv.indexOf('--host') + 1])"};`); chmodSync(join(dir, 'llama-server'), 0o755);
process.env.PATH = dir + ':' + process.env.PATH; process.env.FORENOD_MIND_MODEL = 'yok'; process.env.FORENOD_MIND_REST = '500';
const { askMind } = await import('../src/app/api/dashboard/server.ts'), wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), opened = () => readFileSync(book, 'utf8').trim().split('\n').filter(Boolean).map(Number), alive = () => opened().filter((p) => { try { process.kill(p, 0); return true; } catch { return false; } });
test.after(() => { for (const p of alive()) process.kill(p, 'SIGKILL'); rmSync(dir, { recursive: true }); });

test('three questions at the same moment open it once, and all three are answered by it', async () => {
  const said = await Promise.all([1, 2, 3].map(() => askMind('s', ['a'], 5))); assert.equal(new Set(said).size, 1); assert.deepEqual([opened().length, alive().length], [1, 1]);
  await askMind('s', ['a'], 5); assert.equal(opened().length, 1, 'the next one finds it open');
});
test('when nobody asks it is put away, and the next question opens it again', async () => { await wait(900); assert.deepEqual(alive(), []); await Promise.all([askMind('s', ['a'], 5), askMind('s', ['a'], 5)]); assert.deepEqual([opened().length, alive().length], [2, 1]); });
test('whoever asked is gone before it was ready: it is put away all the same', async () => {
  await wait(900); assert.deepEqual(alive(), []); const n = opened().length, ctl = new AbortController(), three = [1, 2, 3].map(() => askMind('s', ['a'], 5, ctl.signal).catch(() => 'yok')); await wait(60); ctl.abort(); assert.deepEqual(await Promise.all(three), ['yok', 'yok', 'yok']); await wait(900); assert.deepEqual([opened().length - n, alive()], [1, []]);
});
test('closed from outside in the middle of a question, it is opened once more for all of them', async () => { const n = opened().length, two = [1, 2].map(() => askMind('s', ['a'], 5)); while (opened().length === n) await wait(20); await wait(100); process.kill(opened().at(-1)!, 'SIGKILL'); const said = await Promise.all(two.map((x) => x.catch((e) => String(e)))); assert.equal(new Set(said).size, 1); assert.match(said[0], /^\d+$/); assert.deepEqual([opened().length - n, alive().length], [2, 1]); });
