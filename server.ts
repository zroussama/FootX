import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FOOTBALL_API_BASE = 'https://api.football-data.org/v4';
const APISPORTS_API_BASE = 'https://v3.football.api-sports.io';

const ALLOWED_STATUSES = new Set([
  'SCHEDULED',
  'TIMED',
  'LIVE',
  'IN_PLAY',
  'PAUSED',
  'FINISHED',
  'POSTPONED',
  'SUSPENDED',
  'CANCELLED',
  'AWARDED',
]);

const ALLOWED_STAGES = new Set([
  'FINAL',
  'THIRD_PLACE',
  'SEMI_FINALS',
  'QUARTER_FINALS',
  'LAST_16',
  'LAST_32',
  'LAST_64',
  'ROUND_4',
  'ROUND_3',
  'ROUND_2',
  'ROUND_1',
  'GROUP_STAGE',
  'PRELIMINARY_ROUND',
  'QUALIFICATION',
  'QUALIFICATION_ROUND_1',
  'QUALIFICATION_ROUND_2',
  'QUALIFICATION_ROUND_3',
  'PLAYOFF_ROUND_1',
  'PLAYOFF_ROUND_2',
  'PLAYOFFS',
  'REGULAR_SEASON',
  'CLAUSURA',
  'APERTURA',
  'CHAMPIONSHIP',
  'RELEGATION',
  'RELEGATION_ROUND',
]);

const ALLOWED_VENUES = new Set(['HOME', 'AWAY']);

interface CacheEntry {
  data: unknown;
  expiresAt: number;
  fetchedAt: number;
}

interface ApiSportsQuotaState {
  remaining: number | null;
  limit: number | null;
  used: number | null;
  plan?: string | null;
  updatedAt?: number;
}

const responseCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<{ status: number; data: unknown; stale?: boolean }>>();

const apiSportsCache = new Map<string, CacheEntry>();
const apiSportsInFlight = new Map<
  string,
  Promise<{ status: number; data: unknown; stale?: boolean; cachedAt?: number }>
>();
let lastApiSportsQuota: ApiSportsQuotaState = {
  remaining: null,
  limit: 100,
  used: null,
  plan: null,
};

function getApiKey(): string {
  return (process.env.FOOTBALL_DATA_API_KEY || '').trim();
}

function getApiSportsKey(): string {
  return (process.env.APISPORTS_KEY || '').trim();
}

function isValidCompetitionCode(code: string): boolean {
  return /^[A-Z0-9]{2,6}$/.test(code);
}

function isValidNumericId(id: string): boolean {
  return /^\d{1,10}$/.test(id);
}

function isValidDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date);
}

function isValidYear(year: string): boolean {
  return /^\d{4}$/.test(year);
}

