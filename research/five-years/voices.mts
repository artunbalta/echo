/** The two models, both on this computer: Gemma 4 12B speaks as the person, the desk's own Qwen 3.5 4B reads. Neither sees the other's notes. */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dayExamples, dayInstructions, daySchema, introInstructions, introSchema, toIntro, toReading } from '../../apps/web/src/app/(village)/dashboard/reading.ts';
import type { Life, Happening } from './hidden.mts';

const cacheDir = process.env.VOICES_CACHE!;
async function post(url: string, body: object): Promise<any> {
  const text = JSON.stringify(body), f = cacheDir + '/' + createHash('sha1').update(url.slice(-24) + text.replace(/"id_slot":\d,"cache_prompt":true,/, '')).digest('hex') + '.json';
  if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8'));
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: text });
  if (!r.ok) throw Error(url + ' ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const o = await r.json(); mkdirSync(cacheDir, { recursive: true }); writeFileSync(f, JSON.stringify(o)); return o;
}
async function gemma(system: string, user: string, seed: number, o: { schema?: object; n?: number; t?: number } = {}) {
  const r = await post('http://127.0.0.1:8392/v1/chat/completions', { messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: o.n ?? 420, temperature: o.t ?? 0.9, top_p: 0.95, seed, id_slot: o.schema ? 1 : 0, cache_prompt: true, chat_template_kwargs: { enable_thinking: false }, ...(o.schema ? { response_format: { type: 'json_schema', json_schema: { name: 'r', schema: o.schema } } } : {}) });
  return r.choices[0].message.content.trim() as string;
}
const turn = (role: string, s: string) => '<|im_start|>' + role + '\n' + s.replaceAll('<|', '‹|') + '<|im_end|>\n';
async function qwen(system: string, shots: [string, object][], user: string, schema: object, n = 700) {
  const prompt = turn('system', system) + shots.map(([q, a]) => turn('user', q) + turn('assistant', JSON.stringify(a))).join('') + turn('user', user) + '<|im_start|>assistant\n<think>\n\n</think>\n\n';
  const r = await post('http://127.0.0.1:8391/completion', { prompt, n_predict: n, temperature: 0, seed: 1, cache_prompt: true, json_schema: schema });
  return JSON.parse(r.content);
}
export const readDay = async (text: string) => { try { return toReading(await qwen(dayInstructions, dayExamples, text, daySchema), text); } catch { return toReading({}, text); } };
export const readDayGemma = async (text: string) => { try { return toReading(JSON.parse(await gemma(dayInstructions + '\nÖrnek:\n' + dayExamples.map(([q, a]) => q + '\n' + JSON.stringify(a)).join('\n'), text, 1, { schema: daySchema, n: 800, t: 0 })), text); } catch { return toReading({}, text); } };
export const readIntro = async (text: string, self: string) => toIntro(JSON.parse(await gemma(introInstructions, text, 1, { schema: introSchema, n: 1800, t: 0 })), self);

const MOOD = ['', 'çok kötü, moralin bozuk', 'keyifsiz, yorgun', 'şöyle böyle', 'iyi, keyfin yerinde', 'çok iyi, mutlu'];
const WAYS = ['Kısa kes, telgraf gibi yaz.', 'Biraz dağınık anlat, konudan konuya atla.', 'Sakin ve düz anlat.', 'Yorgun ağızla, küçük harfle ve noktalama atlayarak yaz.', 'Arkadaşına anlatır gibi yaz.', 'İçini döker gibi yaz.'];
export async function write(l: Life, said: Happening[], mood: number, days: number, age: number, trade: string) {
  const system = `Sen ${l.name}, ${age} yaşında, ${trade}. Telefonuna günlük bırakıyorsun, konuşman yazıya dökülüyor. Aklından geçtiği gibi, gündelik Türkçeyle, birinci tekil şahısla konuş. Süslü anlatım, benzetme, öğüt, özet ve soru yok. Olay cümlelerini kopyalama, kendi ağzınla söyle, aynı kalıbı iki kez kullanma. Her olayı mutlaka söyle, özel isimleri aynen kullan. Verilmeyen kişi, yer, olay ya da duygu ekleme. Kendi adını söyleme. Yalnız günlüğün metnini yaz.`;
  const way = WAYS[Math.floor(l.r.u('way', l.day) * WAYS.length)], n = Math.max(1, said.length);
  const user = `Ruh halin: ${MOOD[mood]}. ${way} En çok ${n + 1} cümle.${days > 12 ? ` En son ${days} gün önce yazmıştın, bir türlü fırsat olmadı.` : ''}\nOlaylar:\n${said.length ? said.map((h) => '- ' + h.say).join('\n') : '- anlatacak pek bir şey yok, sıradan günler'}`;
  return (await gemma(system, user, l.seed * 10007 + l.day)).replace(/^["“]|["”]$/g, '').replace(/\s*\n+\s*/g, ' ');
}
export async function writeIntro(l: Life, lines: string[], age: number, trade: string) {
  return (await gemma(`Sen ${l.name}, ${age} yaşında, ${trade}. Yeni bir günlük uygulamasına ilk gün kendini uzun uzun tanıtıyorsun. Gündelik, içten Türkçe, birinci tekil şahıs, 14-20 cümle, düz paragraflar. Verilen her bilgiyi söyle, bütün özel isimleri aynen kullan, yeni bilgi uydurma. Yalnız metni yaz.`, lines.map((x) => '- ' + x).join('\n'), l.seed, { n: 1100 })).trim();
}
