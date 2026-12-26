import { redirect } from 'next/navigation';

/** The roads are lived in the village now (C145): old links open there. */
export default function Page() {
  redirect('/dashboard#dunyam');
}
