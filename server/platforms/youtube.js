import { store } from '../store.js';
import { refreshYouTubeToken } from '../auth.js';

const SUPERCHAT_COLORS = {
  1: { header: '#1565C0', accent: '#1E88E5' },
  2: { header: '#00B8D4', accent: '#00E5FF' },
  3: { header: '#00BFA5', accent: '#1DE9B6' },
  4: { header: '#FFB300', accent: '#FFCA28' },
  5: { header: '#E65100', accent: '#F57C00' },
  6: { header: '#C2185B', accent: '#E91E63' },
  7: { header: '#D00000', accent: '#E62117' },
};

function extractVideoId(input) {
  if (!input) return '';
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1).split('/')[0];
    if (u.searchParams.get('v')) return u.searchParams.get('v');
    const liveMatch = u.pathname.match(/\/live\/([a-zA-Z0-9_-]{11})/);
    if (liveMatch) return liveMatch[1];
  } catch {}
  return '';
}

export class YouTubeConnector {
  constructor({ userId, onMessage, onDelete, onStatus }) {
    this.userId = userId;
    this.onMessage = onMessage;
    this.onDelete = onDelete;
    this.onStatus = onStatus;

    this.status = 'disconnected';
    this.channel = '';
    this.videoId = '';
    this.liveChatId = '';
    this.nextPageToken = '';
    this.pollTimer = null;
    this.pollErrors = 0;
    this.idlePolls = 0;
    this.seenIds = new Set();
    this.viewerCount = null;
    this.error = null;
    this.mode = 'none';
  }

  getStatus() {
    const acc = store.getAccount(this.userId, 'youtube');
    return {
      platform: 'youtube',
      status: this.status,
      channel: this.channel,
      videoId: this.videoId,
      mode: this.mode,
      canSend: Boolean(acc?.accessToken && this.liveChatId),
      authenticatedAs: acc?.displayName || null,
      viewerCount: this.viewerCount,
      error: this.error,
    };
  }

  emitStatus() {
    this.onStatus(this.getStatus());
  }

  async ensureValidToken() {
    let acc = store.getAccount(this.userId, 'youtube');
    if (!acc?.accessToken) return null;
    if (acc.expiresAt && acc.expiresAt < Date.now() + 60_000) {
      acc = (await refreshYouTubeToken(this.userId)) || acc;
    }
    return acc;
  }

  async connect(videoOrUrl) {
    this.disconnect(true);
    const acc = await this.ensureValidToken();
    const creds = store.getCredentials('youtube');

    this.error = null;
    this.status = 'connecting';
    this.emitStatus();

    const parsedVideoId = extractVideoId(videoOrUrl);
    if (videoOrUrl) store.setLastChannel(this.userId, 'youtube', videoOrUrl.trim());

    try {
      // Option A: Resolve active live broadcast automatically from logged-in YouTube account
      // Note: YouTube Data API v3 forbids passing both `broadcastStatus` and `mine` together;
      // `broadcastStatus=active` already scopes strictly to the authenticated user's active broadcasts.
      if (!parsedVideoId && acc?.accessToken) {
        const resp = await fetch(
          'https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet,contentDetails,status&broadcastStatus=active',
          { headers: { Authorization: `Bearer ${acc.accessToken}` } }
        );
        const data = await resp.json();
        if (data.error) {
          throw new Error(data.error.message || 'YouTube API error while checking live broadcasts.');
        }
        const broadcast = data.items?.[0];
        if (!broadcast?.snippet?.liveChatId) {
          throw new Error(
            'Signed in! No active YouTube livestream detected yet — go live or paste any YouTube Live URL / Video ID to connect.'
          );
        }
        this.videoId = broadcast.id;
        this.liveChatId = broadcast.snippet.liveChatId;
        this.channel = broadcast.snippet.title || acc.displayName;
        this.mode = 'oauth';
      } else if (parsedVideoId) {
        // Option B: Resolve liveChatId from a specific YouTube Live Video ID / URL
        const headers = {};
        const url = new URL('https://www.googleapis.com/youtube/v3/videos');
        url.searchParams.set('part', 'liveStreamingDetails,snippet');
        url.searchParams.set('id', parsedVideoId);
        if (acc?.accessToken) {
          headers.Authorization = `Bearer ${acc.accessToken}`;
          this.mode = 'oauth';
        } else if (creds.apiKey) {
          url.searchParams.set('key', creds.apiKey);
          this.mode = 'apikey';
        } else {
          throw new Error(
            'Sign in with YouTube (Google OAuth) or add a YouTube Data API Key in Connections to read a live video chat.'
          );
        }

        const resp = await fetch(url, { headers });
        const data = await resp.json();
        if (data.error) throw new Error(data.error.message || 'YouTube API error');
        const video = data.items?.[0];
        const liveChatId = video?.liveStreamingDetails?.activeLiveChatId;
        if (!liveChatId) {
          throw new Error('This YouTube video does not have an active live chat.');
        }
        this.videoId = parsedVideoId;
        this.liveChatId = liveChatId;
        this.channel = video.snippet?.channelTitle || parsedVideoId;
        this.viewerCount = Number(video.liveStreamingDetails?.concurrentViewers || 0);
      } else {
        throw new Error('Sign in with YouTube or paste a YouTube Live URL / Video ID.');
      }

      this.status = 'connected';
      this.pollErrors = 0;
      this.idlePolls = 0;
      this.seenIds.clear();
      this.nextPageToken = '';
      this.emitStatus();
      this.pollLoop();
    } catch (err) {
      this.status = 'error';
      this.error = err.message;
      this.emitStatus();
    }
  }

