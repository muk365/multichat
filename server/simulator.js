import crypto from 'node:crypto';

const SAMPLE_TWITCH_EMOTES = {
  KEKW: 'https://cdn.7tv.app/emote/01F6N8455G00062626A3918688/2x.webp',
  PogChamp: 'https://static-cdn.jtvnw.net/emoticons/v2/305954156/default/dark/2.0',
  LUL: 'https://static-cdn.jtvnw.net/emoticons/v2/425618/default/dark/2.0',
  Kappa: 'https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/2.0',
  FeelsGoodMan: 'https://cdn.betterttv.net/emote/566c9fde65dbbdab32ec053e/2x',
  catJAM: 'https://cdn.betterttv.net/emote/5f1b0186cf6d2144653d2970/2x',
};

function tokenizeEmotes(text) {
  const parts = text.split(/(\s+)/);
  return parts
    .filter(Boolean)
    .map((tok) => {
      if (SAMPLE_TWITCH_EMOTES[tok]) {
        return { type: 'emote', name: tok, url: SAMPLE_TWITCH_EMOTES[tok], provider: 'twitch' };
      }
      if (tok.startsWith('@') && tok.length > 1) {
        return { type: 'mention', text: tok };
      }
      return { type: 'text', text: tok };
    });
}

const TEMPLATES = [
  () => ({
    platform: 'twitch',
    channel: 'streamer_demo',
    author: {
      id: 'tw-101',
      username: 'novapulse',
      displayName: 'NovaPulse',
      color: '#38BDF8',
      badges: [{ id: 'subscriber', label: 'Subscriber' }],
      isSub: true,
    },
    text: 'Yo that clutch play was insane PogChamp PogChamp',
    segments: tokenizeEmotes('Yo that clutch play was insane PogChamp PogChamp'),
    eventType: 'chat',
    highlights: {},
  }),
  () => ({
    platform: 'twitch',
    channel: 'streamer_demo',
    author: {
      id: 'tw-102',
      username: 'freshviewer99',
      displayName: 'FreshViewer99',
      color: '#22D3EE',
      badges: [],
    },
    text: 'Hey everyone! First time catching the stream live, love the setup and vibes here!',
    segments: tokenizeEmotes('Hey everyone! First time catching the stream live, love the setup and vibes here!'),
    eventType: 'chat',
    highlights: { firstMessage: true },
  }),
  () => ({
    platform: 'twitch',
    channel: 'streamer_demo',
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
    segments: tokenizeEmotes('Never miss a single stream! Let’s get this W today catJAM'),
    eventType: 'watch_streak',
    highlights: { watchStreak: true },
    eventData: {
      streakCount: 12,
      channelPointsReward: 450,
    },
  }),
  () => ({
    platform: 'twitch',
    channel: 'streamer_demo',
    author: {
      id: 'tw-104',
      username: 'pixelwizard',
      displayName: 'PixelWizard',
      color: '#C084FC',
      badges: [{ id: 'moderator', label: 'Moderator' }],
      isMod: true,
    },
    text: 'Can you show the audio routing settings after this match? @streamer',
    segments: tokenizeEmotes('Can you show the audio routing settings after this match? @streamer'),
    eventType: 'chat',
    highlights: { highlighted: true },
  }),
  () => ({
    platform: 'youtube',
    channel: 'StreamerLive',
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
  }),
  () => ({
    platform: 'youtube',
    channel: 'StreamerLive',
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
  }),
  () => ({
    platform: 'kick',
    channel: 'streamer_kick',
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
  }),
  () => ({
    platform: 'kick',
    channel: 'streamer_kick',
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
  }),
  () => ({
    platform: 'tiktok',
    channel: 'streamer_tt',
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
  }),
  () => ({
    platform: 'tiktok',
    channel: 'streamer_tt',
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
  }),
  () => ({
    platform: 'twitch',
    channel: 'streamer_demo',
    author: {
      id: 'tw-105',
      username: 'synthwave_sam',
      displayName: 'SynthwaveSam',
      color: '#F472B6',
      badges: [{ id: 'bits', label: 'Bits Cheer' }],
    },
    text: 'Cheer500 Here is some fuel for the late night stream! FeelsGoodMan',
    segments: tokenizeEmotes('Cheer500 Here is some fuel for the late night stream! FeelsGoodMan'),
    eventType: 'bits',
    highlights: { monetized: true },
    eventData: { amountValue: 500, amountDisplay: '500 Bits' },
  }),
  () => ({
    platform: 'twitch',
    channel: 'streamer_demo',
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
  }),
];

export class ChatSimulator {
  constructor({ onMessage, onStatus }) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.running = false;
    this.timer = null;
    this.cursor = 0;
  }

  isRunning() {
    return this.running;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.onStatus?.(true);

    // Emit 4 varied starter messages immediately so the UI looks alive right away
    this.triggerEvent('first_message');
    setTimeout(() => this.running && this.triggerEvent('watch_streak'), 350);
    setTimeout(() => this.running && this.triggerEvent('superchat'), 700);
    setTimeout(() => this.running && this.triggerEvent('kick_chat'), 1050);

    const scheduleNext = () => {
      if (!this.running) return;
      const delay = 1800 + Math.floor(Math.random() * 2400);
      this.timer = setTimeout(() => {
        if (!this.running) return;
        const tpl = TEMPLATES[this.cursor % TEMPLATES.length];
        this.cursor++;
        this.emitTemplate(tpl());
        scheduleNext();
      }, delay);
    };
    scheduleNext();
  }

  stop() {
    this.running = false;
    clearTimeout(this.timer);
    this.timer = null;
    this.onStatus?.(false);
  }

  emitTemplate(raw) {
    this.onMessage({
      id: `sim-${crypto.randomUUID()}`,
      timestamp: Date.now(),
      isSimulated: true,
      ...raw,
    });
  }

  triggerEvent(kind) {
    const map = {
      first_message: TEMPLATES[1],
      watch_streak: TEMPLATES[2],
      highlighted: TEMPLATES[3],
      superchat: TEMPLATES[5],
      kick_chat: TEMPLATES[6],
      kick_gift: TEMPLATES[7],
      tiktok_gift: TEMPLATES[9],
      bits: TEMPLATES[10],
      raid: TEMPLATES[11],
    };
    const fn = map[kind] || TEMPLATES[Math.floor(Math.random() * TEMPLATES.length)];
    this.emitTemplate(fn());
  }
}
