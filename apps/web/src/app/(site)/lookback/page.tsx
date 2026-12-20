import type { Metadata } from 'next';
import { here } from '@/server/lang';
import { where } from '@/server/where';
import { Paper } from '@/components/Site';
import LookBack from '@/components/look/LookBack';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await here();
  return {
    title: t('Look back', 'Geriye bakış'),
    description: t(
      'See what your coding agent did without asking, counted on your own computer.',
      'Kod yazan ajanının sana sormadan neler yaptığını gör; kendi bilgisayarında sayılır.',
    ),
  };
}
export default async function Page() {
  const [{ lang }, w] = [await here(), await where()];
  return (
    <Paper on="/lookback">
      <LookBack lang={lang} where={w} />
    </Paper>
  );
}
