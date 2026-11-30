import type { AppSnapshot, ChatMessage, Platform, Preferences } from '../types';

const PREFS_STORAGE_KEY = 'multichat_static_demo_prefs_v1';

export const DEFAULT_DEMO_PREFERENCES: Preferences = {
  theme: 'obsidian',
  layout: 'unified',
  fontFamily: 'Inter',
  fontSize: 14,
  density: 'comfortable',
  messageStyle: 'cards',
  showTimestamps: true,
  timeFormat: '24h',
  showPlatformIcons: true,
  showPlatformAccentBar: true,
  showBadges: true,
  showAvatars: true,
  showEmotes: true,
  showThirdPartyEmotes: true,
  showJoinsAndLikes: false,
  showActivityFeed: true,
  useNativeTwitchEmbedInSplit: false,
  highlights: {
    firstMessage: true,
    watchStreak: true,
    highlightedMessage: true,
    returningChatter: true,
    monetized: true,
    mentions: true,
  },
  highlightColors: {
    firstMessage: '#06b6d4',
    watchStreak: '#f59e0b',
    highlightedMessage: '#a855f7',
    monetized: '#10b981',
    mentions: '#ec4899',
  },
  keywords: [],
  blockedUsers: [],
  sounds: {
    enabled: true,
    volume: 0.35,
    onFirstMessage: true,
    onWatchStreak: true,
    onMonetized: true,
    onMention: true,
  },
  visiblePlatforms: {
    twitch: true,
    youtube: true,
    kick: true,
    tiktok: true,
  },
  overlay: {
    transparent: true,
    maxMessages: 25,
    fadeAfterSeconds: 0,
    dropShadow: true,
  },
};

export function loadDemoPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_DEMO_PREFERENCES);
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_DEMO_PREFERENCES,
      ...parsed,
      highlights: { ...DEFAULT_DEMO_PREFERENCES.highlights, ...(parsed.highlights || {}) },
      highlightColors: {
        ...DEFAULT_DEMO_PREFERENCES.highlightColors,
        ...(parsed.highlightColors || {}),
      },
      sounds: { ...DEFAULT_DEMO_PREFERENCES.sounds, ...(parsed.sounds || {}) },
      visiblePlatforms: {
        ...DEFAULT_DEMO_PREFERENCES.visiblePlatforms,
        ...(parsed.visiblePlatforms || {}),
      },
      overlay: { ...DEFAULT_DEMO_PREFERENCES.overlay, ...(parsed.overlay || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_DEMO_PREFERENCES);
  }
}

export function saveDemoPreferences(prefs: Preferences) {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {}
}

const SAMPLE_EMOTES: Record<string, string> = {
  PogChamp: 'https://static-cdn.jtvnw.net/emoticons/v2/305954156/default/dark/2.0',
  LUL: 'https://static-cdn.jtvnw.net/emoticons/v2/425618/default/dark/2.0',
  FeelsGoodMan: 'https://cdn.betterttv.net/emote/566c9fde65dbbdab32ec053e/2x',
  catJAM: 'https://cdn.betterttv.net/emote/5f1b0186cf6d2144653d2970/2x',
};

function tokenize(text: string) {
  return text
    .split(/(\s+)/)
    .filter(Boolean)
    .map((tok) => {
      if (SAMPLE_EMOTES[tok]) {
        return { type: 'emote' as const, name: tok, url: SAMPLE_EMOTES[tok], provider: 'twitch' };
      }
      if (tok.startsWith('@') && tok.length > 1) {
        return { type: 'mention' as const, text: tok };
      }
      return { type: 'text' as const, text: tok };
    });
}

let simSeq = 1;

