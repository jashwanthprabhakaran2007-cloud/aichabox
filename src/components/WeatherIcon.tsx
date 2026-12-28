interface WeatherIconProps {
  code: number;
  isDay?: number;
  size?: number;
  className?: string;
}

export function WeatherIcon({ code, isDay = 1, size = 32, className = '' }: WeatherIconProps) {
  // Thunderstorm (95, 96, 99)
  if ([95, 96, 99].includes(code)) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <g className="anim-float">
          <path d="M14 29h21a7 7 0 0 0 .8-13.95A10 10 0 0 0 16.4 13a8 8 0 0 0-2.4 16Z" fill="#475569" />
          <path d="M14 29h21a7 7 0 0 0 .8-13.95A10 10 0 0 0 16.4 13a8 8 0 0 0-2.4 16Z" fill="url(#stormCloud)" />
        </g>
        <path d="M26 26l-6 9h5l-2 9 8-11h-5l3-7h-3Z" fill="#FACC15" className="anim-bolt" />
        <defs>
          <linearGradient id="stormCloud" x1="12" y1="10" x2="36" y2="30" gradientUnits="userSpaceOnUse">
            <stop stopColor="#64748B" />
            <stop offset="1" stopColor="#334155" />
          </linearGradient>
        </defs>
      </svg>
    );
  }

  // Snow (71-77, 85-86)
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <path d="M14 28h21a7 7 0 0 0 .8-13.95A10 10 0 0 0 16.4 12a8 8 0 0 0-2.4 16Z" fill="#CBD5E1" className="anim-float" />
        <circle cx="17" cy="34" r="2.2" fill="#E0F2FE" className="anim-rain-1" />
        <circle cx="24" cy="37" r="2.2" fill="#BAE6FD" className="anim-rain-2" />
        <circle cx="31" cy="34" r="2.2" fill="#E0F2FE" className="anim-rain-3" />
      </svg>
    );
  }

  // Rain / Drizzle / Showers (51-67, 80-82)
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <g className="anim-float">
          <path d="M14 28h21a7 7 0 0 0 .8-13.95A10 10 0 0 0 16.4 12a8 8 0 0 0-2.4 16Z" fill="#94A3B8" />
        </g>
        <line x1="17" y1="31" x2="15" y2="37" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" className="anim-rain-1" />
        <line x1="24" y1="32" x2="22" y2="39" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" className="anim-rain-2" />
        <line x1="31" y1="31" x2="29" y2="37" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" className="anim-rain-3" />
      </svg>
    );
  }

  // Fog (45, 48)
  if (code === 45 || code === 48) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <path d="M14 25h21a6.5 6.5 0 0 0 .7-12.95A9.5 9.5 0 0 0 16.6 10a7.5 7.5 0 0 0-2.6 15Z" fill="#94A3B8" opacity="0.85" />
        <line x1="10" y1="31" x2="36" y2="31" stroke="#CBD5E1" strokeWidth="2.6" strokeLinecap="round" opacity="0.8" />
        <line x1="14" y1="37" x2="38" y2="37" stroke="#94A3B8" strokeWidth="2.6" strokeLinecap="round" opacity="0.7" />
      </svg>
    );
  }

  // Overcast (3)
  if (code === 3) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <g className="anim-float">
          <path d="M19 25h17a6 6 0 0 0 .6-11.95A8.5 8.5 0 0 0 21 12a6.5 6.5 0 0 0-2 13Z" fill="#64748B" />
          <path d="M12 34h21a6.5 6.5 0 0 0 .7-12.96A9.5 9.5 0 0 0 15.2 19a7.5 7.5 0 0 0-3.2 15Z" fill="#CBD5E1" />
        </g>
      </svg>
    );
  }

  // Partly cloudy (2)
  if (code === 2) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        {isDay ? (
          <circle cx="31" cy="17" r="7" fill="#FBBF24" />
        ) : (
          <path d="M33 11a7 7 0 1 0 6 10.5 6 6 0 0 1-6-10.5Z" fill="#CBD5E1" />
        )}
        <path d="M11 35h22a6.5 6.5 0 0 0 .7-12.96A9.5 9.5 0 0 0 15.2 20a7.5 7.5 0 0 0-4.2 15Z" fill="#E2E8F0" className="anim-float" />
      </svg>
    );
  }

  // Clear / Mainly clear (0, 1)
  if (isDay) {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <g className="anim-spin-slow" style={{ transformOrigin: '24px 24px' }}>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="24"
              y1="6"
              x2="24"
              y2="10"
              stroke="#FBBF24"
              strokeWidth="2.8"
              strokeLinecap="round"
              transform={`rotate(${deg} 24 24)`}
            />
          ))}
        </g>
        <circle cx="24" cy="24" r="9.5" fill="url(#sunGrad)" />
        <defs>
          <radialGradient id="sunGrad" cx="35%" cy="35%" r="70%">
            <stop stopColor="#FDE68A" />
            <stop offset="1" stopColor="#F59E0B" />
          </radialGradient>
        </defs>
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path
        d="M31 12.5A12 12 0 1 0 36 30.8 10 10 0 0 1 31 12.5Z"
        fill="#E2E8F0"
        className="anim-float"
      />
      <circle cx="35" cy="14" r="1.5" fill="#93C5FD" />
      <circle cx="39" cy="21" r="1.2" fill="#BAE6FD" />
    </svg>
  );
}