function parsePositiveInt(val: unknown, min: number, max: number): number | null {
  if (typeof val !== 'string' || !/^\d+$/.test(val)) return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function buildSearchParams(entries: Array<[string, string | undefined]>): string {
  const params = new URLSearchParams();
  for (const [k, v] of entries) {
    if (v !== undefined && v !== '') {
      params.set(k, v);
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

function extractApiSportsErrorMessage(errors: unknown): string | null {
  if (!errors) return null;
  if (Array.isArray(errors) && errors.length > 0) {
    return errors.map((e) => (typeof e === 'string' ? e : JSON.stringify(e))).join('; ');
  }
  if (typeof errors === 'object' && errors !== null) {
    const entries = Object.values(errors as Record<string, unknown>);
    if (entries.length > 0) {
      return entries.map((e) => String(e)).join('; ');
    }
  }
  return null;
}

const CLUB_STOP_WORDS = new Set([
  'fc',
  'afc',
  'cf',
  'sc',
  'ac',
  'as',
  'ss',
  'ssc',
  'ud',
  'rc',
  'cd',
  'sv',
  'vfl',
  'vfb',
  'tsg',
  'fk',
  'sk',
  'nk',
  'bk',
  'ik',
  'if',
  'ca',
  'ec',
  'se',
  'cr',
  'sd',
  'ad',
  'bv',
  'rb',
  'club',
  'de',
  'la',
  'the',
  'futbol',
  'football',
  'calcio',
  '1909',
  '1907',
  '1899',
  '04',
  '05',
]);

function normalizeClubTokens(name: string): string[] {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\bman\s+utd\b/g, 'manchester united')
    .replace(/\bpsg\b/g, 'paris saint germain')
    .replace(/\bwolves\b/g, 'wolverhampton wanderers')
    .replace(/\binternazionale\b/g, 'inter')
    .replace(/\bmunchen\b/g, 'munich')
    .replace(/\brasenballsport\b/g, 'leipzig');

  return cleaned
    .split(/\s+/)
    .filter((t) => t.length > 0 && !CLUB_STOP_WORDS.has(t));
}

function clubSimilarityScore(a: string, b: string): number {
  const tokensA = normalizeClubTokens(a);
  const tokensB = normalizeClubTokens(b);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const strA = tokensA.join(' ');
  const strB = tokensB.join(' ');
  if (strA === strB) return 1;
  if (strA.includes(strB) || strB.includes(strA)) return 0.9;

  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let overlap = 0;
  for (const token of setA) {
    if (setB.has(token)) overlap += 1;
  }
  if (overlap === 0) return 0;
  return (2 * overlap) / (setA.size + setB.size);
}

async function fetchFootballData(
  upstreamPath: string,
  ttlMs: number,
  forceRefresh = false
): Promise<{ status: number; data: unknown; stale?: boolean; cachedAt?: number }> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      status: 503,
      data: {
        error: 'FOOTBALL_DATA_API_KEY_MISSING',
        message:
          'FOOTBALL_DATA_API_KEY is not configured. Add your football-data.org token in AI Studio Secrets.',
      },
    };
  }

  const now = Date.now();
  const cached = responseCache.get(upstreamPath);
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return { status: 200, data: cached.data, cachedAt: cached.fetchedAt };
  }

  const existingInFlight = inFlightRequests.get(upstreamPath);
  if (existingInFlight) {
    return existingInFlight;
  }

  const requestPromise = (async () => {
    try {
      const targetUrl = `${FOOTBALL_API_BASE}${upstreamPath}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);

      const upstreamRes = await fetch(targetUrl, {
        headers: {
          'X-Auth-Token': apiKey,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      const text = await upstreamRes.text();
      let parsed: unknown = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = { message: text || 'Invalid JSON response from football-data.org' };
      }

      if (upstreamRes.ok) {
        const fetchedAt = Date.now();
        responseCache.set(upstreamPath, {
          data: parsed,
          expiresAt: fetchedAt + ttlMs,
          fetchedAt,
        });
        return { status: 200, data: parsed, cachedAt: fetchedAt };
      }

      if (upstreamRes.status === 429 && cached) {
        return {
          status: 200,
          data: cached.data,
          stale: true,
          cachedAt: cached.fetchedAt,
        };
      }

      const apiMessage =
        typeof parsed === 'object' && parsed !== null && 'message' in parsed
          ? String((parsed as { message: unknown }).message)
          : `Upstream error (${upstreamRes.status})`;

      return {
        status: upstreamRes.status,
        data: {
          error: upstreamRes.status === 429 ? 'RATE_LIMITED' : 'UPSTREAM_ERROR',
          message: apiMessage,
        },
      };
    } catch (err) {
      if (cached) {
        return {
          status: 200,
          data: cached.data,
          stale: true,
          cachedAt: cached.fetchedAt,
        };
      }
      const message = err instanceof Error ? err.message : 'Network error connecting to football-data.org';
      return {
        status: 502,
        data: {
          error: 'NETWORK_ERROR',
          message,
        },
      };
    } finally {
      inFlightRequests.delete(upstreamPath);
    }
  })();

  inFlightRequests.set(upstreamPath, requestPromise);
  return requestPromise;
}

async function fetchApiSports(
  upstreamPath: string,
  ttlMs: number,
  forceRefresh = false
): Promise<{ status: number; data: unknown; stale?: boolean; cachedAt?: number }> {
  const apiKey = getApiSportsKey();
  if (!apiKey) {
    return {
      status: 503,
      data: {
        error: 'APISPORTS_KEY_MISSING',
        message:
          'APISPORTS_KEY is not configured. Add your API-Football key in AI Studio Secrets to unlock detailed match stats, events, lineups, and predictions.',
      },
    };
  }

  const now = Date.now();
  const cached = apiSportsCache.get(upstreamPath);
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return { status: 200, data: cached.data, cachedAt: cached.fetchedAt };
  }

  const existingInFlight = apiSportsInFlight.get(upstreamPath);
  if (existingInFlight) {
    return existingInFlight;
  }

  const requestPromise = (async () => {
    try {
      const targetUrl = `${APISPORTS_API_BASE}${upstreamPath}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);

      // API-Football requires GET with ONLY the x-apisports-key header
      const upstreamRes = await fetch(targetUrl, {
        method: 'GET',
        headers: {
          'x-apisports-key': apiKey,
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      const remainingHeader = upstreamRes.headers.get('x-ratelimit-requests-remaining');
      const limitHeader = upstreamRes.headers.get('x-ratelimit-requests-limit');
      if (remainingHeader !== null || limitHeader !== null) {
        const remainingNum = remainingHeader !== null ? Number(remainingHeader) : lastApiSportsQuota.remaining;
        const limitNum = limitHeader !== null ? Number(limitHeader) : lastApiSportsQuota.limit;
        lastApiSportsQuota = {
          ...lastApiSportsQuota,
          remaining: Number.isFinite(remainingNum) ? remainingNum : lastApiSportsQuota.remaining,
          limit: Number.isFinite(limitNum) ? limitNum : lastApiSportsQuota.limit,
          used:
            typeof remainingNum === 'number' &&
            typeof limitNum === 'number' &&
            Number.isFinite(remainingNum) &&
            Number.isFinite(limitNum)
              ? Math.max(0, limitNum - remainingNum)
              : lastApiSportsQuota.used,
          updatedAt: Date.now(),
        };
      }

      const text = await upstreamRes.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = text ? (JSON.parse(text) as Record<string, unknown>) : null;
      } catch {
        parsed = null;
      }

      const payloadErrorMsg = parsed ? extractApiSportsErrorMessage(parsed.errors) : null;

      if (upstreamRes.ok && parsed && !payloadErrorMsg) {
        // Also update quota if /status endpoint returned requests info
        if (upstreamPath === '/status' && typeof parsed.response === 'object' && parsed.response !== null) {
          const resp = parsed.response as {
            subscription?: { plan?: string };
            requests?: { current?: number; limit_day?: number };
          };
          if (resp.requests) {
            const used = typeof resp.requests.current === 'number' ? resp.requests.current : lastApiSportsQuota.used;
            const limit = typeof resp.requests.limit_day === 'number' ? resp.requests.limit_day : lastApiSportsQuota.limit;
            lastApiSportsQuota = {
              used: used ?? null,
              limit: limit ?? null,
              remaining: used !== null && limit !== null ? Math.max(0, limit - used) : lastApiSportsQuota.remaining,
              plan: resp.subscription?.plan || lastApiSportsQuota.plan,
              updatedAt: Date.now(),
            };
          }
        }

        const fetchedAt = Date.now();
        apiSportsCache.set(upstreamPath, {
          data: parsed,
          expiresAt: fetchedAt + ttlMs,
          fetchedAt,
        });
        return { status: 200, data: parsed, cachedAt: fetchedAt };
      }

      if ((upstreamRes.status === 429 || (payloadErrorMsg && /limit|quota/i.test(payloadErrorMsg))) && cached) {
        return {
          status: 200,
          data: cached.data,
          stale: true,
          cachedAt: cached.fetchedAt,
        };
      }

      const errorMessage =
        payloadErrorMsg ||
        (parsed && typeof parsed.message === 'string' ? parsed.message : `API-Football error (${upstreamRes.status})`);

      const isRateLimited =
        upstreamRes.status === 429 || Boolean(payloadErrorMsg && /limit|quota|requests/i.test(payloadErrorMsg));

      return {
        status: isRateLimited ? 429 : upstreamRes.ok ? 400 : upstreamRes.status,
        data: {
          error: isRateLimited ? 'APISPORTS_RATE_LIMITED' : 'APISPORTS_UPSTREAM_ERROR',
          message: errorMessage,
          quota: lastApiSportsQuota,
        },
      };
    } catch (err) {
      if (cached) {
        return {
          status: 200,
          data: cached.data,
          stale: true,
          cachedAt: cached.fetchedAt,
        };
      }
      const message = err instanceof Error ? err.message : 'Network error connecting to API-Football';
      return {
        status: 502,
        data: {
          error: 'NETWORK_ERROR',
          message,
          quota: lastApiSportsQuota,
        },
      };
    } finally {
      apiSportsInFlight.delete(upstreamPath);
    }
  })();

  apiSportsInFlight.set(upstreamPath, requestPromise);
  return requestPromise;
}

