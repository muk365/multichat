export type Platform = 'twitch' | 'youtube' | 'kick' | 'tiktok';

export type LayoutMode = 'unified' | 'split' | 'grid';
export type ThemeId = 'obsidian' | 'midnight' | 'oled' | 'twitch' | 'cyberpunk' | 'contrast';
export type Density = 'compact' | 'comfortable' | 'spacious';
export type MessageStyle = 'flat' | 'cards' | 'alternating' | 'minimal';

export type EventType =
  | 'chat'
  | 'watch_streak'
  | 'subscription'
  | 'resub'
  | 'gift_sub'
  | 'bits'
  | 'raid'
  | 'announcement'
  | 'superchat'
  | 'supersticker'
  | 'membership'
  | 'gift'
  | 'follow'
  | 'like'
  | 'join'
  | 'system';

export interface MessageSegment {
  type: 'text' | 'emote' | 'mention';
  text?: string;
  name?: string;
  url?: string;
  provider?: string;
}

export interface ChatBadge {
  id: string;
  label: string;
  url?: string;
  color?: string;
}

export interface ChatMessage {
  id: string;
  platform: Platform;
  channel: string;
  timestamp: number;
  author: {
    id: string;
    username: string;
    displayName: string;
    color: string;
    avatar?: string;
    badges: ChatBadge[];
    isBroadcaster?: boolean;
    isMod?: boolean;
    isVip?: boolean;
    isSub?: boolean;
  };
  text: string;
  segments: MessageSegment[];
  eventType: EventType;
  highlights: {
    firstMessage?: boolean;
    returningChatter?: boolean;
    highlighted?: boolean;
    watchStreak?: boolean;
    monetized?: boolean;
    action?: boolean;
  };
  eventData?: {
    streakCount?: number;
    channelPointsReward?: number;
    amountDisplay?: string;
    amountValue?: number;
    currency?: string;
    tier?: string;
    months?: number;
    giftCount?: number;
    giftName?: string;
    giftIcon?: string;
    recipient?: string;
    viewerCount?: number;
    accentColor?: string;
    headerColor?: string;
  };
  replyTo?: {
    id?: string;
    displayName: string;
    text: string;
  };
  deleted?: boolean;
  isSelf?: boolean;
  isSimulated?: boolean;
}

export interface PlatformStatus {
  platform: Platform;
  status: 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error';
  channel: string;
  mode: string;
  canSend: boolean;
  authenticatedAs: string | null;
  viewerCount: number | null;
  error: string | null;
  thirdPartyEmoteCount?: number;
}

export interface AccountSummary {
  id: string;
  username: string;
  displayName: string;
  avatar?: string;
  scopes?: string[];
  connectedAt?: number;
  canSend?: boolean;
  channelId?: string;
}

export interface CredentialsSummary {
  clientId: string;
  clientKey: string;
  hasClientSecret: boolean;
  hasApiKey: boolean;
  hasSignApiKey?: boolean;
  configured: boolean;
}

export interface Preferences {
  theme: ThemeId;
  layout: LayoutMode;
  fontFamily: string;
  fontSize: number;
  density: Density;
  messageStyle: MessageStyle;
  showTimestamps: boolean;
  timeFormat: '12h' | '24h';
  showPlatformIcons: boolean;
  showPlatformAccentBar: boolean;
  showBadges: boolean;
  showAvatars: boolean;
  showEmotes: boolean;
  showThirdPartyEmotes: boolean;
  showJoinsAndLikes: boolean;
  showActivityFeed: boolean;
  useNativeTwitchEmbedInSplit: boolean;
  highlights: {
    firstMessage: boolean;
    watchStreak: boolean;
    highlightedMessage: boolean;
    returningChatter: boolean;
    monetized: boolean;
    mentions: boolean;
  };
  highlightColors: {
    firstMessage: string;
    watchStreak: string;
    highlightedMessage: string;
    monetized: string;
    mentions: string;
  };
  keywords: string[];
  blockedUsers: string[];
  sounds: {
    enabled: boolean;
    volume: number;
    onFirstMessage: boolean;
    onWatchStreak: boolean;
    onMonetized: boolean;
    onMention: boolean;
  };
  visiblePlatforms: Record<Platform, boolean>;
  overlay: {
    transparent: boolean;
    maxMessages: number;
    fadeAfterSeconds: number;
    dropShadow: boolean;
  };
}

