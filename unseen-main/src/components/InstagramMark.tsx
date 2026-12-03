import { useId } from 'react';

export default function InstagramMark({ kind = 'profile', className }: { kind?: 'profile' | 'reel'; className?: string }) {
  const gradientId = `instagram-${useId().replace(/:/g, '')}`;
  const color = `url(#${gradientId})`;
  return (
    <svg className={`${kind === 'profile' ? 'music-instagram-mark' : 'music-reel-mark'}${className ? ` ${className}` : ''}`}
      viewBox="0 0 32 32" width={20} height={20} aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0%" x2="100%" y1="100%" y2="0%">
          <stop stopColor="#ffd776" /><stop offset=".48" stopColor="#ff3d77" /><stop offset="1" stopColor="#a23cff" />
        </linearGradient>
      </defs>
      <g fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.8">
        <rect x="3.2" y="3.2" width="25.6" height="25.6" rx="7" />
        {kind === 'profile' ? <>
          <circle cx="16" cy="16" r="6" />
          <path d="M23.2 8.8h.01" strokeWidth="3.6" />
        </> : <path d="M3.3 11.6h25.4M10 3.3l5.5 8.3m3.9-8.3 5.5 8.3" />}
      </g>
      {kind === 'reel' && <path d="M13 15.6v9.2l7.8-4.6z" fill={color} />}
    </svg>
  );
}
