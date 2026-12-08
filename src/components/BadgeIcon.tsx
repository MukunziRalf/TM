import React from 'react';

interface BadgeIconProps {
  badgeId: string;
  unlocked: boolean;
  size?: number;
}

export const BadgeIcon: React.FC<BadgeIconProps> = ({
  badgeId,
  unlocked,
  size = 44,
}) => {
  const strokeColor = unlocked ? 'var(--accent)' : '#475569';
  const fillGlow = unlocked ? 'var(--accent-soft)' : 'rgba(15, 23, 42, 0.5)';

  const renderGlyph = () => {
    switch (badgeId) {
      case 'first-spark':
        return (
          <path
            d="M24 10L27.5 20.5L38 24L27.5 27.5L24 38L20.5 27.5L10 24L20.5 20.5L24 10Z"
            stroke={strokeColor}
            strokeWidth="2"
            fill={unlocked ? 'var(--accent-soft)' : 'none'}
            strokeLinejoin="round"
          />
        );
      case 'velocity-60':
      case 'velocity-90':
      case 'mach-120':
        return (
          <>
            <path
              d="M12 30C12 22.82 17.37 17 24 17C30.63 17 36 22.82 36 30"
              stroke={strokeColor}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M24 29L31 20"
              stroke={strokeColor}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="24" cy="30" r="2.5" fill={strokeColor} />
          </>
        );
      case 'surgical-98':
      case 'zero-error':
        return (
          <>
            <circle cx="24" cy="24" r="11" stroke={strokeColor} strokeWidth="2" />
            <circle cx="24" cy="24" r="5" stroke={strokeColor} strokeWidth="1.8" />
            <path
              d="M24 9V14M24 34V39M9 24H14M34 24H39"
              stroke={strokeColor}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </>
        );
      case 'streak-3':
      case 'streak-7':
      case 'streak-30':
        return (
          <path
            d="M25.5 11L15 26H24L22.5 37L33 22H24L25.5 11Z"
            stroke={strokeColor}
            strokeWidth="2"
            fill={unlocked ? 'var(--accent-soft)' : 'none'}
            strokeLinejoin="round"
          />
        );
      case 'mistake-tamer':
        return (
          <>
            <rect x="13" y="15" width="22" height="18" rx="3" stroke={strokeColor} strokeWidth="2" />
            <path
              d="M18 22L22 26L30 18"
              stroke={strokeColor}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      default:
        return (
          <>
            <polygon
              points="24,10 36,17 36,31 24,38 12,31 12,17"
              stroke={strokeColor}
              strokeWidth="2"
              fill={unlocked ? 'var(--accent-soft)' : 'none'}
            />
            <circle cx="24" cy="24" r="4" stroke={strokeColor} strokeWidth="2" />
          </>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <polygon
        points="24,2 43,13 43,35 24,46 5,35 5,13"
        fill={fillGlow}
        stroke={strokeColor}
        strokeWidth="1.5"
        strokeOpacity={unlocked ? 0.9 : 0.45}
      />
      {renderGlyph()}
    </svg>
  );
};
