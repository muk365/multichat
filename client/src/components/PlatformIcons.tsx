import React from 'react';
import {
  Crown,
  Shield,
  Gem,
  Star,
  Sparkles,
  CheckCircle2,
  Gift,
  Video,
  Award,
} from 'lucide-react';
import type { ChatBadge, Platform } from '../types';

export function PlatformIcon({
  platform,
  size = 16,
  className = '',
}: {
  platform: Platform;
  size?: number;
  className?: string;
}) {
  if (platform === 'twitch') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-label="Twitch"
      >
        <path
          d="M4.3 2L2 5.9V20h5.4v2.6l3.2-2.6h3.8L22 12.6V2H4.3zm15.5 9.8l-3.4 3.4h-4.1l-2.9 2.4v-2.4H5.7V4.1h14.1v7.7z"
          fill="#9146FF"
        />
        <path d="M16.4 7h-1.9v5.4h1.9V7zm-5.1 0H9.4v5.4h1.9V7z" fill="#9146FF" />
      </svg>
    );
  }

  if (platform === 'youtube') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-label="YouTube"
      >
        <path
          d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8z"
          fill="#FF0033"
        />
        <path d="M9.6 15.6V8.4L15.9 12l-6.3 3.6z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (platform === 'kick') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-label="Kick"
      >
        <path
          d="M3 2h6.2v6.1h2.4V5.8h2.6V3.5H21v5.9h-2.5v2.3h-2.3v1.6h2.3v2.3H21V22h-6.8v-2.3h-2.6v-2.3H9.2V22H3V2z"
          fill="#53FC18"
        />
      </svg>
    );
  }

  // TikTok
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-label="TikTok"
    >
      <path
        d="M16.6 5.8c-1.1-.8-1.9-2-2.1-3.4h-3.1v13.2c0 1.4-1.1 2.6-2.6 2.6a2.6 2.6 0 0 1-2.6-2.6 2.6 2.6 0 0 1 3.3-2.5V9.9a5.8 5.8 0 0 0-.7-.1 5.8 5.8 0 0 0-5.8 5.8 5.8 5.8 0 0 0 5.8 5.8 5.8 5.8 0 0 0 5.8-5.8V9.2c1.2.9 2.7 1.4 4.3 1.4V7.5c-.9 0-1.7-.3-2.3-.8v-.9z"
        fill="#25F4EE"
        transform="translate(-0.7 -0.6)"
      />
      <path
        d="M16.6 5.8c-1.1-.8-1.9-2-2.1-3.4h-3.1v13.2c0 1.4-1.1 2.6-2.6 2.6a2.6 2.6 0 0 1-2.6-2.6 2.6 2.6 0 0 1 3.3-2.5V9.9a5.8 5.8 0 0 0-.7-.1 5.8 5.8 0 0 0-5.8 5.8 5.8 5.8 0 0 0 5.8 5.8 5.8 5.8 0 0 0 5.8-5.8V9.2c1.2.9 2.7 1.4 4.3 1.4V7.5c-.9 0-1.7-.3-2.3-.8v-.9z"
        fill="#FE2C55"
        transform="translate(0.7 0.6)"
      />
      <path
        d="M16.6 5.8c-1.1-.8-1.9-2-2.1-3.4h-3.1v13.2c0 1.4-1.1 2.6-2.6 2.6a2.6 2.6 0 0 1-2.6-2.6 2.6 2.6 0 0 1 3.3-2.5V9.9a5.8 5.8 0 0 0-.7-.1 5.8 5.8 0 0 0-5.8 5.8 5.8 5.8 0 0 0 5.8 5.8 5.8 5.8 0 0 0 5.8-5.8V9.2c1.2.9 2.7 1.4 4.3 1.4V7.5c-.9 0-1.7-.3-2.3-.8v-.9z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function BadgeChip({ badge }: { badge: ChatBadge }) {
  if (badge.url) {
    return (
      <img
        src={badge.url}
        alt={badge.label}
        title={badge.label}
        className="inline-block h-[16px] w-[16px] rounded-[3px] object-contain align-middle shrink-0"
      />
    );
  }

  const iconProps = { size: 11, strokeWidth: 2.4 };
  let bg = badge.color || '#6366f1';
  let icon: React.ReactNode = <Star {...iconProps} />;

  switch (badge.id) {
    case 'broadcaster':
      bg = '#ef4444';
      icon = <Video {...iconProps} />;
      break;
    case 'moderator':
      bg = '#16a34a';
      icon = <Shield {...iconProps} />;
      break;
    case 'vip':
      bg = '#db2777';
      icon = <Gem {...iconProps} />;
      break;
    case 'founder':
      bg = '#9333ea';
      icon = <Crown {...iconProps} />;
      break;
    case 'subscriber':
    case 'member':
      bg = badge.color || '#7c3aed';
      icon = <Star {...iconProps} />;
      break;
    case 'partner':
    case 'verified':
      bg = '#7c3aed';
      icon = <CheckCircle2 {...iconProps} />;
      break;
    case 'sub-gifter':
    case 'gifter':
      bg = '#ec4899';
      icon = <Gift {...iconProps} />;
      break;
    case 'bits':
      bg = '#0ea5e9';
      icon = <Sparkles {...iconProps} />;
      break;
    default:
      icon = <Award {...iconProps} />;
      break;
  }

  return (
    <span
      title={badge.label}
      style={{ backgroundColor: bg }}
      className="inline-flex h-[17px] w-[17px] items-center justify-center rounded-[4px] text-white shadow-sm shrink-0"
    >
      {icon}
    </span>
  );
}