  disconnect(silent = false) {
    clearTimeout(this.pollTimer);
    this.pollTimer = null;
    this.liveChatId = '';
    this.videoId = '';
    this.nextPageToken = '';
    this.status = 'disconnected';
    this.mode = 'none';
    this.viewerCount = null;
    if (!silent) this.emitStatus();
  }

  async pollLoop() {
    if (!this.liveChatId || this.status !== 'connected') return;

    try {
      const acc = await this.ensureValidToken();
      const creds = store.getCredentials('youtube');
      const headers = {};
      const url = new URL('https://www.googleapis.com/youtube/v3/liveChat/messages');
      url.searchParams.set('liveChatId', this.liveChatId);
      url.searchParams.set('part', 'id,snippet,authorDetails');
      if (this.nextPageToken) url.searchParams.set('pageToken', this.nextPageToken);

      if (acc?.accessToken) {
        headers.Authorization = `Bearer ${acc.accessToken}`;
      } else if (creds.apiKey) {
        url.searchParams.set('key', creds.apiKey);
      }

      const resp = await fetch(url, { headers });
      const data = await resp.json();
      if (data.error) {
        const code = data.error.code || resp.status;
        const reason = data.error.errors?.[0]?.reason || '';
        const err = new Error(data.error.message || 'YouTube polling error');
        err.fatal = code === 403 || code === 404 || reason === 'liveChatEnded' || reason === 'quotaExceeded';
        throw err;
      }

      this.pollErrors = 0;
      this.nextPageToken = data.nextPageToken || this.nextPageToken;
      const items = data.items || [];
      let newCount = 0;
      for (const item of items) {
        if (this.seenIds.has(item.id)) continue;
        this.seenIds.add(item.id);
        newCount++;
        if (this.seenIds.size > 2000) {
          const first = this.seenIds.values().next().value;
          this.seenIds.delete(first);
        }
        this.emitNormalizedMessage(item);
      }

      // Adaptive polling: respects YouTube's interval and gently stretches quota during quiet periods
      if (newCount === 0) {
        this.idlePolls = Math.min(this.idlePolls + 1, 6);
      } else {
        this.idlePolls = 0;
      }
      const ytSuggested = Number(data.pollingIntervalMillis || 5000);
      const adaptiveFloor = this.idlePolls >= 4 ? 10_000 : this.idlePolls >= 2 ? 7000 : 4500;
      const delay = Math.max(adaptiveFloor, Math.min(ytSuggested, 15_000));
      this.pollTimer = setTimeout(() => this.pollLoop(), delay);
    } catch (err) {
      if (err.fatal || this.pollErrors >= 5) {
        this.error = err.message;
        this.status = 'error';
        this.emitStatus();
        return;
      }
      // Transient network / 5xx glitch: retry with exponential backoff so 12h streams stay resilient
      this.pollErrors++;
      const backoff = Math.min(30_000, 4000 * this.pollErrors);
      this.pollTimer = setTimeout(() => this.pollLoop(), backoff);
    }
  }

