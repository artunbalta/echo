import type { Draft } from './imports';
import { lower, type Kind } from './memory';
import { either } from './tongue';

const heading = (s: string) =>
  lower(s.trim())
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
const keyText = (title: string) => lower(clean(title)).normalize('NFC');
const sections: Record<string, Kind> = {
  summary: 'notes',
  profile: 'notes',
  about: 'notes',
  hakkimda: 'notes',
  ozet: 'notes',
  profil: 'notes',
  contact: 'notes',
  iletisim: 'notes',
  experience: 'career',
  workexperience: 'career',
  professionalexperience: 'career',
  employmenthistory: 'career',
  deneyim: 'career',
  deneyimler: 'career',
  isdeneyimi: 'career',
  isdeneyimleri: 'career',
  education: 'education',
  egitim: 'education',
  egitimbilgileri: 'education',
  educationandtraining: 'education',
  skills: 'skills',
  topskills: 'skills',
  yetenekler: 'skills',
  beceriler: 'skills',
  languages: 'skills',
  diller: 'skills',
  certifications: 'skills',
  sertifikalar: 'skills',
  teknikbeceriler: 'skills',
  projects: 'projects',
  projeler: 'projects',
  awards: 'notes',
  publications: 'notes',
  yayinlar: 'notes',
};
function sectionsFromText(text: string, file: string): Draft[] {
  const parts: { title: string; kind: Kind; body: string[] }[] = [{ title: file, kind: 'notes', body: [] }];
  for (const line of text.split(/\r?\n/).map(clean).filter(Boolean)) {
    const key = heading(line);
    const kind = Object.hasOwn(sections, key) ? sections[key] : undefined;
    if (kind) parts.push({ title: line, kind, body: [] });
    else if (!/^Page \d+ of \d+$/i.test(line)) parts.at(-1)!.body.push(line);
  }
  const drafts: Draft[] = [];
  for (const part of parts) {
    if (!part.body.length) continue;
    if (part.kind === 'skills' && part.body.every((l) => l.length < 75)) {
      for (const skill of part.body)
        drafts.push({
          title: skill,
          kind: 'skills',
          text: part.title + ' · ' + file,
          external: 'skill-' + keyText(skill),
        });
    } else {
      const title =
        part.kind === 'education' || part.kind === 'career' ? part.body[0].slice(0, 90) : part.title;
      drafts.push({
        title,
        kind: part.kind,
        text: part.body.join('\n'),
        external: file + '-' + part.title + '-' + drafts.length,
      });
    }
  }
  if (!drafts.length) throw Error(either('No selectable text was found. Use a PDF with text, or a text file.', 'Seçilebilir metin bulunamadı. Yazı içeren PDF veya metin dosyası kullan.'));
  return drafts.slice(0, 250);
}
const allowed =
  /^(profile|positions|education|skills|certifications|languages|projects|volunteer experience|courses|profil|deneyim|egitim|yetenekler)\.csv$/i;