const DEMO_EVENTS: Record<string, () => Omit<ChatMessage, 'id' | 'timestamp'>> = {
  twitch_chat: () => ({
    platform: 'twitch',
    channel: 'muk365_demo',
    author: {
      id: 'tw-101',
      username: 'novapulse',
      displayName: 'NovaPulse',
      color: '#38BDF8',
      badges: [{ id: 'subscriber', label: 'Subscriber' }],
      isSub: true,
    },
    text: 'Yo that clutch play was insane PogChamp PogChamp',
    segments: tokenize('Yo that clutch play was insane PogChamp PogChamp'),
    eventType: 'chat',
    highlights: {},
    isSimulated: true,
  }),
  first_message: () => ({
    platform: 'twitch',
    channel: 'muk365_demo',
    author: {
      id: 'tw-102',
      username: 'freshviewer99',
      displayName: 'FreshViewer99',
      color: '#22D3EE',
      badges: [],
    },
    text: 'Hey everyone! First time catching the stream live, love the setup and vibes!',
    segments: tokenize('Hey everyone! First time catching the stream live, love the setup and vibes!'),
    eventType: 'chat',
    highlights: { firstMessage: true },
    isSimulated: true,
  }),
  watch_streak: () => ({
    platform: 'twitch',
    channel: 'muk365_demo',
    author: {
      id: 'tw-103',
      username: 'loyal_kai',
      displayName: 'Loyal_Kai',
      color: '#F59E0B',
      badges: [
        { id: 'founder', label: 'Founder' },
        { id: 'vip', label: 'VIP' },
      ],
      isVip: true,
      isSub: true,
    },
    text: 'Never miss a single stream! Let’s get this W today catJAM',
    segments: tokenize('Never miss a single stream! Let’s get this W today catJAM'),
    eventType: 'watch_streak',
    highlights: { watchStreak: true },
    eventData: { streakCount: 12, channelPointsReward: 450 },
    isSimulated: true,
  }),
  highlighted: () => ({
    platform: 'twitch',
    channel: 'muk365_demo',
    author: {
      id: 'tw-104',
      username: 'pixelwizard',
      displayName: 'PixelWizard',
      color: '#C084FC',
      badges: [{ id: 'moderator', label: 'Moderator' }],
      isMod: true,
    },
    text: 'Can you show the audio routing settings after this match? @streamer',
    segments: tokenize('Can you show the audio routing settings after this match? @streamer'),
    eventType: 'chat',
    highlights: { highlighted: true },
    isSimulated: true,
  }),
  youtube_chat: () => ({
    platform: 'youtube',
    channel: 'Muk365Live',
    author: {
      id: 'yt-201',
      username: 'alex_builds',
      displayName: 'Alex Builds',
      color: '#F87171',
      avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=AlexBuilds',
      badges: [{ id: 'member', label: 'Member', color: '#22c55e' }],
      isSub: true,
    },
    text: 'Watching in 4K60 on YouTube! Audio sounds super crisp today 🔥',
    segments: [{ type: 'text', text: 'Watching in 4K60 on YouTube! Audio sounds super crisp today 🔥' }],
    eventType: 'chat',
    highlights: {},
    isSimulated: true,
  }),
  superchat: () => ({
    platform: 'youtube',
    channel: 'Muk365Live',
    author: {
      id: 'yt-202',
      username: 'maya_creative',
      displayName: 'Maya Creative',
      color: '#FACC15',
      avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Maya',
      badges: [{ id: 'member', label: 'Member (6 mo)', color: '#22c55e' }],
      isSub: true,
    },
    text: 'Huge congrats on the new studio layout! Keep crushing the multistream!',
    segments: [{ type: 'text', text: 'Huge congrats on the new studio layout! Keep crushing the multistream!' }],
    eventType: 'superchat',
    highlights: { monetized: true },
    eventData: {
      amountDisplay: '$25.00',
      amountValue: 25,
      currency: 'USD',
      tier: 'Tier 5',
      headerColor: '#E65100',
      accentColor: '#F57C00',
    },
    isSimulated: true,
  }),
  kick_chat: () => ({
    platform: 'kick',
    channel: 'muk365_kick',
    author: {
      id: 'kk-301',
      username: 'velox_gg',
      displayName: 'Velox_GG',
      color: '#53FC18',
      badges: [
        { id: 'og', label: 'OG', color: '#38bdf8' },
        { id: 'subscriber', label: 'Subscriber', color: '#53FC18' },
      ],
      isSub: true,
    },
    text: 'Kick chat checking in!! Zero latency over here 💚',
    segments: [{ type: 'text', text: 'Kick chat checking in!! Zero latency over here 💚' }],
    eventType: 'chat',
    highlights: {},
    isSimulated: true,
  }),
  kick_gift: () => ({
    platform: 'kick',
    channel: 'muk365_kick',
    author: {
      id: 'kk-302',
      username: 'neon_drifter',
      displayName: 'NeonDrifter',
      color: '#53FC18',
      badges: [{ id: 'sub-gifter', label: 'Sub Gifter', color: '#ec4899' }],
    },
    text: 'Gifted 5 subscriptions to the Kick community!',
    segments: [{ type: 'text', text: 'Gifted 5 subscriptions to the Kick community!' }],
    eventType: 'gift_sub',
    highlights: { monetized: true },
    eventData: { giftCount: 5 },
    isSimulated: true,
  }),
  tiktok_chat: () => ({
    platform: 'tiktok',
    channel: 'muk365_tt',
    author: {
      id: 'tt-401',
      username: 'luna.vibes',
      displayName: 'Luna ✨',
      color: '#25F4EE',
      avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Luna',
      badges: [{ id: 'subscriber', label: 'Subscriber', color: '#FE2C55' }],
      isSub: true,
    },
    text: 'Found you on the FYP! What game is this??',
    segments: [{ type: 'text', text: 'Found you on the FYP! What game is this??' }],
    eventType: 'chat',
    highlights: {},
    isSimulated: true,
  }),
  tiktok_gift: () => ({
    platform: 'tiktok',
    channel: 'muk365_tt',
    author: {
      id: 'tt-402',
      username: 'zephyr_live',
      displayName: 'Zephyr',
      color: '#FE2C55',
      avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Zephyr',
      badges: [{ id: 'gifter', label: 'Top #1', color: '#f59e0b' }],
    },
    text: 'Sent 5x Galaxy (5,000 diamonds)',
    segments: [{ type: 'text', text: 'Sent 5x Galaxy (5,000 diamonds)' }],
    eventType: 'gift',
    highlights: { monetized: true },
    eventData: {
      giftName: 'Galaxy',
      giftCount: 5,
      amountValue: 5000,
      amountDisplay: '5,000 💎',
    },
    isSimulated: true,
  }),
  bits: () => ({
    platform: 'twitch',
    channel: 'muk365_demo',
    author: {
      id: 'tw-105',
      username: 'synthwave_sam',
      displayName: 'SynthwaveSam',
      color: '#F472B6',
      badges: [{ id: 'bits', label: 'Bits Cheer' }],
    },
    text: 'Cheer500 Here is some fuel for the late night stream! FeelsGoodMan',
    segments: tokenize('Cheer500 Here is some fuel for the late night stream! FeelsGoodMan'),
    eventType: 'bits',
    highlights: { monetized: true },
    eventData: { amountValue: 500, amountDisplay: '500 Bits' },
    isSimulated: true,
  }),
  raid: () => ({
    platform: 'twitch',
    channel: 'muk365_demo',
    author: {
      id: 'tw-106',
      username: 'cobalt_crew',
      displayName: 'CobaltCrew',
      color: '#818CF8',
      badges: [{ id: 'partner', label: 'Verified Partner' }],
    },
    text: 'CobaltCrew is raiding with a party of 142 viewers!',
    segments: [{ type: 'text', text: 'CobaltCrew is raiding with a party of 142 viewers!' }],
    eventType: 'raid',
    highlights: { highlighted: true },
    eventData: { viewerCount: 142 },
    isSimulated: true,
  }),
};

