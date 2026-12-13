import type {
  ApiSportsFixtureSummary,
  ApiSportsLineupsPayload,
  ApiSportsPredictionsPayload,
  ApiSportsQuota,
  ApiSportsStatsEventsPayload,
  Competition,
  Head2HeadResponse,
  MatchItem,
  MatchesResponse,
  PersonDetail,
  PersonMatchesResponse,
  ScorersResponse,
  StandingsResponse,
  TeamDetail,
  TeamsResponse,
} from '../types/football';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text || 'Unexpected server response' };
  }

  if (!res.ok) {
    const obj = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {};
    const code = typeof obj.error === 'string' ? obj.error : 'API_ERROR';
    const message = typeof obj.message === 'string' ? obj.message : `Request failed (${res.status})`;
    throw new ApiError(message, res.status, code);
  }

  return data as T;
}

export async function getHealth(): Promise<{ ok: boolean; configured: boolean; cacheEntries: number }> {
  return fetchJson('/api/health');
}

export async function getCompetitions(refresh = false): Promise<{ count: number; competitions: Competition[] }> {
  const qs = refresh ? '?refresh=true' : '';
  return fetchJson(`/api/competitions${qs}`);
}

export async function getTodayMatches(
  params?: { competitions?: string; dateFrom?: string; dateTo?: string; status?: string; refresh?: boolean },
  signal?: AbortSignal
): Promise<MatchesResponse> {
  const sp = new URLSearchParams();
  if (params?.competitions) sp.set('competitions', params.competitions);
  if (params?.dateFrom) sp.set('dateFrom', params.dateFrom);
  if (params?.dateTo) sp.set('dateTo', params.dateTo);
  if (params?.status) sp.set('status', params.status);
  if (params?.refresh) sp.set('refresh', 'true');
  const qs = sp.toString();
  return fetchJson(`/api/matches${qs ? `?${qs}` : ''}`, signal);
}

export async function getCompetitionMatches(
  code: string,
  params?: {
    dateFrom?: string;
    dateTo?: string;
    status?: string;
    matchday?: number;
    season?: string;
    refresh?: boolean;
  },
  signal?: AbortSignal
): Promise<MatchesResponse> {
  const sp = new URLSearchParams();
  if (params?.dateFrom) sp.set('dateFrom', params.dateFrom);
  if (params?.dateTo) sp.set('dateTo', params.dateTo);
  if (params?.status) sp.set('status', params.status);
  if (params?.matchday) sp.set('matchday', String(params.matchday));
  if (params?.season) sp.set('season', params.season);
  if (params?.refresh) sp.set('refresh', 'true');
  const qs = sp.toString();
  return fetchJson(`/api/competitions/${encodeURIComponent(code)}/matches${qs ? `?${qs}` : ''}`, signal);
}

export async function getCompetitionStandings(
  code: string,
  params?: { season?: string; matchday?: number; refresh?: boolean },
  signal?: AbortSignal
): Promise<StandingsResponse> {
  const sp = new URLSearchParams();
  if (params?.season) sp.set('season', params.season);
  if (params?.matchday) sp.set('matchday', String(params.matchday));
  if (params?.refresh) sp.set('refresh', 'true');
  const qs = sp.toString();
  return fetchJson(`/api/competitions/${encodeURIComponent(code)}/standings${qs ? `?${qs}` : ''}`, signal);
}

export async function getCompetitionScorers(
  code: string,
  params?: { limit?: number; season?: string; refresh?: boolean },
  signal?: AbortSignal
): Promise<ScorersResponse> {
  const sp = new URLSearchParams();
  if (params?.limit) sp.set('limit', String(params.limit));
  if (params?.season) sp.set('season', params.season);
  if (params?.refresh) sp.set('refresh', 'true');
  const qs = sp.toString();
  return fetchJson(`/api/competitions/${encodeURIComponent(code)}/scorers${qs ? `?${qs}` : ''}`, signal);
}

export async function getCompetitionTeams(
  code: string,
  params?: { season?: string; refresh?: boolean },
  signal?: AbortSignal
): Promise<TeamsResponse> {
  const sp = new URLSearchParams();
  if (params?.season) sp.set('season', params.season);
  if (params?.refresh) sp.set('refresh', 'true');
  const qs = sp.toString();
  return fetchJson(`/api/competitions/${encodeURIComponent(code)}/teams${qs ? `?${qs}` : ''}`, signal);
}

