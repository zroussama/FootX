import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, CalendarDays, Github, Linkedin, RefreshCw, Shield, Trophy, Users } from 'lucide-react';
import type {
  Competition,
  MatchItem,
  SavedBookmarks,
  ScorerEntry,
  StandingGroup,
  TeamDetail,
  TeamSummary,
} from './types/football';
import {
  getCompetitionMatches,
  getCompetitionScorers,
  getCompetitionStandings,
  getCompetitionTeams,
  getHealth,
  getTodayMatches,
} from './lib/api';
import { loadBookmarks, saveBookmarks, SUBSCRIBED_COMPETITIONS } from './lib/competitions';
import { MatchesView } from './components/MatchesView';
import { StandingsView } from './components/StandingsView';
import { ScorersView } from './components/ScorersView';
import { TeamsView } from './components/TeamsView';
import { BookmarksView } from './components/BookmarksView';
import { MatchDetailModal } from './components/MatchDetailModal';
import { TeamDetailModal } from './components/TeamDetailModal';
import { PlayerDetailModal } from './components/PlayerDetailModal';

type ActiveTab = 'matches' | 'standings' | 'scorers' | 'teams' | 'saved';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('matches');
  const [competitionCode, setCompetitionCode] = useState<string>('PL');
  const [scopeMode, setScopeMode] = useState<'competition' | 'today'>('competition');

  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [forceRefresh, setForceRefresh] = useState(false);

  // Competition Data States
  const [competitionMeta, setCompetitionMeta] = useState<Competition | undefined>(undefined);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [matchesError, setMatchesError] = useState<string | null>(null);

  const [standings, setStandings] = useState<StandingGroup[]>([]);
  const [standingsLoading, setStandingsLoading] = useState(false);
  const [standingsError, setStandingsError] = useState<string | null>(null);

  const [scorers, setScorers] = useState<ScorerEntry[]>([]);
  const [scorersLoading, setScorersLoading] = useState(false);
  const [scorersError, setScorersError] = useState<string | null>(null);

  const [teams, setTeams] = useState<TeamDetail[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [teamsError, setTeamsError] = useState<string | null>(null);

  // Modals
  const [selectedMatch, setSelectedMatch] = useState<MatchItem | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(null);

  // Bookmarks persisted in localStorage
  const [bookmarks, setBookmarks] = useState<SavedBookmarks>(() => loadBookmarks());

  const activeCompOption = useMemo(
    () => SUBSCRIBED_COMPETITIONS.find((c) => c.code === competitionCode) || SUBSCRIBED_COMPETITIONS[0],
    [competitionCode]
  );

  // Check backend API configuration status
  useEffect(() => {
    getHealth()
      .then((res) => setApiConfigured(res.configured))
      .catch(() => setApiConfigured(null));
  }, []);

  // Fetch matches whenever competition, scope, or refresh changes
  useEffect(() => {
    const controller = new AbortController();
    setMatchesLoading(true);
    setMatchesError(null);

    const request =
      scopeMode === 'today'
        ? getTodayMatches({ refresh: forceRefresh }, controller.signal)
        : getCompetitionMatches(competitionCode, { refresh: forceRefresh }, controller.signal);

    request
      .then((res) => {
        if (controller.signal.aborted) return;
        setMatches(res.matches || []);
        if (res.competition) {
          setCompetitionMeta(res.competition);
        }
        setApiConfigured(true);
        setMatchesLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setMatches([]);
        setMatchesError(err instanceof Error ? err.message : 'Unable to load fixtures.');
        setMatchesLoading(false);
      });

    return () => controller.abort();
  }, [competitionCode, scopeMode, refreshNonce, forceRefresh]);

  // Fetch standings for Matches side preview or Standings tab
  useEffect(() => {
    if (activeTab !== 'matches' && activeTab !== 'standings') return;
    const controller = new AbortController();
    setStandingsLoading(true);
    setStandingsError(null);

    getCompetitionStandings(competitionCode, { refresh: forceRefresh }, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setStandings(res.standings || []);
        if (res.competition) {
          setCompetitionMeta(res.competition);
        }
        setStandingsLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setStandings([]);
        setStandingsError(err instanceof Error ? err.message : 'Unable to load standings.');
        setStandingsLoading(false);
      });

    return () => controller.abort();
  }, [competitionCode, activeTab, refreshNonce, forceRefresh]);

  // Fetch scorers for Matches side preview or Scorers tab
  useEffect(() => {
    if (activeTab !== 'matches' && activeTab !== 'scorers') return;
    const controller = new AbortController();
    setScorersLoading(true);
    setScorersError(null);

    getCompetitionScorers(competitionCode, { limit: 25, refresh: forceRefresh }, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setScorers(res.scorers || []);
        if (res.competition) {
          setCompetitionMeta(res.competition);
        }
        setScorersLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setScorers([]);
        setScorersError(err instanceof Error ? err.message : 'Unable to load scorers.');
        setScorersLoading(false);
      });

    return () => controller.abort();
  }, [competitionCode, activeTab, refreshNonce, forceRefresh]);

  // Fetch teams only when Teams tab is active
  useEffect(() => {
    if (activeTab !== 'teams') return;
    const controller = new AbortController();
    setTeamsLoading(true);
    setTeamsError(null);

    getCompetitionTeams(competitionCode, { refresh: forceRefresh }, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setTeams(res.teams || []);
        if (res.competition) {
          setCompetitionMeta(res.competition);
        }
        setTeamsLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setTeams([]);
        setTeamsError(err instanceof Error ? err.message : 'Unable to load clubs.');
        setTeamsLoading(false);
      });

    return () => controller.abort();
  }, [competitionCode, activeTab, refreshNonce, forceRefresh]);

  const handleManualSync = useCallback(() => {
    setForceRefresh(true);
    setRefreshNonce((n) => n + 1);
  }, []);

  const handleCompetitionChange = useCallback((code: string) => {
    setForceRefresh(false);
    setCompetitionCode(code);
    setScopeMode('competition');
  }, []);

  const handleToggleBookmarkMatch = useCallback((match: MatchItem) => {
    setBookmarks((prev) => {
      const exists = prev.matches.some((m) => m.id === match.id);
      const next: SavedBookmarks = {
        ...prev,
        matches: exists ? prev.matches.filter((m) => m.id !== match.id) : [match, ...prev.matches],
      };
      saveBookmarks(next);
      return next;
    });
  }, []);

  const handleToggleBookmarkTeam = useCallback((team: TeamSummary) => {
    setBookmarks((prev) => {
      const exists = prev.teams.some((t) => t.id === team.id);
      const next: SavedBookmarks = {
        ...prev,
        teams: exists ? prev.teams.filter((t) => t.id !== team.id) : [team, ...prev.teams],
      };
      saveBookmarks(next);
      return next;
    });
  }, []);

  const handleToggleBookmarkPlayer = useCallback(
    (player: {
      id: number;
      name: string;
      position?: string | null;
      teamName?: string;
      teamCrest?: string | null;
    }) => {
      setBookmarks((prev) => {
        const exists = prev.players.some((p) => p.id === player.id);
        const next: SavedBookmarks = {
          ...prev,
          players: exists ? prev.players.filter((p) => p.id !== player.id) : [player, ...prev.players],
        };
        saveBookmarks(next);
        return next;
      });
    },
    []
  );

  const handleRemovePlayerBookmark = useCallback((playerId: number) => {
    setBookmarks((prev) => {
      const next: SavedBookmarks = {
        ...prev,
        players: prev.players.filter((p) => p.id !== playerId),
      };
      saveBookmarks(next);
      return next;
    });
  }, []);

  const bookmarkedMatchIds = useMemo(
    () => new Set(bookmarks.matches.map((m) => m.id)),
    [bookmarks.matches]
  );
  const bookmarkedTeamIds = useMemo(
    () => new Set(bookmarks.teams.map((t) => t.id)),
    [bookmarks.teams]
  );
  const bookmarkedPlayerIds = useMemo(
    () => new Set(bookmarks.players.map((p) => p.id)),
    [bookmarks.players]
  );

  const standingsPreview = useMemo(() => {
    const totalGroup = standings.find((s) => s.type === 'TOTAL') || standings[0];
    return totalGroup?.table || [];
  }, [standings]);

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'matches', label: 'Matches' },
    { id: 'standings', label: 'Standings' },
    { id: 'scorers', label: 'Top Scorers' },
    { id: 'teams', label: 'Clubs' },
    { id: 'saved', label: 'Saved' },
  ];

  const isSyncing = matchesLoading || standingsLoading || scorersLoading || teamsLoading;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col pb-16 md:pb-0">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Logo */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('matches');
            }}
            aria-label="FootX Home"
            className="flex items-center whitespace-nowrap shrink-0"
          >
            <img
              src="/assets/Logo-horizental.jpeg"
              alt="FootX"
              className="h-8 sm:h-9 w-auto object-contain mix-blend-multiply"
            />
          </a>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#4568DC] text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#4568DC] hover:bg-[#3857c0] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync Live
            </button>
          </div>
        </div>
      </header>

      {/* Competition Switcher Strip */}
      {activeTab !== 'saved' && (
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto">
            {SUBSCRIBED_COMPETITIONS.map((comp) => {
              const selected = comp.code === competitionCode;
              return (
                <button
                  key={comp.code}
                  type="button"
                  onClick={() => handleCompetitionChange(comp.code)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selected
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  {comp.shortName}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {apiConfigured === false && (
          <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-amber-950">
                Football Data API key required
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Add <code className="font-mono font-semibold">FOOTBALL_DATA_API_KEY</code> in AI Studio Secrets to stream live scores, standings, and player statistics from football-data.org.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                getHealth().then((r) => setApiConfigured(r.configured));
                handleManualSync();
              }}
              className="px-3 py-1.5 text-xs font-medium bg-amber-900 text-white rounded-lg hover:bg-amber-800 transition-colors shrink-0 self-start sm:self-auto cursor-pointer"
            >
              Recheck Connection
            </button>
          </div>
        )}

        {activeTab === 'matches' && (
          <MatchesView
            competitionName={competitionMeta?.name || activeCompOption.name}
            competitionCode={competitionCode}
            currentMatchday={competitionMeta?.currentSeason?.currentMatchday}
            matches={matches}
            standingsPreview={standingsPreview}
            scorersPreview={scorers}
            loading={matchesLoading}
            error={matchesError}
            scopeMode={scopeMode}
            onScopeChange={(mode) => {
              setForceRefresh(false);
              setScopeMode(mode);
            }}
            onSelectMatch={(match) => setSelectedMatch(match)}
            onSelectTeam={(teamId) => setSelectedTeamId(teamId)}
            onSelectPlayer={(playerId) => setSelectedPlayerId(playerId)}
            onToggleBookmarkMatch={handleToggleBookmarkMatch}
            bookmarkedMatchIds={bookmarkedMatchIds}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onRetry={handleManualSync}
          />
        )}

        {activeTab === 'standings' && (
          <StandingsView
            competition={competitionMeta}
            competitionCode={competitionCode}
            standings={standings}
            loading={standingsLoading}
            error={standingsError}
            onSelectTeam={(teamId) => setSelectedTeamId(teamId)}
            onRetry={handleManualSync}
          />
        )}

        {activeTab === 'scorers' && (
          <ScorersView
            competition={competitionMeta}
            competitionCode={competitionCode}
            scorers={scorers}
            loading={scorersLoading}
            error={scorersError}
            onSelectPlayer={(playerId) => setSelectedPlayerId(playerId)}
            onSelectTeam={(teamId) => setSelectedTeamId(teamId)}
            onRetry={handleManualSync}
          />
        )}

        {activeTab === 'teams' && (
          <TeamsView
            competition={competitionMeta}
            competitionCode={competitionCode}
            teams={teams}
            loading={teamsLoading}
            error={teamsError}
            onSelectTeam={(teamId) => setSelectedTeamId(teamId)}
            onToggleBookmarkTeam={handleToggleBookmarkTeam}
            bookmarkedTeamIds={bookmarkedTeamIds}
            onRetry={handleManualSync}
          />
        )}

        {activeTab === 'saved' && (
          <BookmarksView
            bookmarks={bookmarks}
            onSelectMatch={(match) => setSelectedMatch(match)}
            onSelectTeam={(teamId) => setSelectedTeamId(teamId)}
            onSelectPlayer={(playerId) => setSelectedPlayerId(playerId)}
            onToggleBookmarkMatch={handleToggleBookmarkMatch}
            onToggleBookmarkTeam={handleToggleBookmarkTeam}
            onRemovePlayerBookmark={handleRemovePlayerBookmark}
            onNavigateMatches={() => setActiveTab('matches')}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/Logo-horizental.jpeg"
              alt="FootX"
              className="h-5 w-auto object-contain mix-blend-multiply"
            />
            <span aria-hidden="true">·</span>
            <span>
              Built by <span className="font-medium text-slate-800">Zribi Oussama</span>
            </span>
          </div>

          <div className="flex items-center gap-5">
            <a
              href="https://github.com/zroussama/FootX.git"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-[#4568DC] transition-colors"
            >
              <Github className="w-3.5 h-3.5" />
              <span>GitHub</span>
            </a>
            <a
              href="https://www.linkedin.com/in/zroussama"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-[#4568DC] transition-colors"
            >
              <Linkedin className="w-3.5 h-3.5" />
              <span>LinkedIn</span>
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-2 py-1.5 flex items-center justify-around"
        aria-label="Mobile navigation"
      >
        <button
          type="button"
          onClick={() => setActiveTab('matches')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
            activeTab === 'matches' ? 'text-[#4568DC]' : 'text-slate-500'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>Matches</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('standings')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
            activeTab === 'standings' ? 'text-[#4568DC]' : 'text-slate-500'
          }`}
        >
          <Trophy className="w-4 h-4" />
          <span>Table</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('scorers')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
            activeTab === 'scorers' ? 'text-[#4568DC]' : 'text-slate-500'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Scorers</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('teams')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
            activeTab === 'teams' ? 'text-[#4568DC]' : 'text-slate-500'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>Clubs</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('saved')}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
            activeTab === 'saved' ? 'text-[#4568DC]' : 'text-slate-500'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          <span>Saved</span>
        </button>
      </nav>

      {/* Modals */}
      {selectedMatch && (
        <MatchDetailModal
          initialMatch={selectedMatch}
          isBookmarked={bookmarkedMatchIds.has(selectedMatch.id)}
          onToggleBookmark={handleToggleBookmarkMatch}
          onSelectTeam={(teamId) => setSelectedTeamId(teamId)}
          onClose={() => setSelectedMatch(null)}
        />
      )}

      {selectedTeamId !== null && (
        <TeamDetailModal
          teamId={selectedTeamId}
          isBookmarked={bookmarkedTeamIds.has(selectedTeamId)}
          onToggleBookmark={handleToggleBookmarkTeam}
          onSelectPlayer={(playerId) => setSelectedPlayerId(playerId)}
          onSelectMatch={(match) => setSelectedMatch(match)}
          onClose={() => setSelectedTeamId(null)}
        />
      )}

      {selectedPlayerId !== null && (
        <PlayerDetailModal
          playerId={selectedPlayerId}
          isBookmarked={bookmarkedPlayerIds.has(selectedPlayerId)}
          onToggleBookmark={handleToggleBookmarkPlayer}
          onSelectTeam={(teamId) => setSelectedTeamId(teamId)}
          onClose={() => setSelectedPlayerId(null)}
        />
      )}
    </div>
  );
}