const DEMO_KEYS = Object.keys(DEMO_EVENTS);

export function createDemoMessage(kind?: string): ChatMessage {
  const fn =
    (kind && DEMO_EVENTS[kind]) || DEMO_EVENTS[DEMO_KEYS[simSeq % DEMO_KEYS.length]];
  simSeq++;
  return {
    id: `sim-${Date.now()}-${simSeq}`,
    timestamp: Date.now(),
    ...fn(),
  };
}

export function createSelfDemoMessage(
  platform: Platform,
  text: string,
  replyTo?: ChatMessage | null
): ChatMessage {
  simSeq++;
  const isAnnounce = text.startsWith('/announce ');
  return {
    id: `self-${Date.now()}-${simSeq}`,
    platform,
    channel: 'demo_studio',
    timestamp: Date.now(),
    author: {
      id: 'streamer-self',
      username: 'you',
      displayName: 'You (Streamer)',
      color:
        platform === 'twitch'
          ? '#a855f7'
          : platform === 'youtube'
          ? '#ef4444'
          : platform === 'kick'
          ? '#53FC18'
          : '#25F4EE',
      badges: [{ id: 'broadcaster', label: 'Broadcaster' }],
      isBroadcaster: true,
    },
    text,
    segments: tokenize(text),
    eventType: isAnnounce ? 'announcement' : 'chat',
    highlights: isAnnounce ? { highlighted: true } : {},
    replyTo:
      replyTo && replyTo.platform === platform
        ? { id: replyTo.id, displayName: replyTo.author.displayName, text: replyTo.text }
        : undefined,
    isSelf: true,
    isSimulated: true,
  };
}

export function createInitialStaticSnapshot(startRunning = true): AppSnapshot {
  const makeStatus = (platform: Platform) => ({
    platform,
    status: 'disconnected' as const,
    channel: '',
    mode: 'demo',
    canSend: false,
    authenticatedAs: null,
    viewerCount: null,
    error: null,
  });

  const emptyCred = {
    clientId: '',
    clientKey: '',
    hasClientSecret: false,
    hasApiKey: false,
    configured: false,
  };

  return {
    publicMode: true,
    overlayToken: '',
    platforms: {
      twitch: makeStatus('twitch'),
      youtube: makeStatus('youtube'),
      kick: makeStatus('kick'),
      tiktok: makeStatus('tiktok'),
    },
    accounts: { twitch: null, youtube: null, kick: null, tiktok: null },
    credentials: {
      twitch: { ...emptyCred },
      youtube: { ...emptyCred },
      kick: { ...emptyCred },
      tiktok: { ...emptyCred },
    },
    lastChannels: { twitch: '', youtube: '', kick: '', tiktok: '' },
    preferences: loadDemoPreferences(),
    pinnedMessage: null,
    simulatorRunning: startRunning,
    messages: [
      createDemoMessage('first_message'),
      createDemoMessage('watch_streak'),
      createDemoMessage('superchat'),
      createDemoMessage('kick_chat'),
      createDemoMessage('tiktok_gift'),
    ],
  };
}
