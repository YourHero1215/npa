import React from 'react';

export type ToyKind =
  | 'santa'
  | 'reindeer'
  | 'sleigh'
  | 'bell'
  | 'gift'
  | 'tree'
  | 'snowman'
  | 'cookie'
  | 'star'
  | 'stocking'
  | 'train'
  | 'bear'
  | 'drum'
  | 'rocket'
  | 'guitar'
  | 'sled';

export const HolidayToySvg: React.FC<{ kind: ToyKind; className?: string }> = ({
  kind,
  className = 'w-10 h-10',
}) => {
  switch (kind) {
    case 'santa':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="24" cy="25" r="13" fill="#FDE68A" />
          <circle cx="19" cy="24" r="2.2" fill="#FCA5A5" />
          <circle cx="29" cy="24" r="2.2" fill="#FCA5A5" />
          <circle cx="20.5" cy="22" r="1.6" fill="#15294B" />
          <circle cx="27.5" cy="22" r="1.6" fill="#15294B" />
          <path d="M12 26 Q24 44 36 26 Z" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
          <circle cx="24" cy="25" r="2.5" fill="#F87171" />
          <path d="M11 19 L24 4 L37 19 Z" fill="#D92B2B" />
          <rect x="9" y="16" width="30" height="6" rx="3" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
          <circle cx="24" cy="4.5" r="3.5" fill="#FFFFFF" />
        </svg>
      );
    case 'reindeer':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M16 14 L11 4 M14 9 L8 10 M32 14 L37 4 M34 9 L40 10" stroke="#78350F" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="24" cy="28" rx="13" ry="12" fill="#B45309" stroke="#78350F" strokeWidth="1.5" />
          <ellipse cx="24" cy="32" rx="9" ry="6.5" fill="#FDE68A" />
          <circle cx="19.5" cy="24" r="2" fill="#15294B" />
          <circle cx="28.5" cy="24" r="2" fill="#15294B" />
          <circle cx="24" cy="30" r="4" fill="#EF4444" />
          <circle cx="22.8" cy="28.8" r="1.2" fill="#FFFFFF" opacity="0.8" />
        </svg>
      );
    case 'sleigh':
    case 'sled':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M6 36 H38 Q44 36 42 29" fill="none" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M13 30 V36 M32 30 V36" stroke="#D97706" strokeWidth="2.5" />
          <path d="M8 18 H38 Q42 18 38 30 H12 Q7 25 8 18 Z" fill="#D92B2B" stroke="#991B1B" strokeWidth="1.5" />
          <rect x="11" y="22" width="24" height="3.5" rx="1.5" fill="#FDE047" />
          <rect x="14" y="10" width="10" height="8" rx="2" fill="#128047" />
          <rect x="26" y="11" width="9" height="7" rx="2" fill="#0B7AD1" />
        </svg>
      );
    case 'bell':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="24" cy="37" r="4" fill="#92400E" />
          <path d="M24 9 Q36 11 37 28 L41 34 H7 L11 28 Q12 11 24 9 Z" fill="#FBBF24" stroke="#B45309" strokeWidth="1.8" />
          <ellipse cx="18" cy="22" rx="2.5" ry="7" fill="#FEF9C3" opacity="0.8" />
          <circle cx="19" cy="8.5" r="3.5" fill="#15803D" />
          <circle cx="29" cy="8.5" r="3.5" fill="#15803D" />
          <circle cx="24" cy="9" r="3.2" fill="#D92B2B" />
        </svg>
      );
    case 'gift':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="9" y="14" width="30" height="26" rx="4" fill="#D92B2B" stroke="#991B1B" strokeWidth="1.5" />
          <rect x="7" y="12" width="34" height="8" rx="3" fill="#EF4444" stroke="#991B1B" strokeWidth="1.2" />
          <rect x="21" y="12" width="6" height="28" fill="#FDE047" />
          <rect x="9" y="24" width="30" height="5" fill="#FDE047" />
          <ellipse cx="19" cy="10" rx="5.5" ry="3.2" transform="rotate(-20 19 10)" fill="#FBBF24" />
          <ellipse cx="29" cy="10" rx="5.5" ry="3.2" transform="rotate(20 29 10)" fill="#FBBF24" />
        </svg>
      );
    case 'tree':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="20" y="34" width="8" height="9" rx="1.5" fill="#78350F" />
          <polygon points="24,14 39,35 9,35" fill="#0F6B3A" />
          <polygon points="24,8 35,25 13,25" fill="#16A34A" />
          <polygon points="24,3 31,15 17,15" fill="#22C55E" />
          <circle cx="24" cy="4" r="2.8" fill="#FDE047" />
          <circle cx="20" cy="19" r="2" fill="#EF4444" />
          <circle cx="28" cy="24" r="2" fill="#FDE047" />
          <circle cx="19" cy="30" r="2" fill="#38BDF8" />
        </svg>
      );
    case 'snowman':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="24" cy="33" r="10.5" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.8" />
          <circle cx="24" cy="19" r="8" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.8" />
          <rect x="16" y="24" width="16" height="4" rx="2" fill="#D92B2B" />
          <circle cx="21" cy="17.5" r="1.4" fill="#15294B" />
          <circle cx="27" cy="17.5" r="1.4" fill="#15294B" />
          <polygon points="24,19 32,21 24,22.5" fill="#F97316" />
          <rect x="15" y="10" width="18" height="3" rx="1.5" fill="#1E293B" />
          <rect x="18" y="4" width="12" height="7" rx="1.5" fill="#1E293B" />
        </svg>
      );
    case 'cookie':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="16" fill="#D97706" stroke="#92400E" strokeWidth="2" />
          <circle cx="18" cy="18" r="2.5" fill="#451A03" />
          <circle cx="29" cy="16" r="2.2" fill="#451A03" />
          <circle cx="25" cy="25" r="2.8" fill="#451A03" />
          <circle cx="17" cy="29" r="2.3" fill="#451A03" />
          <circle cx="31" cy="30" r="2.4" fill="#451A03" />
          <circle cx="20" cy="15" r="1.2" fill="#FEF3C7" opacity="0.6" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <polygon
            points="24,5 29.5,16.5 42,18 33,27 35.5,39.5 24,33.5 12.5,39.5 15,27 6,18 18.5,16.5"
            fill="#FBBF24"
            stroke="#B45309"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <polygon points="24,11 27,18 34,19 29,24 30,31 24,27.5" fill="#FEF08A" opacity="0.7" />
        </svg>
      );
    case 'stocking':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path
            d="M17 11 H31 V28 Q31 37 24 41 Q17 44 12 39 Q8 34 14 28 L17 25 Z"
            fill="#D92B2B"
            stroke="#991B1B"
            strokeWidth="1.8"
          />
          <rect x="15" y="7" width="18" height="8" rx="3" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
          <circle cx="24" cy="34" r="4" fill="#16A34A" opacity="0.8" />
        </svg>
      );
    case 'train':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="11" y="10" width="6" height="10" rx="2" fill="#1E293B" />
          <rect x="8" y="18" width="28" height="15" rx="4" fill="#D92B2B" stroke="#991B1B" strokeWidth="1.5" />
          <rect x="24" y="10" width="14" height="14" rx="3" fill="#128047" />
          <rect x="27" y="13" width="8" height="6" rx="1.5" fill="#BAE6FD" />
          <circle cx="15" cy="35" r="5" fill="#F59E0B" stroke="#78350F" strokeWidth="1.8" />
          <circle cx="31" cy="35" r="5" fill="#F59E0B" stroke="#78350F" strokeWidth="1.8" />
        </svg>
      );
    case 'bear':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="14" cy="14" r="5.5" fill="#B45309" />
          <circle cx="34" cy="14" r="5.5" fill="#B45309" />
          <circle cx="14" cy="14" r="2.8" fill="#FDE68A" />
          <circle cx="34" cy="14" r="2.8" fill="#FDE68A" />
          <circle cx="24" cy="24" r="13" fill="#D97706" stroke="#78350F" strokeWidth="1.5" />
          <ellipse cx="24" cy="28" rx="6.5" ry="5" fill="#FDE68A" />
          <circle cx="19" cy="21" r="1.8" fill="#15294B" />
          <circle cx="29" cy="21" r="1.8" fill="#15294B" />
          <ellipse cx="24" cy="26.5" rx="2.8" ry="2" fill="#451A03" />
          <rect x="16" y="36" width="16" height="4.5" rx="2" fill="#D92B2B" />
        </svg>
      );
    case 'drum':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="24" cy="35" rx="15" ry="5.5" fill="#F59E0B" stroke="#92400E" strokeWidth="1.5" />
          <rect x="9" y="17" width="30" height="18" fill="#D92B2B" />
          <path d="M9 17 L16 35 L24 17 L32 35 L39 17" fill="none" stroke="#FDE047" strokeWidth="2.5" />
          <ellipse cx="24" cy="17" rx="15" ry="5.5" fill="#FEF9C3" stroke="#92400E" strokeWidth="1.8" />
          <line x1="12" y1="7" x2="22" y2="17" stroke="#78350F" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="36" y1="7" x2="26" y2="17" stroke="#78350F" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'rocket':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <polygon points="16,32 9,39 16,38" fill="#D92B2B" />
          <polygon points="32,32 39,39 32,38" fill="#D92B2B" />
          <path d="M24 6 Q34 15 32 34 H16 Q14 15 24 6 Z" fill="#FFFFFF" stroke="#0B7AD1" strokeWidth="2" />
          <path d="M19 13 Q24 6 29 13 Z" fill="#D92B2B" />
          <circle cx="24" cy="22" r="4.5" fill="#38BDF8" stroke="#0B7AD1" strokeWidth="1.8" />
          <polygon points="20,34 24,44 28,34" fill="#F59E0B" />
        </svg>
      );
    case 'guitar':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <line x1="20" y1="28" x2="38" y2="10" stroke="#78350F" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="17" cy="31" r="10.5" fill="#D97706" stroke="#78350F" strokeWidth="1.6" />
          <circle cx="24" cy="24" r="7" fill="#F59E0B" stroke="#78350F" strokeWidth="1.5" />
          <circle cx="18" cy="30" r="3.5" fill="#451A03" />
          <rect x="35" y="6" width="6" height="6" rx="1.5" transform="rotate(45 38 9)" fill="#D92B2B" />
        </svg>
      );
  }
};

