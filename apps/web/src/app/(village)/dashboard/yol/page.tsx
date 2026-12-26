import Roads from './Roads';
import '../life/life.css';
import './yol.css';

export const metadata = { title: 'Forenod · Önündeki yollar', robots: { index: false, follow: false } };

export default function Page() {
  return <Roads />;
}
