import { useMemo, useState } from 'react';
import { Bookmark, ChevronRight, Search } from 'lucide-react';
import type { MatchItem, ScorerEntry, StandingRow } from '../types/football';
import {
  formatMatchDateKey,
  formatMatchDayHeading,
  formatMatchTime,
  formatStageName,
  getMatchStatusLabel,
  isLiveStatus,
} from '../lib/competitions';
import { TeamCrest } from './TeamCrest';

interface MatchesViewProps {
  competitionName: string;
  competitionCode: string;
  currentMatchday?: number | null;
  matches: MatchItem[];
  standingsPreview: StandingRow[];
  scorersPreview: ScorerEntry[];
  loading: boolean;
  error: string | null;
  scopeMode: 'competition' | 'today';
  onScopeChange: (mode: 'competition' | 'today') => void;
  onSelectMatch: (match: MatchItem) => void;
  onSelectTeam: (teamId: number) => void;
  onSelectPlayer: (playerId: number) => void;
  onToggleBookmarkMatch: (match: MatchItem) => void;
  bookmarkedMatchIds: Set<number>;
  onNavigateTab: (tab: 'standings' | 'scorers') => void;
  onRetry: () => void;
}

type StatusFilter = 'ALL' | 'LIVE' | 'SCHEDULED' | 'FINISHED';

