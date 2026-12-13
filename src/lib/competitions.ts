import type { MatchItem, MatchStatus, SavedBookmarks } from '../types/football';

export interface CompetitionOption {
  code: string;
  name: string;
  shortName: string;
  country: string;
}

export const SUBSCRIBED_COMPETITIONS: CompetitionOption[] = [
  { code: 'PL', name: 'Premier League', shortName: 'Premier League', country: 'England' },
  { code: 'CL', name: 'UEFA Champions League', shortName: 'Champions League', country: 'Europe' },
  { code: 'PD', name: 'Primera Division', shortName: 'La Liga', country: 'Spain' },
  { code: 'BL1', name: 'Bundesliga', shortName: 'Bundesliga', country: 'Germany' },
  { code: 'SA', name: 'Serie A', shortName: 'Serie A', country: 'Italy' },
  { code: 'FL1', name: 'Ligue 1', shortName: 'Ligue 1', country: 'France' },
  { code: 'DED', name: 'Eredivisie', shortName: 'Eredivisie', country: 'Netherlands' },
  { code: 'PPL', name: 'Primeira Liga', shortName: 'Primeira Liga', country: 'Portugal' },
  { code: 'ELC', name: 'Championship', shortName: 'Championship', country: 'England' },
  { code: 'BSA', name: 'Campeonato Brasileiro Série A', shortName: 'Série A', country: 'Brazil' },
  { code: 'WC', name: 'FIFA World Cup', shortName: 'World Cup', country: 'World' },
  { code: 'EC', name: 'European Championship', shortName: 'Euro', country: 'Europe' },
];

export function isLiveStatus(status: MatchStatus | string): boolean {
  return status === 'LIVE' || status === 'IN_PLAY' || status === 'PAUSED';
}

export function getMatchStatusLabel(match: MatchItem): string {
  switch (match.status) {
    case 'IN_PLAY':
      return match.minute ? `${match.minute}'` : 'Live';
    case 'PAUSED':
      return 'HT';
    case 'LIVE':
      return 'Live';
    case 'FINISHED':
      return 'FT';
    case 'SCHEDULED':
    case 'TIMED':
      return formatMatchTime(match.utcDate);
    case 'POSTPONED':
      return 'Postponed';
    case 'SUSPENDED':
      return 'Suspended';
    case 'CANCELLED':
      return 'Cancelled';
    case 'AWARDED':
      return 'Awarded';
    default:
      return match.status;
  }
}

export function formatMatchDate(utcDate: string): string {
  const date = new Date(utcDate);
  if (Number.isNaN(date.getTime())) return utcDate;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatMatchDateKey(utcDate: string): string {
  const date = new Date(utcDate);
  if (Number.isNaN(date.getTime())) return 'Unknown Date';
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function formatMatchDayHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d);
  const today = new Date();
  const todayKey = formatMatchDateKey(today.toISOString());
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowKey = formatMatchDateKey(tomorrow.toISOString());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = formatMatchDateKey(yesterday.toISOString());

  const formatted = new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);

  if (dateKey === todayKey) return `Today · ${formatted}`;
  if (dateKey === tomorrowKey) return `Tomorrow · ${formatted}`;
  if (dateKey === yesterdayKey) return `Yesterday · ${formatted}`;
  return formatted;
}

export function formatMatchTime(utcDate: string): string {
  const date = new Date(utcDate);
  if (Number.isNaN(date.getTime())) return '--:--';
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatStageName(stage?: string | null): string {
  if (!stage) return '';
  return stage
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function sanitizeSafeUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

const BOOKMARKS_KEY = 'pitchline_bookmarks_v1';

export function loadBookmarks(): SavedBookmarks {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return { matches: [], teams: [], players: [] };
    const parsed = JSON.parse(raw) as Partial<SavedBookmarks>;
    return {
      matches: Array.isArray(parsed.matches) ? parsed.matches : [],
      teams: Array.isArray(parsed.teams) ? parsed.teams : [],
      players: Array.isArray(parsed.players) ? parsed.players : [],
    };
  } catch {
    return { matches: [], teams: [], players: [] };
  }
}

export function saveBookmarks(data: SavedBookmarks): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}
