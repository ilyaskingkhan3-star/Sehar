import React from 'react';
import { ThemeId } from '../services/theme';

interface LogoProps {
  className?: string;
  size?: number;
  theme?: ThemeId;
}

const Logo: React.FC<LogoProps> = ({ className = '', size = 34 }) => {
  return (
    <div
      className={`relative flex items-center justify-center rounded-xl bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/40 text-[var(--urfi-accent)] ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        className="w-[62%] h-[62%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M16 3.5L26.8 9.75V22.25L16 28.5L5.2 22.25V9.75L16 3.5Z"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="16" r="4.2" fill="currentColor" />
        <path
          d="M16 7.5V11.8M16 20.2V24.5M8.6 11.75L12.35 13.9M19.65 18.1L23.4 20.25M23.4 11.75L19.65 13.9M12.35 18.1L8.6 20.25"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};

export default Logo;