  emitNormalizedMessage(item) {
    const s = item.snippet || {};
    const a = item.authorDetails || {};
    const badges = [];
    if (a.isChatOwner) badges.push({ id: 'broadcaster', label: 'Channel Owner', color: '#facc15' });
    if (a.isChatModerator) badges.push({ id: 'moderator', label: 'Moderator', color: '#3b82f6' });
    if (a.isChatSponsor) badges.push({ id: 'member', label: 'Member', color: '#22c55e' });
    if (a.isVerified) badges.push({ id: 'verified', label: 'Verified', color: '#a1a1aa' });

    let eventType = 'chat';
    let text = s.displayMessage || '';
    const highlights = {};
    let eventData;

    if (s.type === 'superChatEvent' && s.superChatDetails) {
      const sc = s.superChatDetails;
      const tierColors = SUPERCHAT_COLORS[sc.tier] || SUPERCHAT_COLORS[4];
      eventType = 'superchat';
      highlights.monetized = true;
      text = sc.userComment || '';
      eventData = {
        amountDisplay: sc.amountDisplayString,
        amountValue: Number(sc.amountMicros || 0) / 1_000_000,
        currency: sc.currency,
        tier: `Tier ${sc.tier || 1}`,
        headerColor: tierColors.header,
        accentColor: tierColors.accent,
      };
    } else if (s.type === 'superStickerEvent' && s.superStickerDetails) {
      const ss = s.superStickerDetails;
      const tierColors = SUPERCHAT_COLORS[ss.tier] || SUPERCHAT_COLORS[3];
      eventType = 'supersticker';
      highlights.monetized = true;
      text = ss.superStickerMetadata?.altText || 'Sent a Super Sticker!';
      eventData = {
        amountDisplay: ss.amountDisplayString,
        headerColor: tierColors.header,
        accentColor: tierColors.accent,
      };
    } else if (s.type === 'newSponsorEvent' || s.type === 'memberMilestoneChatEvent') {
      eventType = 'membership';
      highlights.monetized = true;
      eventData = {
        tier: s.newSponsorDetails?.memberLevelName || s.memberMilestoneChatDetails?.memberLevelName || 'Member',
        months: s.memberMilestoneChatDetails?.memberMonth || 1,
      };
      text = s.memberMilestoneChatDetails?.userComment || s.displayMessage || 'Joined Channel Membership!';
    } else if (s.type === 'membershipGiftingEvent') {
      eventType = 'gift_sub';
      highlights.monetized = true;
      eventData = {
        giftCount: s.membershipGiftingDetails?.giftMembershipsCount || 1,
        tier: s.membershipGiftingDetails?.giftMembershipsLevelName || 'Member',
      };
    }

    this.onMessage({
      id: item.id,
      platform: 'youtube',
      channel: this.channel,
      timestamp: s.publishedAt ? new Date(s.publishedAt).getTime() : Date.now(),
      author: {
        id: a.channelId || a.displayName,
        username: a.displayName || 'YouTubeUser',
        displayName: a.displayName || 'YouTube User',
        color: a.isChatOwner ? '#facc15' : a.isChatModerator ? '#60a5fa' : a.isChatSponsor ? '#4ade80' : '#f87171',
        avatar: a.profileImageUrl,
        badges,
        isBroadcaster: Boolean(a.isChatOwner),
        isMod: Boolean(a.isChatModerator),
        isSub: Boolean(a.isChatSponsor),
      },
      text,
      segments: [{ type: 'text', text }],
      eventType,
      highlights,
      eventData,
    });
  }

  async sendMessage(text) {
    const acc = await this.ensureValidToken();
    if (!acc?.accessToken) {
      throw new Error('Sign in with YouTube (Google OAuth) to send messages.');
    }
    if (!this.liveChatId) {
      throw new Error('Connect to an active YouTube Live stream first.');
    }

    const resp = await fetch(
      'https://www.googleapis.com/youtube/v3/liveChat/messages?part=snippet',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${acc.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          snippet: {
            liveChatId: this.liveChatId,
            type: 'textMessageEvent',
            textMessageDetails: { messageText: text },
          },
        }),
      }
    );
    const data = await resp.json();
    if (!resp.ok) {
      const msg = data.error?.message || 'Failed to send YouTube chat message.';
      if (/insufficient/i.test(msg) || resp.status === 403) {
        throw new Error(
          `${msg} (Note: YouTube API only allows posting on your own live broadcast, channels you moderate, or chats where you meet subscriber/member rules.)`
        );
      }
      throw new Error(msg);
    }
    // Prevent duplicate display on the next poll
    if (data.id) this.seenIds.add(data.id);
    return { ok: true, id: data.id };
  }

  async moderate({ action, messageId, userId, duration = 300 }) {
    const acc = await this.ensureValidToken();
    if (!acc?.accessToken || !this.liveChatId) {
      throw new Error('YouTube OAuth login and active live chat are required for moderation.');
    }

    if (action === 'delete' && messageId) {
      const resp = await fetch(
        `https://www.googleapis.com/youtube/v3/liveChat/messages?id=${encodeURIComponent(messageId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${acc.accessToken}` },
        }
      );
      if (!resp.ok) throw new Error('Failed to delete YouTube message.');
      this.onDelete?.('youtube', { messageId });
      return { ok: true };
    }

    if ((action === 'timeout' || action === 'ban') && userId) {
      const resp = await fetch(
        'https://www.googleapis.com/youtube/v3/liveChat/bans?part=snippet',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${acc.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            snippet: {
              liveChatId: this.liveChatId,
              type: action === 'timeout' ? 'temporary' : 'permanent',
              banDurationSeconds: action === 'timeout' ? duration : undefined,
              bannedUserDetails: { channelId: userId },
            },
          }),
        }
      );
      if (!resp.ok) throw new Error(`Failed to ${action} YouTube user.`);
      return { ok: true };
    }
    throw new Error('Invalid moderation request.');
  }
}