export const CoalChunkSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <polygon
      points="7,21 5,12 13,5 25,8 27,20 20,27 9,25"
      fill="#1E293B"
      stroke="#0F172A"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <polygon points="13,7 22,10 18,16 10,14" fill="#475569" opacity="0.65" />
    <path d="M12 19 L17 15 L21 21" fill="none" stroke="#EF4444" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const HollyFlagSvg: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <line x1="9" y1="5" x2="9" y2="27" stroke="#78350F" strokeWidth="2.8" strokeLinecap="round" />
    <path d="M10 6 L26 11 L10 17 Z" fill="#D92B2B" stroke="#991B1B" strokeWidth="1.2" strokeLinejoin="round" />
    <ellipse cx="9" cy="26.5" rx="6" ry="2.2" fill="#15803D" />
  </svg>
);

export const IcePickSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <line x1="7" y1="26" x2="22" y2="11" stroke="#78350F" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M14 5 Q22 7 27 16 L23 14 Q19 9 13 8 Z" fill="#38BDF8" stroke="#0369A1" strokeWidth="1.4" />
  </svg>
);

export const GlowingBulbSvg: React.FC<{ on: boolean; className?: string }> = ({
  on,
  className = 'w-7 h-7',
}) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    {on && <circle cx="16" cy="13" r="12" fill="#FEF08A" opacity="0.38" />}
    <path
      d="M16 4 C10.5 4 7 8.2 7 13 C7 16.5 9.2 18.8 11 21.2 H21 C22.8 18.8 25 16.5 25 13 C25 8.2 21.5 4 16 4 Z"
      fill={on ? '#FDE047' : '#334155'}
      stroke={on ? '#F59E0B' : '#475569'}
      strokeWidth="1.8"
    />
    {on && (
      <>
        <path d="M13 14 L15 11 L17 14 L19 11" fill="none" stroke="#B45309" strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="12" cy="10" rx="1.8" ry="3.2" transform="rotate(-20 12 10)" fill="#FFFFFF" opacity="0.75" />
      </>
    )}
    <rect x="11.5" y="21.5" width="9" height="4.5" rx="1.5" fill={on ? '#D97706' : '#475569'} />
    <rect x="13" y="26" width="6" height="2.2" rx="1" fill="#64748B" />
  </svg>
);