function sendProxyResponse(
  res: Response,
  result: { status: number; data: unknown; stale?: boolean; cachedAt?: number }
) {
  if (result.stale) {
    res.setHeader('X-Cache', 'STALE');
  }
  if (result.cachedAt) {
    res.setHeader('X-Cached-At', String(result.cachedAt));
  }
  res.status(result.status).json(result.data);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  // Health & config status (never exposes key value)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      configured: Boolean(getApiKey()),
      apiSportsConfigured: Boolean(getApiSportsKey()),
      cacheEntries: responseCache.size,
      apiSportsCacheEntries: apiSportsCache.size,
    });
  });

  // API-Football config & quota status (free /status call on API-Football, does not consume daily quota)
  app.get('/api/apisports/health', (_req: Request, res: Response) => {
    res.json({
      configured: Boolean(getApiSportsKey()),
      quota: lastApiSportsQuota,
    });
  });

  app.get('/api/apisports/status', async (req: Request, res: Response) => {
    const force = req.query.refresh === 'true';
    const result = await fetchApiSports('/status', 60 * 1000, force);
    if (result.status !== 200) {
      sendProxyResponse(res, result);
      return;
    }
    res.json({
      configured: true,
      quota: lastApiSportsQuota,
    });
  });

  // API-Football live fixtures across leagues (cached 60s to protect 100 req/day quota)
  app.get('/api/apisports/live', async (req: Request, res: Response) => {
    const force = req.query.refresh === 'true';
    const result = await fetchApiSports('/fixtures?live=all', 60 * 1000, force);
    if (result.status !== 200) {
      sendProxyResponse(res, result);
      return;
    }
    const payload = result.data as { response?: unknown[] };
    res.json({
      fixtures: Array.isArray(payload.response) ? payload.response : [],
      quota: lastApiSportsQuota,
    });
  });

  // Resolve football-data.org fixture (date + home + away) -> API-Football fixtureId
  app.get('/api/apisports/resolve-fixture', async (req: Request, res: Response) => {
    const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const home = typeof req.query.home === 'string' ? req.query.home.trim().slice(0, 120) : '';
    const away = typeof req.query.away === 'string' ? req.query.away.trim().slice(0, 120) : '';

    if (!isValidDate(date) || !home || !away) {
      res.status(400).json({
        error: 'INVALID_PARAMS',
        message: 'Valid date (YYYY-MM-DD), home, and away team names are required.',
      });
      return;
    }

    const resolveKey = `resolve:${date}:${home.toLowerCase()}:${away.toLowerCase()}`;
    const cachedResolve = apiSportsCache.get(resolveKey);
    if (cachedResolve && cachedResolve.expiresAt > Date.now()) {
      res.json(cachedResolve.data);
      return;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const dateTtl = date === todayStr ? 90 * 1000 : 6 * 60 * 60 * 1000;
    const fixturesRes = await fetchApiSports(`/fixtures?date=${date}`, dateTtl);
    if (fixturesRes.status !== 200) {
      sendProxyResponse(res, fixturesRes);
      return;
    }

    const payload = fixturesRes.data as {
      response?: Array<{
        fixture: { id: number; date: string; status?: { short?: string; long?: string; elapsed?: number | null } };
        league: { id: number; name: string; country?: string; logo?: string; round?: string };
        teams: {
          home: { id: number; name: string; logo?: string };
          away: { id: number; name: string; logo?: string };
        };
        goals: { home: number | null; away: number | null };
      }>;
    };

    const candidates = Array.isArray(payload.response) ? payload.response : [];
    let bestMatch: (typeof candidates)[number] | null = null;
    let bestScore = 0;

    for (const item of candidates) {
      const homeScore = clubSimilarityScore(home, item.teams?.home?.name || '');
      const awayScore = clubSimilarityScore(away, item.teams?.away?.name || '');
      const combined = (homeScore + awayScore) / 2;
      if (homeScore >= 0.45 && awayScore >= 0.45 && combined > bestScore) {
        bestScore = combined;
        bestMatch = item;
      }
    }

    const responseBody = {
      fixtureId: bestMatch ? bestMatch.fixture.id : null,
      fixture: bestMatch,
      confidence: Number(bestScore.toFixed(2)),
      quota: lastApiSportsQuota,
    };

    if (bestMatch) {
      apiSportsCache.set(resolveKey, {
        data: responseBody,
        fetchedAt: Date.now(),
        expiresAt: Date.now() + 12 * 60 * 60 * 1000,
      });
    }

    res.json(responseBody);
  });

  // API-Football fixture statistics & events
  app.get('/api/apisports/fixture/:id/stats', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!isValidNumericId(id)) {
      res.status(400).json({ error: 'INVALID_ID', message: 'Invalid API-Football fixture ID.' });
      return;
    }

    const isLive = req.query.live === 'true';
    const force = req.query.refresh === 'true';
    const ttl = isLive ? 90 * 1000 : 6 * 60 * 60 * 1000;

    const [statsRes, eventsRes] = await Promise.all([
      fetchApiSports(`/fixtures/statistics?fixture=${id}`, ttl, force),
      fetchApiSports(`/fixtures/events?fixture=${id}`, ttl, force),
    ]);

    if (statsRes.status !== 200 && eventsRes.status !== 200) {
      sendProxyResponse(res, statsRes);
      return;
    }

    const statsPayload =
      statsRes.status === 200 ? (statsRes.data as { response?: unknown[] }) : { response: [] };
    const eventsPayload =
      eventsRes.status === 200 ? (eventsRes.data as { response?: unknown[] }) : { response: [] };

    res.json({
      fixtureId: Number(id),
      statistics: Array.isArray(statsPayload.response) ? statsPayload.response : [],
      events: Array.isArray(eventsPayload.response) ? eventsPayload.response : [],
      quota: lastApiSportsQuota,
    });
  });

  // API-Football fixture lineups
  app.get('/api/apisports/fixture/:id/lineups', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!isValidNumericId(id)) {
      res.status(400).json({ error: 'INVALID_ID', message: 'Invalid API-Football fixture ID.' });
      return;
    }

    const isLive = req.query.live === 'true';
    const force = req.query.refresh === 'true';
    const ttl = isLive ? 5 * 60 * 1000 : 6 * 60 * 60 * 1000;

    const lineupsRes = await fetchApiSports(`/fixtures/lineups?fixture=${id}`, ttl, force);
    if (lineupsRes.status !== 200) {
      sendProxyResponse(res, lineupsRes);
      return;
    }

    const payload = lineupsRes.data as { response?: unknown[] };
    res.json({
      fixtureId: Number(id),
      lineups: Array.isArray(payload.response) ? payload.response : [],
      quota: lastApiSportsQuota,
    });
  });

  // API-Football fixture predictions
  app.get('/api/apisports/fixture/:id/predictions', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!isValidNumericId(id)) {
      res.status(400).json({ error: 'INVALID_ID', message: 'Invalid API-Football fixture ID.' });
      return;
    }

    const force = req.query.refresh === 'true';
    const predRes = await fetchApiSports(`/predictions?fixture=${id}`, 30 * 60 * 1000, force);
    if (predRes.status !== 200) {
      sendProxyResponse(res, predRes);
      return;
    }

    const payload = predRes.data as { response?: unknown[] };
    const list = Array.isArray(payload.response) ? payload.response : [];
    res.json({
      fixtureId: Number(id),
      prediction: list.length > 0 ? list[0] : null,
      quota: lastApiSportsQuota,
    });
  });

  // List available competitions
  app.get('/api/competitions', async (req: Request, res: Response) => {
    const force = req.query.refresh === 'true';
    const result = await fetchFootballData('/competitions', 15 * 60 * 1000, force);
    sendProxyResponse(res, result);
  });

  // Competition standings
  app.get('/api/competitions/:code/standings', async (req: Request, res: Response) => {
    const code = String(req.params.code || '').toUpperCase();
    if (!isValidCompetitionCode(code)) {
      res.status(400).json({ error: 'INVALID_COMPETITION', message: 'Invalid competition code.' });
      return;
    }

    const season = typeof req.query.season === 'string' && isValidYear(req.query.season) ? req.query.season : undefined;
    const matchdayNum = parsePositiveInt(req.query.matchday, 1, 60);
    const matchday = matchdayNum !== null ? String(matchdayNum) : undefined;
    const date = typeof req.query.date === 'string' && isValidDate(req.query.date) ? req.query.date : undefined;

    const qs = buildSearchParams([
      ['season', season],
      ['matchday', matchday],
      ['date', date],
    ]);

    const force = req.query.refresh === 'true';
    const result = await fetchFootballData(`/competitions/${code}/standings${qs}`, 5 * 60 * 1000, force);
    sendProxyResponse(res, result);
  });

  // Competition matches
  app.get('/api/competitions/:code/matches', async (req: Request, res: Response) => {
    const code = String(req.params.code || '').toUpperCase();
    if (!isValidCompetitionCode(code)) {
      res.status(400).json({ error: 'INVALID_COMPETITION', message: 'Invalid competition code.' });
      return;
    }

    const dateFrom =
      typeof req.query.dateFrom === 'string' && isValidDate(req.query.dateFrom) ? req.query.dateFrom : undefined;
    const dateTo =
      typeof req.query.dateTo === 'string' && isValidDate(req.query.dateTo) ? req.query.dateTo : undefined;
    const status =
      typeof req.query.status === 'string' && ALLOWED_STATUSES.has(req.query.status.toUpperCase())
        ? req.query.status.toUpperCase()
        : undefined;
    const stage =
      typeof req.query.stage === 'string' && ALLOWED_STAGES.has(req.query.stage.toUpperCase())
        ? req.query.stage.toUpperCase()
        : undefined;
    const season = typeof req.query.season === 'string' && isValidYear(req.query.season) ? req.query.season : undefined;
    const matchdayNum = parsePositiveInt(req.query.matchday, 1, 60);
    const matchday = matchdayNum !== null ? String(matchdayNum) : undefined;

    const qs = buildSearchParams([
      ['dateFrom', dateFrom],
      ['dateTo', dateTo],
      ['status', status],
      ['stage', stage],
      ['season', season],
      ['matchday', matchday],
    ]);

    const force = req.query.refresh === 'true';
    const result = await fetchFootballData(`/competitions/${code}/matches${qs}`, 90 * 1000, force);
    sendProxyResponse(res, result);
  });

  // Competition top scorers
  app.get('/api/competitions/:code/scorers', async (req: Request, res: Response) => {
    const code = String(req.params.code || '').toUpperCase();
    if (!isValidCompetitionCode(code)) {
      res.status(400).json({ error: 'INVALID_COMPETITION', message: 'Invalid competition code.' });
      return;
    }

    const limitNum = parsePositiveInt(req.query.limit, 1, 50) ?? 20;
    const season = typeof req.query.season === 'string' && isValidYear(req.query.season) ? req.query.season : undefined;

    const qs = buildSearchParams([
      ['limit', String(limitNum)],
      ['season', season],
    ]);

    const force = req.query.refresh === 'true';
    const result = await fetchFootballData(`/competitions/${code}/scorers${qs}`, 5 * 60 * 1000, force);
    sendProxyResponse(res, result);
  });

  // Competition teams
  app.get('/api/competitions/:code/teams', async (req: Request, res: Response) => {
    const code = String(req.params.code || '').toUpperCase();
    if (!isValidCompetitionCode(code)) {
      res.status(400).json({ error: 'INVALID_COMPETITION', message: 'Invalid competition code.' });
      return;
    }

    const season = typeof req.query.season === 'string' && isValidYear(req.query.season) ? req.query.season : undefined;
    const qs = buildSearchParams([['season', season]]);

    const force = req.query.refresh === 'true';
    const result = await fetchFootballData(`/competitions/${code}/teams${qs}`, 15 * 60 * 1000, force);
    sendProxyResponse(res, result);
  });

  // Cross-competition matches (today / date range / live)
  app.get('/api/matches', async (req: Request, res: Response) => {
    const dateFrom =
      typeof req.query.dateFrom === 'string' && isValidDate(req.query.dateFrom) ? req.query.dateFrom : undefined;
    const dateTo =
      typeof req.query.dateTo === 'string' && isValidDate(req.query.dateTo) ? req.query.dateTo : undefined;
    const status =
      typeof req.query.status === 'string' && ALLOWED_STATUSES.has(req.query.status.toUpperCase())
        ? req.query.status.toUpperCase()
        : undefined;

    let competitions: string | undefined;
    if (typeof req.query.competitions === 'string' && req.query.competitions.trim() !== '') {
      const codes = req.query.competitions
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .filter((c) => isValidCompetitionCode(c));
      if (codes.length > 0) {
        competitions = codes.join(',');
      }
    }

    const qs = buildSearchParams([
      ['competitions', competitions],
      ['dateFrom', dateFrom],
      ['dateTo', dateTo],
      ['status', status],
    ]);

    const force = req.query.refresh === 'true';
    const result = await fetchFootballData(`/matches${qs}`, 60 * 1000, force);
    sendProxyResponse(res, result);
  });

  // Single match detail
  app.get('/api/matches/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!isValidNumericId(id)) {
      res.status(400).json({ error: 'INVALID_ID', message: 'Invalid match ID.' });
      return;
    }
    const force = req.query.refresh === 'true';
    const result = await fetchFootballData(`/matches/${id}`, 60 * 1000, force);
    sendProxyResponse(res, result);
  });

  // Match head-to-head
  app.get('/api/matches/:id/head2head', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!isValidNumericId(id)) {
      res.status(400).json({ error: 'INVALID_ID', message: 'Invalid match ID.' });
      return;
    }
    const limitNum = parsePositiveInt(req.query.limit, 1, 25) ?? 10;
    const qs = buildSearchParams([['limit', String(limitNum)]]);
    const force = req.query.refresh === 'true';
    const result = await fetchFootballData(`/matches/${id}/head2head${qs}`, 10 * 60 * 1000, force);
    sendProxyResponse(res, result);
  });

  // Team details
  app.get('/api/teams/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!isValidNumericId(id)) {
      res.status(400).json({ error: 'INVALID_ID', message: 'Invalid team ID.' });
      return;
    }
    const force = req.query.refresh === 'true';
    const result = await fetchFootballData(`/teams/${id}`, 15 * 60 * 1000, force);
    sendProxyResponse(res, result);
  });

  // Team matches
  app.get('/api/teams/:id/matches', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!isValidNumericId(id)) {
      res.status(400).json({ error: 'INVALID_ID', message: 'Invalid team ID.' });
      return;
    }
    const limitNum = parsePositiveInt(req.query.limit, 1, 50) ?? 20;
    const status =
      typeof req.query.status === 'string' && ALLOWED_STATUSES.has(req.query.status.toUpperCase())
        ? req.query.status.toUpperCase()
        : undefined;
    const venue =
      typeof req.query.venue === 'string' && ALLOWED_VENUES.has(req.query.venue.toUpperCase())
        ? req.query.venue.toUpperCase()
        : undefined;

    const qs = buildSearchParams([
      ['limit', String(limitNum)],
      ['status', status],
      ['venue', venue],
    ]);

    const force = req.query.refresh === 'true';
    const result = await fetchFootballData(`/teams/${id}/matches${qs}`, 3 * 60 * 1000, force);
    sendProxyResponse(res, result);
  });

  // Person details
  app.get('/api/persons/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!isValidNumericId(id)) {
      res.status(400).json({ error: 'INVALID_ID', message: 'Invalid person ID.' });
      return;
    }
    const force = req.query.refresh === 'true';
    const result = await fetchFootballData(`/persons/${id}`, 15 * 60 * 1000, force);
    sendProxyResponse(res, result);
  });

  // Person matches
  app.get('/api/persons/:id/matches', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    if (!isValidNumericId(id)) {
      res.status(400).json({ error: 'INVALID_ID', message: 'Invalid person ID.' });
      return;
    }
    const limitNum = parsePositiveInt(req.query.limit, 1, 50) ?? 15;
    const status =
      typeof req.query.status === 'string' && ALLOWED_STATUSES.has(req.query.status.toUpperCase())
        ? req.query.status.toUpperCase()
        : undefined;

    const qs = buildSearchParams([
      ['limit', String(limitNum)],
      ['status', status],
    ]);

    const force = req.query.refresh === 'true';
    const result = await fetchFootballData(`/persons/${id}/matches${qs}`, 5 * 60 * 1000, force);
    sendProxyResponse(res, result);
  });

  // Serve Vite in dev or built dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pitchline server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