export async function getMatchDetail(id: number, signal?: AbortSignal): Promise<MatchItem> {
  return fetchJson(`/api/matches/${id}`, signal);
}

export async function getMatchHead2Head(id: number, limit = 10, signal?: AbortSignal): Promise<Head2HeadResponse> {
  return fetchJson(`/api/matches/${id}/head2head?limit=${limit}`, signal);
}

export async function getTeamDetail(id: number, signal?: AbortSignal): Promise<TeamDetail> {
  return fetchJson(`/api/teams/${id}`, signal);
}

export async function getTeamMatches(
  id: number,
  params?: { status?: string; limit?: number; venue?: 'HOME' | 'AWAY' },
  signal?: AbortSignal
): Promise<MatchesResponse> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set('status', params.status);
  if (params?.limit) sp.set('limit', String(params.limit));
  if (params?.venue) sp.set('venue', params.venue);
  const qs = sp.toString();
  return fetchJson(`/api/teams/${id}/matches${qs ? `?${qs}` : ''}`, signal);
}

export async function getPersonDetail(id: number, signal?: AbortSignal): Promise<PersonDetail> {
  return fetchJson(`/api/persons/${id}`, signal);
}

export async function getPersonMatches(
  id: number,
  params?: { status?: string; limit?: number },
  signal?: AbortSignal
): Promise<PersonMatchesResponse> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set('status', params.status);
  if (params?.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  return fetchJson(`/api/persons/${id}/matches${qs ? `?${qs}` : ''}`, signal);
}

// API-Football client calls (proxied through server with quota caching)
export async function getApiSportsHealth(
  signal?: AbortSignal
): Promise<{ configured: boolean; quota: ApiSportsQuota }> {
  return fetchJson('/api/apisports/health', signal);
}

export async function getApiSportsStatus(
  refresh = false,
  signal?: AbortSignal
): Promise<{ configured: boolean; quota: ApiSportsQuota }> {
  const qs = refresh ? '?refresh=true' : '';
  return fetchJson(`/api/apisports/status${qs}`, signal);
}

export async function getApiSportsLiveFixtures(
  refresh = false,
  signal?: AbortSignal
): Promise<{ fixtures: ApiSportsFixtureSummary[]; quota: ApiSportsQuota }> {
  const qs = refresh ? '?refresh=true' : '';
  return fetchJson(`/api/apisports/live${qs}`, signal);
}

export async function resolveApiSportsFixture(
  params: { date: string; home: string; away: string },
  signal?: AbortSignal
): Promise<{
  fixtureId: number | null;
  fixture: ApiSportsFixtureSummary | null;
  confidence: number;
  quota: ApiSportsQuota;
}> {
  const sp = new URLSearchParams({
    date: params.date,
    home: params.home,
    away: params.away,
  });
  return fetchJson(`/api/apisports/resolve-fixture?${sp.toString()}`, signal);
}

export async function getApiSportsStatsAndEvents(
  fixtureId: number,
  options?: { isLive?: boolean; refresh?: boolean },
  signal?: AbortSignal
): Promise<ApiSportsStatsEventsPayload> {
  const sp = new URLSearchParams();
  if (options?.isLive) sp.set('live', 'true');
  if (options?.refresh) sp.set('refresh', 'true');
  const qs = sp.toString();
  return fetchJson(`/api/apisports/fixture/${fixtureId}/stats${qs ? `?${qs}` : ''}`, signal);
}

export async function getApiSportsLineups(
  fixtureId: number,
  options?: { isLive?: boolean; refresh?: boolean },
  signal?: AbortSignal
): Promise<ApiSportsLineupsPayload> {
  const sp = new URLSearchParams();
  if (options?.isLive) sp.set('live', 'true');
  if (options?.refresh) sp.set('refresh', 'true');
  const qs = sp.toString();
  return fetchJson(`/api/apisports/fixture/${fixtureId}/lineups${qs ? `?${qs}` : ''}`, signal);
}

export async function getApiSportsPredictions(
  fixtureId: number,
  refresh = false,
  signal?: AbortSignal
): Promise<ApiSportsPredictionsPayload> {
  const qs = refresh ? '?refresh=true' : '';
  return fetchJson(`/api/apisports/fixture/${fixtureId}/predictions${qs}`, signal);
}