export interface AppSnapshot {
  publicMode?: boolean;
  overlayToken?: string;
  platforms: Record<Platform, PlatformStatus>;
  accounts: Record<Platform, AccountSummary | null>;
  credentials: Record<Platform, CredentialsSummary>;
  lastChannels: Record<Platform, string>;
  preferences: Preferences;
  pinnedMessage: ChatMessage | null;
  simulatorRunning: boolean;
  messages: ChatMessage[];
}

export const PLATFORMS: Platform[] = ['twitch', 'youtube', 'kick', 'tiktok'];

export const PLATFORM_META: Record<
  Platform,
  {
    name: string;
    color: string;
    softBg: string;
    border: string;
    placeholder: string;
    devPortalUrl: string;
    devPortalLabel: string;
  }
> = {
  twitch: {
    name: 'Twitch',
    color: '#9146FF',
    softBg: 'rgba(145, 70, 255, 0.14)',
    border: 'rgba(145, 70, 255, 0.45)',
    placeholder: 'Channel name (e.g. shroud)',
    devPortalUrl: 'https://dev.twitch.tv/console/apps',
    devPortalLabel: 'Twitch Developer Console',
  },
  youtube: {
    name: 'YouTube',
    color: '#FF0033',
    softBg: 'rgba(255, 0, 51, 0.13)',
    border: 'rgba(255, 0, 51, 0.42)',
    placeholder: 'Live URL or Video ID (or leave blank if signed in)',
    devPortalUrl: 'https://console.cloud.google.com/apis/credentials',
    devPortalLabel: 'Google Cloud Console',
  },
  kick: {
    name: 'Kick',
    color: '#53FC18',
    softBg: 'rgba(83, 252, 24, 0.12)',
    border: 'rgba(83, 252, 24, 0.4)',
    placeholder: 'Kick username (e.g. xqc)',
    devPortalUrl: 'https://kick.com/settings/developer',
    devPortalLabel: 'Kick Developer Settings',
  },
  tiktok: {
    name: 'TikTok',
    color: '#FE2C55',
    softBg: 'rgba(254, 44, 85, 0.13)',
    border: 'rgba(37, 244, 238, 0.4)',
    placeholder: 'Live @username (works without OAuth!)',
    devPortalUrl: 'https://developers.tiktok.com/apps/',
    devPortalLabel: 'TikTok Developer Portal',
  },
};

export const THEMES: Record<
  ThemeId,
  {
    label: string;
    preview: [string, string, string];
    bg: string;
    surface: string;
    surfaceAlt: string;
    border: string;
    text: string;
    muted: string;
  }
> = {
  obsidian: {
    label: 'Obsidian Pro',
    preview: ['#09090d', '#12121a', '#9146ff'],
    bg: '#09090d',
    surface: '#111119',
    surfaceAlt: '#171723',
    border: '#242434',
    text: '#f4f4f6',
    muted: '#9494a8',
  },
  midnight: {
    label: 'Midnight Slate',
    preview: ['#070d19', '#0f172a', '#38bdf8'],
    bg: '#070d19',
    surface: '#0f172a',
    surfaceAlt: '#16213a',
    border: '#1e2f4f',
    text: '#f1f5f9',
    muted: '#94a3b8',
  },
  oled: {
    label: 'OLED Pitch Black',
    preview: ['#000000', '#0a0a0c', '#53fc18'],
    bg: '#000000',
    surface: '#08080a',
    surfaceAlt: '#111114',
    border: '#1f1f25',
    text: '#ffffff',
    muted: '#8e8e98',
  },
  twitch: {
    label: 'Twitch Studio',
    preview: ['#0e0e10', '#18181b', '#a970ff'],
    bg: '#0e0e10',
    surface: '#18181b',
    surfaceAlt: '#1f1f23',
    border: '#2e2e35',
    text: '#efeff1',
    muted: '#adadb8',
  },
  cyberpunk: {
    label: 'Neon Pulse',
    preview: ['#090414', '#130926', '#ec4899'],
    bg: '#090414',
    surface: '#130926',
    surfaceAlt: '#1c0f38',
    border: '#321b5c',
    text: '#faf5ff',
    muted: '#b79fd6',
  },
  contrast: {
    label: 'High Contrast',
    preview: ['#050505', '#141414', '#facc15'],
    bg: '#050505',
    surface: '#121212',
    surfaceAlt: '#1d1d1d',
    border: '#3f3f46',
    text: '#ffffff',
    muted: '#d4d4d8',
  },
};