export function MatchesView({
  competitionName,
  competitionCode,
  currentMatchday,
  matches,
  standingsPreview,
  scorersPreview,
  loading,
  error,
  scopeMode,
  onScopeChange,
  onSelectMatch,
  onSelectTeam,
  onSelectPlayer,
  onToggleBookmarkMatch,
  bookmarkedMatchIds,
  onNavigateTab,
  onRetry,
}: MatchesViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const featuredMatches = useMemo(() => {
    const live = matches.filter((m) => isLiveStatus(m.status));
    if (live.length > 0) return live.slice(0, 4);

    // Otherwise highlight the closest upcoming or most recent finished matches
    const upcoming = matches
      .filter((m) => m.status === 'SCHEDULED' || m.status === 'TIMED')
      .sort((a, b) => new Date(a.utcDate).getTime() - new Date(b.utcDate).getTime());

    const finished = matches
      .filter((m) => m.status === 'FINISHED')
      .sort((a, b) => new Date(b.utcDate).getTime() - new Date(a.utcDate).getTime());

    if (upcoming.length > 0) return upcoming.slice(0, 3);
    return finished.slice(0, 3);
  }, [matches]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches
      .filter((m) => {
        if (statusFilter === 'LIVE') return isLiveStatus(m.status);
        if (statusFilter === 'SCHEDULED') return m.status === 'SCHEDULED' || m.status === 'TIMED';
        if (statusFilter === 'FINISHED') return m.status === 'FINISHED';
        return true;
      })
      .filter((m) => {
        if (!q) return true;
        return (
          m.homeTeam.name.toLowerCase().includes(q) ||
          m.awayTeam.name.toLowerCase().includes(q) ||
          (m.competition?.name || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (statusFilter === 'FINISHED') {
          return new Date(b.utcDate).getTime() - new Date(a.utcDate).getTime();
        }
        return new Date(a.utcDate).getTime() - new Date(b.utcDate).getTime();
      });
  }, [matches, statusFilter, searchQuery]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, MatchItem[]>();
    // Limit rendered list to 60 matches for snappy DOM rendering if full season returned
    for (const match of filteredMatches.slice(0, 60)) {
      const key = formatMatchDateKey(match.utcDate);
      const existing = groups.get(key);
      if (existing) {
        existing.push(match);
      } else {
        groups.set(key, [match]);
      }
    }
    return Array.from(groups.entries());
  }, [filteredMatches]);

  const liveCount = useMemo(() => matches.filter((m) => isLiveStatus(m.status)).length, [matches]);

  return (
    <div className="space-y-8">
      {/* Header & Controls Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-2xl lg:text-3xl font-semibold tracking-tight text-slate-900 text-balance">
            {scopeMode === 'today' ? "Today's Fixtures Across Competitions" : competitionName}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            {scopeMode === 'today'
              ? 'Live scores and scheduled matches across all subscribed leagues'
              : currentMatchday
                ? `Competition schedule · Matchday ${currentMatchday} · ${matches.length} fixtures`
                : `Competition schedule · ${matches.length} fixtures`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Scope Switch */}
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200/70">
            <button
              type="button"
              onClick={() => onScopeChange('competition')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scopeMode === 'competition'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {competitionCode} Schedule
            </button>
            <button
              type="button"
              onClick={() => onScopeChange('today')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scopeMode === 'today'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Today All Leagues
            </button>
          </div>
        </div>
      </div>

      {/* Featured Livescore / Highlight Strip */}
      {!loading && !error && featuredMatches.length > 0 && (
        <section aria-label="Featured matches">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-4 mb-3">
            <h2 className="text-sm sm:text-base font-semibold text-slate-900">
              {liveCount > 0 ? `Live Now (${liveCount})` : 'Featured Matchups'}
            </h2>
            <span className="text-xs text-slate-500">Select any fixture for head-to-head and match stats</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {featuredMatches.map((match, idx) => {
              const live = isLiveStatus(match.status);
              const isHighlighted = live || idx === 0;
              const homeScore = match.score.fullTime?.home ?? '-';
              const awayScore = match.score.fullTime?.away ?? '-';
              const hasScore = match.score.fullTime?.home !== null && match.score.fullTime?.home !== undefined;

              return (
                <button
                  key={match.id}
                  type="button"
                  onClick={() => onSelectMatch(match)}
                  className={`group text-left rounded-xl p-5 transition-all cursor-pointer border ${
                    isHighlighted
                      ? 'bg-gradient-to-br from-[#4568DC] to-[#7C5AC2] text-white border-transparent shadow-sm hover:shadow-md'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-4">
                    <span className={isHighlighted ? 'text-white/85 font-medium truncate' : 'text-slate-500 font-medium truncate'}>
                      {match.competition?.name || competitionName}
                      {match.matchday ? ` · MD ${match.matchday}` : ''}
                    </span>
                    <span
                      className={`font-mono tabular-nums font-medium whitespace-nowrap shrink-0 ${
                        live
                          ? isHighlighted
                            ? 'text-emerald-200'
                            : 'text-emerald-600'
                          : isHighlighted
                            ? 'text-white/90'
                            : 'text-slate-600'
                      }`}
                    >
                      {live && (
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5 align-middle animate-pulse" />
                      )}
                      {getMatchStatusLabel(match)}
                    </span>
                  </div>

                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    <div className="flex flex-col items-center text-center gap-2 min-w-0">
                      <div className={isHighlighted ? 'p-1.5 rounded-full bg-white/95' : ''}>
                        <TeamCrest src={match.homeTeam.crest} name={match.homeTeam.name} size="md" />
                      </div>
                      <span className="text-xs font-semibold truncate w-full">
                        {match.homeTeam.shortName || match.homeTeam.name}
                      </span>
                    </div>

                    <div className="flex flex-col items-center px-2">
                      <div className="font-mono tabular-nums text-2xl font-semibold tracking-tight whitespace-nowrap">
                        {hasScore ? `${homeScore} : ${awayScore}` : formatMatchTime(match.utcDate)}
                      </div>
                      {match.score.halfTime?.home !== null && match.score.halfTime?.home !== undefined && (
                        <span className={`text-[11px] font-mono tabular-nums mt-0.5 ${isHighlighted ? 'text-white/75' : 'text-slate-400'}`}>
                          HT {match.score.halfTime.home}-{match.score.halfTime.away}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col items-center text-center gap-2 min-w-0">
                      <div className={isHighlighted ? 'p-1.5 rounded-full bg-white/95' : ''}>
                        <TeamCrest src={match.awayTeam.crest} name={match.awayTeam.name} size="md" />
                      </div>
                      <span className="text-xs font-semibold truncate w-full">
                        {match.awayTeam.shortName || match.awayTeam.name}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Match Schedule List */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                {(
                  [
                    { key: 'ALL', label: 'All' },
                    { key: 'LIVE', label: 'Live' },
                    { key: 'SCHEDULED', label: 'Upcoming' },
                    { key: 'FINISHED', label: 'Results' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setStatusFilter(item.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      statusFilter === item.key
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter club or league..."
                  aria-label="Filter matches by club or league"
                  className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4568DC]/20 focus:border-[#4568DC]"
                />
              </div>
            </div>

            {/* Loading State */}
            {loading && (
              <div className="divide-y divide-slate-100 mt-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="py-4 flex items-center justify-between gap-4 animate-pulse">
                    <div className="h-4 w-16 bg-slate-100 rounded" />
                    <div className="flex-1 flex items-center justify-center gap-6">
                      <div className="h-4 w-28 bg-slate-100 rounded" />
                      <div className="h-6 w-12 bg-slate-100 rounded" />
                      <div className="h-4 w-28 bg-slate-100 rounded" />
                    </div>
                    <div className="h-5 w-5 bg-slate-100 rounded" />
                  </div>
                ))}
              </div>
            )}

            {/* Error State */}
            {!loading && error && (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-slate-900">Unable to load fixtures</p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">{error}</p>
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#4568DC] rounded-lg hover:bg-[#3857c0] transition-colors cursor-pointer"
                >
                  Try Again
                </button>
              </div>
            )}

            {/* Empty State */}
            {!loading && !error && groupedByDate.length === 0 && (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-slate-900">No matches found</p>
                <p className="text-xs text-slate-500 mt-1">
                  {statusFilter === 'LIVE'
                    ? 'There are currently no live matches for this selection.'
                    : 'Try adjusting your status filter or switching to the competition schedule.'}
                </p>
                {statusFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('ALL');
                      setSearchQuery('');
                    }}
                    className="mt-4 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Show All Matches
                  </button>
                )}
              </div>
            )}

            {/* Grouped Matches */}
            {!loading && !error && groupedByDate.length > 0 && (
              <div className="mt-4 space-y-6">
                {groupedByDate.map(([dateKey, dayMatches]) => (
                  <div key={dateKey}>
                    <h3 className="text-xs font-semibold text-slate-500 pb-2 border-b border-slate-100">
                      {formatMatchDayHeading(dateKey)}
                    </h3>
                    <div className="divide-y divide-slate-100">
                      {dayMatches.map((match) => {
                        const live = isLiveStatus(match.status);
                        const hasScore =
                          match.score.fullTime?.home !== null && match.score.fullTime?.home !== undefined;
                        const bookmarked = bookmarkedMatchIds.has(match.id);
                        const homeWinner = match.score.winner === 'HOME_TEAM';
                        const awayWinner = match.score.winner === 'AWAY_TEAM';

                        return (
                          <div
                            key={match.id}
                            className="group flex items-center justify-between gap-2 sm:gap-4 py-3 px-2 -mx-2 rounded-lg hover:bg-slate-50 transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectMatch(match)}
                              className="flex-1 min-w-0 grid grid-cols-[58px_1fr_auto_1fr] sm:grid-cols-[72px_1fr_auto_1fr] items-center gap-2 sm:gap-3 text-left cursor-pointer"
                            >
                              {/* Status / Time */}
                              <div className="text-xs font-mono tabular-nums">
                                <span
                                  className={
                                    live
                                      ? 'text-emerald-600 font-semibold'
                                      : match.status === 'FINISHED'
                                        ? 'text-slate-500'
                                        : 'text-slate-700 font-medium'
                                  }
                                >
                                  {live && (
                                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1 align-middle animate-pulse" />
                                  )}
                                  {getMatchStatusLabel(match)}
                                </span>
                                {match.stage && match.stage !== 'REGULAR_SEASON' && (
                                  <div className="text-[10px] text-slate-400 truncate font-sans">
                                    {formatStageName(match.stage)}
                                  </div>
                                )}
                              </div>

                              {/* Home Team */}
                              <div className="flex items-center justify-end gap-2 min-w-0">
                                <span
                                  className={`text-xs sm:text-sm truncate text-right ${
                                    homeWinner ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'
                                  }`}
                                >
                                  {match.homeTeam.shortName || match.homeTeam.name}
                                </span>
                                <TeamCrest src={match.homeTeam.crest} name={match.homeTeam.name} size="xs" />
                              </div>

                              {/* Score / VS */}
                              <div className="px-2 sm:px-3 py-1 rounded-md bg-slate-100/80 text-center min-w-[54px] font-mono tabular-nums text-xs sm:text-sm font-semibold text-slate-900">
                                {hasScore
                                  ? `${match.score.fullTime?.home} - ${match.score.fullTime?.away}`
                                  : 'vs'}
                              </div>

                              {/* Away Team */}
                              <div className="flex items-center gap-2 min-w-0">
                                <TeamCrest src={match.awayTeam.crest} name={match.awayTeam.name} size="xs" />
                                <span
                                  className={`text-xs sm:text-sm truncate ${
                                    awayWinner ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'
                                  }`}
                                >
                                  {match.awayTeam.shortName || match.awayTeam.name}
                                </span>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => onToggleBookmarkMatch(match)}
                              aria-label={bookmarked ? 'Remove match bookmark' : 'Bookmark match'}
                              title={bookmarked ? 'Saved' : 'Save match'}
                              className={`p-2 rounded-lg transition-colors shrink-0 cursor-pointer ${
                                bookmarked
                                  ? 'text-[#4568DC] bg-[#4568DC]/10 hover:bg-[#4568DC]/15'
                                  : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <Bookmark className="w-4 h-4" fill={bookmarked ? 'currentColor' : 'none'} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick Standings & Top Scorers Summary */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Quick Standings */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-900">Table Standings</h2>
              <button
                type="button"
                onClick={() => onNavigateTab('standings')}
                className="inline-flex items-center gap-0.5 text-xs font-medium text-[#4568DC] hover:text-[#3552b8] cursor-pointer whitespace-nowrap"
              >
                See All <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {standingsPreview.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Standings preview unavailable for this view.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-100">
                      <th className="pb-2 text-left font-medium w-6">#</th>
                      <th className="pb-2 text-left font-medium">Club</th>
                      <th className="pb-2 text-right font-medium w-8">W</th>
                      <th className="pb-2 text-right font-medium w-8">D</th>
                      <th className="pb-2 text-right font-medium w-8">L</th>
                      <th className="pb-2 text-right font-medium w-10">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {standingsPreview.slice(0, 6).map((row) => (
                      <tr key={row.team.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 font-mono tabular-nums text-slate-500">{row.position}</td>
                        <td className="py-2.5 pr-2">
                          <button
                            type="button"
                            onClick={() => onSelectTeam(row.team.id)}
                            className="flex items-center gap-2 text-left hover:text-[#4568DC] transition-colors cursor-pointer min-w-0"
                          >
                            <TeamCrest src={row.team.crest} name={row.team.name} size="xs" />
                            <span className="font-medium text-slate-800 truncate max-w-[120px]">
                              {row.team.shortName || row.team.name}
                            </span>
                          </button>
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-slate-600">{row.won}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-slate-600">{row.draw}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-slate-600">{row.lost}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {row.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Quick Top Scorers */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-900">Goals Scored</h2>
              <button
                type="button"
                onClick={() => onNavigateTab('scorers')}
                className="inline-flex items-center gap-0.5 text-xs font-medium text-[#4568DC] hover:text-[#3552b8] cursor-pointer whitespace-nowrap"
              >
                See All <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {scorersPreview.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Top scorers unavailable for this competition.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {scorersPreview.slice(0, 5).map((entry) => (
                  <div
                    key={entry.player.id}
                    className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectPlayer(entry.player.id)}
                      className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                    >
                      <TeamCrest src={entry.team.crest} name={entry.team.name} size="xs" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 group-hover:text-[#4568DC] truncate">
                          {entry.player.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {entry.team.shortName || entry.team.name}
                        </div>
                      </div>
                    </button>
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 shrink-0">
                      {entry.goals}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
