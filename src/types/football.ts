export interface Area {
  id: number;
  name: string;
  code: string;
  flag?: string | null;
}

export interface CompetitionSeason {
  id: number;
  startDate: string;
  endDate: string;
  currentMatchday?: number | null;
  winner?: TeamSummary | null;
}

export interface Competition {
  id: number;
  area?: Area;
  name: string;
  code: string;
  type?: string;
  emblem?: string | null;
  plan?: string;
  currentSeason?: CompetitionSeason | null;
}

export interface TeamSummary {
  id: number;
  name: string;
  shortName?: string;
  tla?: string;
  crest?: string | null;
}

export interface MatchScoreDetail {
  home: number | null;
  away: number | null;
}

export interface MatchScore {
  winner?: 'HOME_TEAM' | 'AWAY_TEAM' | 'DRAW' | null;
  duration?: string;
  fullTime?: MatchScoreDetail;
  halfTime?: MatchScoreDetail;
}

export interface MatchGoalEvent {
  minute?: number | null;
  injuryTime?: number | null;
  type?: string;
  team?: { id: number; name: string };
  scorer?: { id: number; name: string };
  assist?: { id: number; name: string } | null;
  score?: { home: number; away: number };
}

export interface Referee {
  id: number;
  name: string;
  type?: string;
  nationality?: string;
}

export type MatchStatus =
  | 'SCHEDULED'
  | 'TIMED'
  | 'LIVE'
  | 'IN_PLAY'
  | 'PAUSED'
  | 'FINISHED'
  | 'POSTPONED'
  | 'SUSPENDED'
  | 'CANCELLED'
  | 'AWARDED';

export interface MatchItem {
  id: number;
  area?: Area;
  competition?: Competition;
  season?: CompetitionSeason;
  utcDate: string;
  status: MatchStatus;
  minute?: number | null;
  matchday?: number | null;
  stage?: string | null;
  group?: string | null;
  venue?: string | null;
  lastUpdated?: string;
  homeTeam: TeamSummary;
  awayTeam: TeamSummary;
  score: MatchScore;
  goals?: MatchGoalEvent[];
  referees?: Referee[];
}

export interface StandingRow {
  position: number;
  team: TeamSummary;
  playedGames: number;
  form?: string | null;
  won: number;
  draw: number;
  lost: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
}

export interface StandingGroup {
  stage: string;
  type: 'TOTAL' | 'HOME' | 'AWAY' | string;
  group?: string | null;
  table: StandingRow[];
}

export interface StandingsResponse {
  filters?: Record<string, unknown>;
  area?: Area;
  competition: Competition;
  season: CompetitionSeason;
  standings: StandingGroup[];
}

export interface MatchesResponse {
  filters?: Record<string, unknown>;
  resultSet?: {
    count: number;
    competitions?: string;
    first?: string;
    last?: string;
    played?: number;
  };
  competition?: Competition;
  matches: MatchItem[];
}

export interface Head2HeadResponse {
  filters?: Record<string, unknown>;
  resultSet?: {
    count: number;
    competitions?: string;
    first?: string;
    last?: string;
  };
  aggregates?: {
    numberOfMatches: number;
    totalGoals: number;
    homeTeam: {
      id: number;
      name: string;
      wins: number;
      draws: number;
      losses: number;
    };
    awayTeam: {
      id: number;
      name: string;
      wins: number;
      draws: number;
      losses: number;
    };
  };
  matches: MatchItem[];
}

export interface PlayerSummary {
  id: number;
  name: string;
  firstName?: string | null;
  lastName?: string | null;
  dateOfBirth?: string | null;
  nationality?: string | null;
  section?: string | null;
  position?: string | null;
  shirtNumber?: number | null;
}

export interface ScorerEntry {
  player: PlayerSummary;
  team: TeamSummary;
  playedMatches?: number | null;
  goals: number;
  assists?: number | null;
  penalties?: number | null;
}

export interface ScorersResponse {
  count: number;
  competition: Competition;
  season: CompetitionSeason;
  scorers: ScorerEntry[];
}

export interface CoachInfo {
  id?: number;
  firstName?: string | null;
  lastName?: string | null;
  name?: string | null;
  dateOfBirth?: string | null;
  nationality?: string | null;
  contract?: {
    start?: string | null;
    until?: string | null;
  };
}