async function archive(file: File, docx = false) {
  const { unzipSync, strFromU8 } = await import('fflate');
  let total = 0;
  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (entry) => {
      const keep = docx
        ? entry.name === 'word/document.xml'
        : allowed.test(entry.name.split('/').at(-1) ?? '');
      if (!keep) return false;
      total += entry.originalSize;
      if (total > 12 * 1024 * 1024) throw Error(either('The archive is very large. Choose the CSV file on its own.', 'Arşiv çok büyük. İlgili CSV dosyasını ayrı seç.'));
      return true;
    },
  });
  return Object.entries(entries).map(([path, bytes]) => ({
    name: path.split('/').at(-1)!,
    body: strFromU8(bytes),
  }));
}
// Only profile sections are imported. Messages, contact lists, phone numbers and email files are ignored.
export async function linkedInCSV(name: string, body: string): Promise<Draft[]> {
  const { parse } = await import('csv-parse/browser/esm/sync');
  const rows = parse(body, {
    bom: true,
    skip_empty_lines: true,
    columns: (headers: string[]) => headers.map(heading),
    relax_column_count: true,
    trim: true,
    max_record_size: 200000,
    delimiter: body.split(/\r?\n/)[0].includes(';') ? ';' : ',',
  }) as Record<string, string>[];
  const type = heading(name.replace(/\.csv$/i, ''));
  const drafts: Draft[] = [];
  for (const row of rows.slice(0, 250)) {
    const get = (...keys: string[]) => keys.map((k) => row[k]?.trim()).find(Boolean) || '';
    const [first, last] = [get('firstname', 'ad'), get('lastname', 'soyad')];
    let title = '',
      kind: Kind = 'notes',
      text = '',
      self = false;
    const join = (...s: string[]) => s.filter(Boolean).join(' · ');
    const dates = [
      get('startedon', 'startdate', 'baslangictarihi'),
      get('finishedon', 'enddate', 'bitistarihi'),
    ]
      .filter(Boolean)
      .join(' – ');
    const description = get('description', 'aciklama');
    if (type === 'profile' || type === 'profil' || (first && get('headline', 'industry', 'summary'))) {
      title = clean(first + ' ' + last) || get('name');
      self = true;
      text = join(
        get('headline', 'baslik'),
        get('industry', 'sektor'),
        get('geolocation', 'location', 'konum'),
        get('summary', 'ozet'),
      );
    } else if (type === 'education' || type === 'egitim' || get('schoolname')) {
      title = get('schoolname', 'school', 'okuladi', 'okul');
      kind = 'education';
      text = join(
        get('degreename', 'degree', 'derece'),
        get('fieldofstudy', 'bolum'),
        dates,
        get('notes', 'notlar'),
        description,
      );
    } else if (type === 'positions' || type === 'deneyim' || get('companyname')) {
      title = join(get('companyname', 'company', 'sirketadi'), get('title', 'unvan'));
      kind = 'career';
      text = join(dates, get('location', 'konum'), description);
    } else if (type === 'projects' || type === 'volunteerexperience') {
      title = get('title', 'name', 'organization');
      kind = 'projects';
      text = join(dates, description);
    } else if (['skills', 'languages', 'certifications', 'courses', 'yetenekler'].includes(type)) {
      title = get('name', 'skill', 'language', 'ad', 'yetenek');
      kind = 'skills';
      text = join(get('authority', 'proficiency'), dates, description);
    }
    if (title)
      drafts.push({
        title,
        kind,
        text: text || name,
        external:
          type === 'skills' || type === 'yetenekler'
            ? 'skill-' + keyText(title)
            : 'li-' + type + '-' + keyText(title) + '-' + dates,
        self,
      });
  }
  return drafts;
}
export async function profileFile(file: File): Promise<Draft[]> {
  const name = file.name,
    title = name.replace(/\.[^.]+$/, '');
  if (/\.csv$/i.test(name)) {
    if (/^(connections|messages|contacts|invitations|address book|imported contacts)\b/i.test(name))
      throw Error(either('Contact lists and messages are not imported. Choose the profile CSV file.', 'Kişi listeleri ve mesajlar içe aktarılmaz. Profil CSV dosyası seç.'));
    return linkedInCSV(name, await file.text());
  }
  if (/\.zip$/i.test(name)) {
    const entries = await archive(file);
    const parts = await Promise.all(entries.map((d) => linkedInCSV(d.name, d.body)));
    if (!parts.flat().length) throw Error(either('No profile, job, skill or education record was found in the archive.', 'Arşivde profil, iş, beceri veya eğitim kaydı bulunamadı.'));
    return parts
      .flat()
      .sort((a, b) => Number(!!b.self) - Number(!!a.self))
      .slice(0, 250);
  }
  if (/\.pdf$/i.test(name)) {
    const { extractTextItems } = await import('unpdf');
    const { items } = await extractTextItems(new Uint8Array(await file.arrayBuffer()));
    const lines: string[] = [];
    for (const page of items) {
      let line = '',
        lastY = Infinity;
      for (const item of page) {
        if (line && Math.abs(item.y - lastY) > 3) {
          lines.push(line);
          line = '';
        }
        line += item.str;
        lastY = item.y;
        if (item.hasEOL) {
          lines.push(line);
          line = '';
        }
      }
      if (line) lines.push(line);
    }
    return sectionsFromText(lines.join('\n'), title);
  }
  if (/\.docx$/i.test(name)) {
    const xml = (await archive(file, true))[0]?.body;
    if (!xml) throw Error(either('The Word document could not be opened.', 'Word belgesi açılamadı.'));
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const lines = Array.from(doc.getElementsByTagNameNS('*', 'p'), (p) =>
      Array.from(p.getElementsByTagNameNS('*', 't'), (e) => e.textContent).join(''),
    );
    return sectionsFromText(lines.join('\n'), title);
  }
  const body = await file.text();
  if (/\.json$/i.test(name))
    return [{ title, text: JSON.stringify(JSON.parse(body), null, 2), external: 'document-' + name }];
  return sectionsFromText(body, title);
}
