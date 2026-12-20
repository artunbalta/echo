export const PROFILE =
  'M140 7C57 33 0 107 0 200c0 91 59 170 151 194l-15-61c-3-13 1-19 13-19h19c11 0 18-9 18-21v-27l-26-5 26-9v-24h13c7 0 9-5 6-12l-35-70c0-55-9-99-30-139Z';
export const Envelope = ({ open }: { open?: boolean }) => (
  <svg viewBox="0 0 24 19" aria-hidden="true" fill="currentColor">
    {open ? (
      <path d="M0 8.5 12 0l12 8.5V19H0Zm3.2 1L12 15.2l8.8-5.7L12 3.2Z" fillRule="evenodd" />
    ) : (
      <>
        <path d="M0 1h24v17H0Z" />
        <path d="m1 2 11 9L23 2" fill="none" stroke="#fff" strokeWidth="1.7" />
      </>
    )}
  </svg>
);
/** Forenod's own profile, small, for when it speaks. */
export const Head = ({ className, does }: { className?: string; does?: 'yes' | 'no' }) => (
  <svg className={className} data-do={does} viewBox="0 0 212 400" aria-hidden="true">
    <path d={PROFILE} />
    <circle cx="122" cy="158" r="25" fill="#fff" />
    <circle cx="126" cy="158" r="13" />
  </svg>
);
