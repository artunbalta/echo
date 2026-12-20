import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';
export default () =>
  new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#fff',
      }}
    >
      <svg width="124" height="94" viewBox="0 0 24 18">
        <path d="M0 0h24v18H0Z" fill="#000" />
        <path d="m.6 1 11.4 9.4L23.4 1" fill="none" stroke="#fff" strokeWidth="1.7" />
      </svg>
    </div>,
    size,
  );