export interface TeamDetail extends TeamSummary {
  area?: Area;
  address?: string | null;
  website?: string | null;
  founded?: number | null;
  clubColors?: string | null;
  venue?: string | null;
  runningCompetitions?: Competition[];
  coach?: CoachInfo | null;
  squad?: PlayerSummary[];
}

export interface TeamsResponse {
  count: number;
  competition: Competition;
  season: CompetitionSeason;
  teams: TeamDetail[];
}

export interface PersonDetail extends PlayerSummary {
  currentTeam?: TeamDetail | null;
}

export interface PersonMatchesResponse {
  filters?: Record<string, unknown>;
  resultSet?: {
    count: number;
    competitions?: string;
    first?: string;
    last?: string;
  };
  aggregations?: {
    matchesOnPitch?: number;
    startingXI?: number;
    minutesPlayed?: number;
    goals?: number;
    ownGoals?: number;
    assists?: number;
    penalties?: number;
    subbedOut?: number;
    subbedIn?: number;
    yellowCards?: number;
    yellowRedCards?: number;
    redCards?: number;
  };
  person: PersonDetail;
  matches: MatchItem[];
}

export interface SavedBookmarks {
  matches: MatchItem[];
  teams: TeamSummary[];
  players: Array<{ id: number; name: string; position?: string | null; teamName?: string; teamCrest?: string | null }>;
}

// API-Football (v3.football.api-sports.io) Types
export interface ApiSportsQuota {
  remaining: number | null;
  limit: number | null;
  used: number | null;
  plan?: string | null;
  updatedAt?: number;
}

export interface ApiSportsFixtureSummary {
  fixture: {
    id: number;
    referee?: string | null;
    timezone?: string;
    date: string;
    venue?: { id?: number | null; name?: string | null; city?: string | null };
    status?: { long?: string; short?: string; elapsed?: number | null };
  };
  league: {
    id: number;
    name: string;
    country?: string;
    logo?: string;
    round?: string;
  };
  teams: {
    home: { id: number; name: string; logo?: string; winner?: boolean | null };
    away: { id: number; name: string; logo?: string; winner?: boolean | null };
  };
  goals: { home: number | null; away: number | null };
}

export interface ApiSportsStatisticItem {
  type: string;
  value: string | number | null;
}

export interface ApiSportsTeamStatistics {
  team: { id: number; name: string; logo?: string };
  statistics: ApiSportsStatisticItem[];
}

export interface ApiSportsEvent {
  time: { elapsed: number | null; extra?: number | null };
  team: { id: number; name: string; logo?: string };
  player: { id?: number | null; name?: string | null };
  assist?: { id?: number | null; name?: string | null };
  type: string;
  detail: string;
  comments?: string | null;
}

export interface ApiSportsLineupPlayer {
  player: {
    id: number;
    name: string;
    number?: number | null;
    pos?: string | null;
    grid?: string | null;
  };
}

export interface ApiSportsTeamLineup {
  team: { id: number; name: string; logo?: string };
  coach?: { id?: number; name?: string; photo?: string };
  formation?: string | null;
  startXI: ApiSportsLineupPlayer[];
  substitutes: ApiSportsLineupPlayer[];
}

export interface ApiSportsPredictionResponse {
  predictions?: {
    winner?: { id?: number | null; name?: string | null; comment?: string | null };
    win_or_draw?: boolean;
    under_over?: string | null;
    goals?: { home?: string | null; away?: string | null };
    advice?: string | null;
    percent?: { home?: string; draw?: string; away?: string };
  };
  comparison?: Record<string, { home?: string; away?: string }>;
}

export interface ApiSportsStatsEventsPayload {
  fixtureId: number;
  statistics: ApiSportsTeamStatistics[];
  events: ApiSportsEvent[];
  quota: ApiSportsQuota;
}

export interface ApiSportsLineupsPayload {
  fixtureId: number;
  lineups: ApiSportsTeamLineup[];
  quota: ApiSportsQuota;
}

export interface ApiSportsPredictionsPayload {
  fixtureId: number;
  prediction: ApiSportsPredictionResponse | null;
  quota: ApiSportsQuota;
}

