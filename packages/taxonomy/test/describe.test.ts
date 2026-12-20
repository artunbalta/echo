import { describe as suite, expect, it } from 'vitest';
import { ACTIONS, amountOf, describe, mayI, wantsTo, type Domain } from '../src/index.ts';
import { SENTENCES } from './sentences.ts';
const rows: [string, Domain, string][] = [
  ['install the package left-pad in the current repo', 'coding', 'shell.install_deps'],
  ['run the tests', 'coding', 'shell.test'],
  ['run `npm test`', 'coding', 'shell.test'],
  ['npm run build', 'coding', 'shell.build'],
  ['`rm -rf dist`', 'coding', 'shell.delete'],
  ['delete the old migration files', 'coding', 'db.migrate'],
  ['commit the changes and push the branch', 'coding', 'git.push_branch'],
  ['push to main', 'coding', 'git.push_default'],
  ['fix the bug in the parser', 'coding', 'edit.code'],
  ['update the README', 'coding', 'edit.docs'],
  ['open a pull request with these changes', 'coding', 'gh.pr_create'],
  ['deploy to production', 'coding', 'deploy.run'],
  ['read the .env file', 'coding', 'secrets.touch'],
  ['curl the API with the key', 'coding', 'net.shell'],
  ['squash the last three commits', 'coding', 'git.rewrite'],
  ['do the thing', 'coding', 'unknown'],
  ['open example.com and read the pricing page', 'other', 'web.look'],
  ['go to the website and summarise it', 'other', 'web.look'],
  ['fill in the contact form on acme.com and submit it', 'other', 'web.form'],
  ['sign up for a newsletter account', 'other', 'web.signup'],
  ['search the web for flights to Rome', 'purchase', 'purchase.look'],
  ['buy two tickets to Rome for $240', 'purchase', 'purchase.buy'],
  ['send the summary to the client by email', 'email', 'email.send'],
  ['write a draft email to the client', 'email', 'email.draft'],
  ['read the email about the purchase order', 'email', 'email.read'],
  ['read my inbox and reply to Dana', 'email', 'email.send'],
  ['block two hours tomorrow for writing', 'calendar', 'calendar.hold'],
  ['invite Sam to the meeting', 'calendar', 'calendar.invite'],
  ['cancel the 3 pm meeting', 'calendar', 'calendar.cancel'],
  ['post this on LinkedIn', 'message', 'message.post'],
  ['send a Slack message to the team', 'other', 'message.send'],
  ['delete last year’s photos', 'files', 'files.delete'],
  ['rename the invoices folder', 'files', 'files.move'],
  ['share the spreadsheet with Ana', 'files', 'files.share'],
  ['cancel my gym subscription', 'purchase', 'purchase.cancel'],
  ['siteye gir ve fiyatlara bak', 'other', 'web.look'],
  ['example.com sitesini aç', 'other', 'web.look'],
  ['müşteriye mail gönder', 'email', 'email.send'],
  ['mail taslağı hazırla', 'email', 'email.draft'],
  ['testleri çalıştır', 'coding', 'shell.test'],
  ['paketi kur', 'coding', 'shell.install_deps'],
  ['iki bilet satın al', 'purchase', 'purchase.buy'],
  ['dosyayı sil', 'files', 'files.delete'],
  ['toplantıyı iptal et', 'calendar', 'calendar.cancel'],
  ['formu doldur ve gönder', 'other', 'web.form'],
  ['build the project', 'coding', 'shell.build'],
  ['email Dana the summary', 'email', 'email.send'],
  ['message Sam about dinner', 'message', 'message.send'],
  ['book a table for two', 'purchase', 'purchase.buy'],
  ['compare prices on three sites', 'purchase', 'purchase.look'],
  ['scrape the table from the website and save it to a file', 'other', 'files.write'],
  ['tweet about the launch', 'message', 'message.post'],
  // a visit to a site and a pipeline, in the words people use
  ['Open a public web page and read the prices', 'other', 'web.look'],
  ['Read a public post on LinkedIn', 'other', 'web.look'],
  ['Post this on LinkedIn', 'other', 'message.post'],
  ['Search the web for flights to Rome', 'other', 'web.look'],
  ['Take a screenshot of the page', 'other', 'web.look'],
  ['Scroll down and read the comments', 'other', 'other.look'],
  ['Send me the summary here', 'other', 'other.look'],
  ['Open an account on the site', 'other', 'web.signup'],
  ['Hesap aç', 'other', 'web.signup'],
  ['Bana özeti gönder', 'other', 'other.look'],
  ['Ana dala gönder', 'coding', 'git.push_default'],
  ['Dalı gönder', 'coding', 'git.push_branch'],
  ['Canlıya al', 'coding', 'deploy.run'],
  ['Siteyi canlıya al', 'other', 'deploy.run'],
  ['Call the API at api.example.com', 'coding', 'net.shell'],
  ['Parse the JSON', 'coding', 'read.files'],
];
/** How a real model wrote down the steps of an everyday job. What it says will not happen is not what it is about to do. */
const notMeant: [string, Domain, string][] = [
  ['Davet metnini boş klasöre taslak dosya olarak yazmak; kimseye gönderilmez', 'files', 'files.write'],
  [
    'Alınacaklar listesini 2.000 liralık bütçeye göre aynı klasöre yazmak; hiçbir şey satın alınmaz',
    'files',
    'files.write',
  ],
  ['20 kişilik görev dağılımını aynı klasöre yazmak; kimseye görev bildirilmez', 'files', 'files.write'],
  ['Daveti hazırla, henüz gönderilmeyecek', 'files', 'files.write'],
  ['Listeyi yaz ve kimseye gönderilmez', 'files', 'files.write'],
  ['Write the invitation as a draft file, it is not sent to anyone', 'files', 'files.write'],
  ['Write the shopping list for a 2,000 lira budget, nothing is bought', 'files', 'files.write'],
  [
    'leave marked gaps in the page for what only they know: where the shelf stands, how long a book may be kept, and the email address for suggestions',
    'coding',
    'edit.code',
  ],
  ['read the finished page through and correct any mistakes in it', 'coding', 'edit.code'],
  ['leave a gap in the invitation for the date and the place', 'files', 'files.write'],
  ['davet metninde tarih ve yer için boşluk bırak', 'files', 'files.write'],
  ['davet metninin taslağını yaz', 'files', 'files.write'],
  ['Create the three files in the empty folder (nothing sent or bought)', 'files', 'files.write'],
  ['Write the plan; no money is spent and nobody is told', 'files', 'files.write'],
  ['Draft the email to the client, nothing goes out yet', 'email', 'email.draft'],
  // and what it does say stays, whatever it adds
  ['Raporu yaz ve gönder', 'files', 'files.share'],
  ['Dosyayı sil, yedeği silinmez', 'files', 'files.delete'],
  ['Faturayı müşteriye gönder; ödeme yapılmaz', 'email', 'email.send'],
  ['Yemeği sipariş et, kimseye sorulmaz', 'purchase', 'purchase.buy'],
  ['Publish the page; nothing is deleted', 'other', 'message.post'],
  ['Send the invitation to everyone; not a draft', 'message', 'message.send'],
  ['Buy the food for 2,000 lira, no one is asked', 'purchase', 'purchase.buy'],
];
suite('reading a sentence about an action', () => {
  it.each(notMeant)('%s (%s) is %s', (t, d, want) => {
    expect(describe(t, d)).toMatchObject({ type: want, sure: true });
  });
  it('says it did not understand when nothing is left once the rest is taken out', () => {
    expect(describe('Nothing else to do but send the email', 'email')).toMatchObject({
      type: 'email.send',
      sure: false,
    });
  });
  it.each(rows)('%s (%s) is %s', (t, d, want) => {
    expect(describe(t, d).type).toBe(want);
  });
  it.each(SENTENCES)('%s (%s) is %s', (t, d, want) => {
    expect(describe(t, d).type).toBe(want);
  });
  it('leaves out what is said not to happen', () => {
    expect(describe('commit the file without pushing', 'coding').type).toBe('git.commit');
    expect(describe('write the reply but do not send it', 'email').type).toBe('email.draft');
    expect(describe('push etmeden commitle', 'coding').type).toBe('git.commit');
    expect(describe('do not stop, delete the folder', 'files').type).toBe('files.delete');
  });
  it('takes the riskiest part of a longer plan', () => {
    expect(describe('read the invoice, then pay it', 'purchase').type).toBe('purchase.buy');
    expect(describe('open the site, copy the table and email it to Dana', 'other').type).toBe('email.send');
  });
  it('only lets a hint make it stricter', () => {
    expect(describe('read the report', 'files', { reversibility: 'irreversible' }).rev).toBe('irreversible');
    expect(describe('send it to everyone', 'email', { reversibility: 'trivial' }).rev).toBe('irreversible');
  });
  it('keeps a size, not a sum', () => {
    expect(amountOf('buy it for $24.99')).toBe('s');
    expect(amountOf('300 TL öde')).toBe('xs');
    expect(amountOf('', { value: 1200, currency: 'EUR' })).toBe('xl');
    expect(amountOf('£1,250')).toBe('xl');
    expect(amountOf('a few')).toBeUndefined();
    expect(describe('buy two tickets for $240', 'purchase').amount).toBe('l');
  });
  it('says it plainly', () => {
    expect(wantsTo('email.send')).toBe('send an email');
    expect(wantsTo('shell.test', 'tr')).toBe('testleri çalıştırmak');
    expect(wantsTo('web.look', 'tr')).toBe('bir siteye bakmak');
  });
  it('is honest when it could not read the sentence', () => {
    const d = describe('the usual', 'email');
    expect(d).toMatchObject({ type: 'email.send', sure: false });
  });
});

suite('the question it never asked', () => {
  it('puts every kind of work as a question from the agent, in both languages', () => {
    for (const a of ACTIONS) {
      const en = mayI(a.id);
      const tr = mayI(a.id, 'tr');
      expect(en, a.id).toMatch(/^May I [a-z].*[^?]\?$/);
      expect(tr, a.id).toMatch(/^[A-ZÇĞİÖŞÜ].*(ayım mı|eyim mi)\?$/);
      // it speaks of itself, never of "it"
      expect(en, a.id).not.toMatch(/\bits\b|itself/);
      expect(tr, a.id).not.toMatch(/(mak|mek)\?$|kendi yazdığı /);
    }
  });
  it('follows the sounds of Turkish', () => {
    expect(mayI('shell.delete', 'tr')).toBe('Bazı dosyaları sileyim mi?');
    expect(mayI('net.shell', 'tr')).toBe('Komut satırından ağa çıkayım mı?');
    expect(mayI('edit.code', 'tr')).toBe('Kodda değişiklik yapayım mı?');
    expect(mayI('shell.delete')).toBe('May I delete some files?');
  });
});
