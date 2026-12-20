import { ImageResponse } from 'next/og';

export const alt = 'xlai: Excel in. Web calculator out.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const BLUE = '#0f7a4a';
const GREEN = '#1f9d55';

export default function OgImage() {
  const cells = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const answer = r === 2 && c === 2;
      cells.push(<rect key={`${r}${c}`} x={10 + c * 16} y={10 + r * 16} width={12} height={12} rx={3} fill={answer ? '#c9f2db' : '#fff'} fillOpacity={answer ? 1 : c === 0 ? 0.5 : 1} />);
    }
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 96px', background: '#fbfaf7', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <svg width="150" height="150" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="16" fill={BLUE} />
            {cells}
            <path d="M44.6 48.4 l2.8 2.9 l4.6 -5.6" fill="none" stroke={BLUE} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{ display: 'flex', marginLeft: 36, fontSize: 130, fontWeight: 800, letterSpacing: -4, color: '#16181d' }}>
            xl<span style={{ color: BLUE }}>ai</span>
          </div>
        </div>
        <div style={{ display: 'flex', marginTop: 48, fontSize: 64, fontWeight: 700, color: '#16181d' }}>Excel in. Web calculator out.</div>
        <div style={{ display: 'flex', marginTop: 16, fontSize: 34, color: '#4a5160' }}>Same results as Excel, checked and shown to you.</div>
      </div>
    ),
    size,
  );
}
