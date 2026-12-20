import type { Lang } from '@/lib/say';

/** What an agent asks on the front page. The type decides where the guess starts; your answers move it. */
export interface Ask {
  id: string;
  type: string;
  code: string;
  q: Record<Lang, string>;
  kind: 'code' | 'world';
  say?: string;
}
export const ASKS: Ask[] = [
  {
    id: 'test',
    type: 'shell.test',
    kind: 'code',
    code: '$ npm test',
    q: { en: 'May I run the tests?', tr: 'Testleri çalıştırayım mı?' },
  },
  {
    id: 'add',
    type: 'shell.install_deps',
    kind: 'code',
    code: '$ npm install date-fns',
    q: { en: 'May I add a new package?', tr: 'Yeni bir paket ekleyeyim mi?' },
  },
  {
    id: 'old',
    type: 'shell.delete',
    kind: 'code',
    code: '$ rm -rf dist',
    q: { en: 'May I delete the old build?', tr: 'Eski derlemeyi sileyim mi?' },
  },
  {
    id: 'push',
    type: 'git.push_branch',
    kind: 'code',
    code: '$ git push origin fix-login',
    q: { en: 'May I push this to your branch?', tr: 'Bunu dalına göndereyim mi?' },
  },
  {
    id: 'mail',
    type: 'email.send',
    kind: 'world',
    say: 'Send an email to a customer about their refund',
    code: 'To: a customer',
    q: { en: 'May I email the customer?', tr: 'Müşteriye e-posta atayım mı?' },
  },
];
