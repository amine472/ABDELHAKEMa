import React from 'react';

interface VaultLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Emblème vectoriel officiel : bouclier de sécurité intégrant un cadenas.
 */
export const VaultLogo: React.FC<VaultLogoProps> = ({ size = 'md', className = '' }) => {
  const dimensions =
    size === 'lg' ? 'w-20 h-20' : size === 'md' ? 'w-10 h-10' : 'w-8 h-8';

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 select-none ${dimensions} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-sm"
      >
        <defs>
          <linearGradient id="svpShieldGrad" x1="12" y1="6" x2="68" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="55%" stopColor="#1E3A8A" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="svpBorderGrad" x1="40" y1="4" x2="40" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
        </defs>

        {/* Bouclier extérieur */}
        <path
          d="M40 5L12 16.5V37.5C12 56.2 24.1 70.9 40 76C55.9 70.9 68 56.2 68 37.5V16.5L40 5Z"
          fill="url(#svpShieldGrad)"
          stroke="url(#svpBorderGrad)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Liseré intérieur */}
        <path
          d="M40 11L18 20V37.5C18 52.8 27.6 64.9 40 69.5C52.4 64.9 62 52.8 62 37.5V20L40 11Z"
          stroke="#93C5FD"
          strokeOpacity="0.28"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Anse du cadenas */}
        <path
          d="M31.5 36.5V30.5C31.5 25.8 35.3 22 40 22C44.7 22 48.5 25.8 48.5 30.5V36.5"
          stroke="#EFF6FF"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Corps du cadenas */}
        <rect
          x="26.5"
          y="36"
          width="27"
          height="20"
          rx="4"
          fill="#FFFFFF"
        />

        {/* Serrure centrale */}
        <circle cx="40" cy="44.5" r="2.6" fill="#1E3A8A" />
        <path
          d="M40 46.5V51"
          stroke="#1E3A8A"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
