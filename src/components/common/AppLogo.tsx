import React from 'react';

interface AppLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const AppLogo: React.FC<AppLogoProps> = ({ className = '', size = 'md' }) => {
  const sizeClasses = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9 sm:w-10 sm:h-10',
    lg: 'w-12 h-12',
  }[size];

  return (
    <div
      className={`relative ${sizeClasses} rounded-xl overflow-hidden flex items-center justify-center shrink-0 border border-[#E4E4E7] dark:border-zinc-700 ${className}`}
    >
      <svg
        viewBox="0 0 120 120"
        className="w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="logoBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#18181B" />
            <stop offset="100%" stopColor="#27272A" />
          </linearGradient>

          <linearGradient id="logoAccentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A3E635" />
            <stop offset="50%" stopColor="#84CC16" />
            <stop offset="100%" stopColor="#65A30D" />
          </linearGradient>

          <linearGradient id="logoWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A3E635" />
            <stop offset="50%" stopColor="#84CC16" />
            <stop offset="100%" stopColor="#A3E635" />
          </linearGradient>

          <linearGradient id="logoCoreGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#27272A" />
            <stop offset="100%" stopColor="#18181B" />
          </linearGradient>
        </defs>

        {/* Squircle Card Background */}
        <rect
          x="3"
          y="3"
          width="114"
          height="114"
          rx="24"
          fill="url(#logoBgGrad)"
          stroke="url(#logoAccentGrad)"
          strokeWidth="2.5"
        />

        {/* Ambient Glow */}
        <circle cx="60" cy="50" r="32" fill="#84CC16" fillOpacity="0.12" />

        {/* Wi-Fi Radio Frequency Arcs (Modern, Clean, High-Precision) */}
        {/* Outer Wave */}
        <path
          d="M 32 38 C 41 27, 79 27, 88 38"
          stroke="url(#logoWaveGrad)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Middle Wave */}
        <path
          d="M 41 47 C 47 39, 73 39, 79 47"
          stroke="#84CC16"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Inner Wave */}
        <path
          d="M 50 56 C 54 51, 66 51, 70 56"
          stroke="#BEF264"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Central AP Beacon Transmitter Node */}
        <circle cx="60" cy="62" r="3.5" fill="#A3E635" />

        {/* Enterprise Switch / Core Network Device Chassis */}
        <rect
          x="25"
          y="70"
          width="70"
          height="21"
          rx="4.5"
          fill="url(#logoCoreGrad)"
          stroke="#84CC16"
          strokeWidth="1.8"
        />

        {/* Top Metallic Bezel Trim */}
        <line x1="28" y1="73.5" x2="92" y2="73.5" stroke="#3F3F46" strokeWidth="1" strokeLinecap="round" />

        {/* Precision Port Status Array */}
        <circle cx="34" cy="80.5" r="2.2" fill="#10B981" />
        <circle cx="43" cy="80.5" r="2.2" fill="#10B981" />
        <circle cx="52" cy="80.5" r="2.2" fill="#84CC16" />
        <circle cx="61" cy="80.5" r="2.2" fill="#A3E635" />
        <circle cx="70" cy="80.5" r="2.2" fill="#84CC16" />
        <circle cx="79" cy="80.5" r="2.2" fill="#F59E0B" />
        <circle cx="86" cy="80.5" r="2.2" fill="#10B981" />

        {/* Network Infrastructure Uplink & Downlink Lines */}
        <line x1="40" y1="91" x2="40" y2="102" stroke="#52525B" strokeWidth="2" strokeLinecap="round" />
        <circle cx="40" cy="102" r="3.2" fill="#A3E635" />

        <line x1="60" y1="91" x2="60" y2="106" stroke="#84CC16" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="60" cy="106" r="3.8" fill="#84CC16" />
        <circle cx="60" cy="106" r="1.8" fill="#ECFCCB" />

        <line x1="80" y1="91" x2="80" y2="102" stroke="#52525B" strokeWidth="2" strokeLinecap="round" />
        <circle cx="80" cy="102" r="3.2" fill="#10B981" />

        {/* Mesh Interconnect Dash */}
        <line x1="40" y1="102" x2="80" y2="102" stroke="#3F3F46" strokeWidth="1.2" strokeDasharray="3 2" />
      </svg>
    </div>
  );
};
