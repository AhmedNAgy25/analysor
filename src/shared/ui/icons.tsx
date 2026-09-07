export function Icon({
  name,
  className = 'w-3.5 h-3.5',
}: {
  name: string
  className?: string
}) {
  const p = { className, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  switch (name) {
    case 'upload':
      return <svg {...p}><path d="M8 11V3m0 0L4.5 6.5M8 3l3.5 3.5M2.5 13h11" /></svg>
    case 'close':
      return <svg {...p}><path d="m4 4 8 8m0-8-8 8" /></svg>
    case 'trash':
      return <svg {...p}><path d="M2.5 4h11M6.5 4V2.5h3V4M4 4l.7 9.5h6.6L12 4M6.5 7v4M9.5 7v4" /></svg>
    case 'check':
      return <svg {...p}><path d="m3 8.5 3.2 3.2L13 5" /></svg>
    case 'copy':
      return <svg {...p}><rect x="5.5" y="5.5" width="8" height="8" rx="1" /><path d="M10.5 3.5h-6a1 1 0 0 0-1 1v6" /></svg>
    case 'search':
      return <svg {...p}><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
    case 'chevron-down':
      return <svg {...p}><path d="m4 6 4 4 4-4" /></svg>
    case 'chevron-right':
      return <svg {...p}><path d="m6 4 4 4-4 4" /></svg>
    case 'file':
      return <svg {...p}><path d="M9.5 1.5h-5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V4.5z" /><path d="M9.5 1.5V4.5h3" /></svg>
    case 'chart':
      return <svg {...p}><path d="M2 13.5h12M4 13V9.5m4 3.5V5.5m4 7.5V7.5" /></svg>
    case 'list':
      return <svg {...p}><path d="M3 3.5h10M3 8h10M3 12.5h10" /><path d="M1 3.5h.5M1 8h.5M1 12.5h.5" /></svg>
    case 'waterfall':
      return <svg {...p}><path d="M2 13.5h12" /><path d="M3.5 10v3.5M7 6.5v7M10.5 3v10.5M13 6.5v7" /></svg>
    case 'diff':
      return <svg {...p}><path d="M2 5h8m0 0L8 3m2 2-2 2M14 11H6m0 0 2-2m-2 2 2 2" /></svg>
    case 'info':
      return <svg {...p}><circle cx="8" cy="8" r="6.5" /><path d="M8 7.5V11M8 5.2v.3" /></svg>
    case 'refresh':
      return <svg {...p}><path d="M13 8a5 5 0 1 1-1.5-3.5M13 2v3h-3" /></svg>
    case 'filter':
      return <svg {...p}><path d="M2 3.5h12l-4.5 5v3.5L6.5 13V8.5z" /></svg>
    default:
      return null
  }
}
