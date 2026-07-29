import React, { useState, useEffect } from 'react';

interface CompanyLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export default function CompanyLogo({ className = '', size = 'md' }: CompanyLogoProps) {
  const [customLogo, setCustomLogo] = useState<string | null>(() => localStorage.getItem('company_logo'));

  useEffect(() => {
    const handleLogoUpdate = () => {
      setCustomLogo(localStorage.getItem('company_logo'));
    };
    window.addEventListener('storage', handleLogoUpdate);
    window.addEventListener('company_logo_updated', handleLogoUpdate);
    return () => {
      window.removeEventListener('storage', handleLogoUpdate);
      window.removeEventListener('company_logo_updated', handleLogoUpdate);
    };
  }, []);

  const containerHeight = {
    sm: 'h-8 md:h-10',
    md: 'h-10 md:h-14',
    lg: 'h-16 md:h-20',
    xl: 'h-24 md:h-32',
  };

  if (customLogo) {
    return (
      <div className={`flex items-center justify-center select-none ${className}`}>
        <img
          src={customLogo}
          alt="Company Logo"
          className={`${containerHeight[size]} w-auto object-contain mix-blend-multiply`}
        />
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-3 select-none ${className}`} dir="ltr">
      {/* Dynamic, modern 3D-like isometric cargo/transport SVG Icon */}
      <svg
        className={`w-auto ${containerHeight[size]} aspect-square text-blue-600 animate-in fade-in duration-300`}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Background ambient glow/shadow ring */}
        <circle cx="60" cy="60" r="54" fill="url(#bgGrad)" />
        
        {/* Abstract 3D Shipping Box / Isometric Container */}
        {/* Left Side of Box */}
        <path
          d="M60 25 L25 43 L25 78 L60 96 Z"
          fill="url(#leftSideGrad)"
          stroke="#1E40AF"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Right Side of Box */}
        <path
          d="M60 25 L95 43 L95 78 L60 96 Z"
          fill="url(#rightSideGrad)"
          stroke="#1D4ED8"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Top of Box */}
        <path
          d="M60 25 L95 43 L60 61 L25 43 Z"
          fill="url(#topSideGrad)"
          stroke="#3B82F6"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Dynamic Logistics Arrows around the Box */}
        {/* Curved arrow from Turkey (Top Right) to Algeria (Bottom Left) */}
        <path
          d="M90 35 C108 50 108 75 90 90 C85 94 78 97 70 98"
          stroke="url(#arrowGradTurkey)"
          strokeWidth="4"
          strokeLinecap="round"
        />
        
        {/* Curved arrow from Algeria (Bottom Left) to Turkey (Top Right) */}
        <path
          d="M30 85 C12 70 12 45 30 30 C35 26 42 23 50 22"
          stroke="url(#arrowGradAlgeria)"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* Arrowheads */}
        <path d="M72 94 L64 99 L69 104 Z" fill="#FF8A00" />
        <path d="M48 26 L56 21 L51 16 Z" fill="#3B82F6" />

        {/* Inner details to represent cargo lanes / secure shipments */}
        <line x1="60" y1="61" x2="60" y2="96" stroke="#2563EB" strokeWidth="2" strokeDasharray="3 3" />
        <line x1="25" y1="43" x2="60" y2="61" stroke="#3B82F6" strokeWidth="1.5" />
        <line x1="95" y1="43" x2="60" y2="61" stroke="#2563EB" strokeWidth="1.5" />

        {/* Dynamic core circle */}
        <circle cx="60" cy="61" r="5" fill="#FF8A00" className="animate-pulse" />

        {/* Gradients declarations */}
        <defs>
          <radialGradient id="bgGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#EFF6FF" />
            <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.2" />
          </radialGradient>
          <linearGradient id="leftSideGrad" x1="25" y1="60" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E3A8A" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient id="rightSideGrad" x1="60" y1="60" x2="95" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
          <linearGradient id="topSideGrad" x1="60" y1="25" x2="60" y2="61" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient id="arrowGradTurkey" x1="70" y1="35" x2="70" y2="98" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#FF8A00" />
          </linearGradient>
          <linearGradient id="arrowGradAlgeria" x1="50" y1="85" x2="50" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF8A00" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
      </svg>

      {/* Typography with brand style */}
      <div className="flex flex-col leading-none">
        <span
          className="font-black text-[#FF8A00] tracking-tighter"
          style={{
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: size === 'sm' ? '1.5rem' : size === 'md' ? '2rem' : size === 'lg' ? '2.75rem' : '4.25rem',
            textShadow: '0 2px 4px rgba(0,0,0,0.05)',
          }}
        >
          DNL
        </span>
        <span
          className="text-neutral-800 font-black tracking-[0.4em] mt-1 pl-0.5"
          style={{
            fontSize: size === 'sm' ? '0.45rem' : size === 'md' ? '0.6rem' : size === 'lg' ? '0.8rem' : '1.25rem',
          }}
        >
          GROUP
        </span>
      </div>
    </div>
  );
}