export const OvenBatchSvg: React.FC<{
  state: 'empty' | 'baking' | 'golden' | 'burnt';
  className?: string;
}> = ({ state, className = 'w-9 h-9' }) => {
  if (state === 'empty') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <rect x="5" y="10" width="26" height="16" rx="3" fill="#CBD5E1" stroke="#94A3B8" strokeWidth="1.5" />
        <line x1="9" y1="15" x2="27" y2="15" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="3 3" />
        <line x1="9" y1="21" x2="27" y2="21" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="3 3" />
      </svg>
    );
  }
  if (state === 'burnt') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <circle cx="18" cy="21" r="10" fill="#1E293B" stroke="#0F172A" strokeWidth="1.5" />
        <path d="M14 10 Q16 5 13 3 M22 10 Q24 5 21 3" fill="none" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
        <path d="M14 19 L22 23 M22 19 L14 23" stroke="#EF4444" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  const golden = state === 'golden';
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <circle
        cx="18"
        cy="19"
        r="11.5"
        fill={golden ? '#D97706' : '#F3D5A5'}
        stroke={golden ? '#92400E' : '#D4A373'}
        strokeWidth="1.8"
      />
      <circle cx="14" cy="16" r="1.8" fill={golden ? '#451A03' : '#78350F'} />
      <circle cx="22" cy="15" r="1.6" fill={golden ? '#451A03' : '#78350F'} />
      <circle cx="19" cy="22" r="2" fill={golden ? '#451A03' : '#78350F'} />
      <circle cx="13" cy="23" r="1.5" fill={golden ? '#451A03' : '#78350F'} />
      {golden && (
        <path d="M11 7 L13 4 M18 6 L18 3 M25 7 L23 4" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
};
