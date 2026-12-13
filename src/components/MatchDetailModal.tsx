import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bookmark,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type {
  ApiSportsEvent,
  ApiSportsPredictionResponse,
  ApiSportsQuota,
  ApiSportsTeamLineup,
  ApiSportsTeamStatistics,
  Head2HeadResponse,
  MatchItem,
} from '../types/football';
import {
  ApiError,
  getApiSportsLineups,
  getApiSportsPredictions,
  getApiSportsStatsAndEvents,
  getApiSportsStatus,
  getMatchDetail,
  getMatchHead2Head,
  resolveApiSportsFixture,
} from '../lib/api';
import {
  formatMatchDate,
  formatMatchTime,
  formatStageName,
  getMatchStatusLabel,
  isLiveStatus,
} from '../lib/competitions';
import { TeamCrest } from './TeamCrest';

type ModalTab = 'overview' | 'stats' | 'lineups' | 'predictions';

interface MatchDetailModalProps {
  initialMatch: MatchItem;
  isBookmarked: boolean;
  onToggleBookmark: (match: MatchItem) => void;
  onSelectTeam: (teamId: number) => void;
  onClose: () => void;
}

function parseStatNumeric(value: string | number | null): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const num = parseFloat(value.replace('%', '').trim());
    return Number.isFinite(num) ? num : 0;
  }
  return 0;
}

function formatEventCategory(event: ApiSportsEvent): { label: string; colorClass: string } {
  const type = event.type.toLowerCase();
  const detail = event.detail.toLowerCase();
  if (type === 'goal') {
    if (detail.includes('missed')) return { label: 'Missed Pen', colorClass: 'text-rose-600' };
    if (detail.includes('own')) return { label: 'Own Goal', colorClass: 'text-rose-600' };
    return { label: 'Goal', colorClass: 'text-emerald-600' };
  }
  if (type === 'card') {
    if (detail.includes('red')) return { label: 'Red Card', colorClass: 'text-rose-600' };
    return { label: 'Yellow Card', colorClass: 'text-amber-600' };
  }
  if (type === 'subst') {
    return { label: 'Sub', colorClass: 'text-[#4568DC]' };
  }
  if (type === 'var') {
    return { label: 'VAR', colorClass: 'text-slate-600' };
  }
  return { label: event.type, colorClass: 'text-slate-600' };
}

export function MatchDetailModal({
  initialMatch,
  isBookmarked,
  onToggleBookmark,
  onSelectTeam,
  onClose,
}: MatchDetailModalProps) {
  const [match, setMatch] = useState<MatchItem>(initialMatch);
  const [h2h, setH2h] = useState<Head2HeadResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ModalTab>('overview');

  // API-Football lazy-loaded states
  const [apiSportsFixtureId, setApiSportsFixtureId] = useState<number | null | undefined>(undefined);
  const [apiSportsError, setApiSportsError] = useState<{ code: string; message: string } | null>(null);
  const [quota, setQuota] = useState<ApiSportsQuota | null>(null);

  const [statsLoading, setStatsLoading] = useState(false);
  const [statsData, setStatsData] = useState<{
    statistics: ApiSportsTeamStatistics[];
    events: ApiSportsEvent[];
  } | null>(null);

  const [lineupsLoading, setLineupsLoading] = useState(false);
  const [lineupsData, setLineupsData] = useState<ApiSportsTeamLineup[] | null>(null);

  const [predictionsLoading, setPredictionsLoading] = useState(false);
  const [predictionData, setPredictionData] = useState<ApiSportsPredictionResponse | null | undefined>(
    undefined
  );

  // Reset modal states when switching match
  useEffect(() => {
    setMatch(initialMatch);
    setActiveTab('overview');
    setApiSportsFixtureId(undefined);
    setApiSportsError(null);
    setStatsData(null);
    setLineupsData(null);
    setPredictionData(undefined);
  }, [initialMatch]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    Promise.allSettled([
      getMatchDetail(initialMatch.id, controller.signal),
      getMatchHead2Head(initialMatch.id, 8, controller.signal),
    ]).then(([detailRes, h2hRes]) => {
      if (controller.signal.aborted) return;
      if (detailRes.status === 'fulfilled') {
        setMatch(detailRes.value);
      }
      if (h2hRes.status === 'fulfilled') {
        setH2h(h2hRes.value);
      } else if (detailRes.status === 'rejected') {
        setError(detailRes.reason instanceof Error ? detailRes.reason.message : 'Unable to load match details.');
      }
      setLoading(false);
    });

    return () => controller.abort();
  }, [initialMatch.id]);

  const live = isLiveStatus(match.status);
  const hasScore = match.score.fullTime?.home !== null && match.score.fullTime?.home !== undefined;

  const ensureResolvedFixtureId = useCallback(
    async (signal?: AbortSignal): Promise<number | null> => {
      if (apiSportsFixtureId !== undefined) return apiSportsFixtureId;
      const dateStr = match.utcDate.slice(0, 10);
      const res = await resolveApiSportsFixture(
        {
          date: dateStr,
          home: match.homeTeam.name,
          away: match.awayTeam.name,
        },
        signal
      );
      if (res.quota) setQuota(res.quota);
      setApiSportsFixtureId(res.fixtureId);
      return res.fixtureId;
    },
    [apiSportsFixtureId, match.awayTeam.name, match.homeTeam.name, match.utcDate]
  );

  // Lazy-load API-Football tab data only when user clicks Stats, Lineups, or Predictions
  useEffect(() => {
    if (activeTab === 'overview') return;

    const alreadyLoaded =
      (activeTab === 'stats' && statsData !== null) ||
      (activeTab === 'lineups' && lineupsData !== null) ||
      (activeTab === 'predictions' && predictionData !== undefined);

    if (alreadyLoaded) return;

    const controller = new AbortController();
    setApiSportsError(null);

    const loadTab = async () => {
      try {
        if (activeTab === 'stats') setStatsLoading(true);
        if (activeTab === 'lineups') setLineupsLoading(true);
        if (activeTab === 'predictions') setPredictionsLoading(true);

        const resolvedId = await ensureResolvedFixtureId(controller.signal);
        if (controller.signal.aborted) return;

        if (!resolvedId) {
          if (activeTab === 'stats') setStatsData({ statistics: [], events: [] });
          if (activeTab === 'lineups') setLineupsData([]);
          if (activeTab === 'predictions') setPredictionData(null);
          return;
        }

        if (activeTab === 'stats') {
          const payload = await getApiSportsStatsAndEvents(
            resolvedId,
            { isLive: live },
            controller.signal
          );
          if (controller.signal.aborted) return;
          setQuota(payload.quota);
          setStatsData({ statistics: payload.statistics, events: payload.events });
        } else if (activeTab === 'lineups') {
          const payload = await getApiSportsLineups(resolvedId, { isLive: live }, controller.signal);
          if (controller.signal.aborted) return;
          setQuota(payload.quota);
          setLineupsData(payload.lineups);
        } else if (activeTab === 'predictions') {
          const payload = await getApiSportsPredictions(resolvedId, false, controller.signal);
          if (controller.signal.aborted) return;
          setQuota(payload.quota);
          setPredictionData(payload.prediction);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError) {
          setApiSportsError({ code: err.code, message: err.message });
        } else {
          setApiSportsError({
            code: 'API_ERROR',
            message: err instanceof Error ? err.message : 'Unable to load match analytics.',
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setStatsLoading(false);
          setLineupsLoading(false);
          setPredictionsLoading(false);
        }
      }
    };

    loadTab();
    return () => controller.abort();
  }, [activeTab, ensureResolvedFixtureId, lineupsData, live, predictionData, statsData]);

  const handleRefreshActiveTab = useCallback(async () => {
    if (!apiSportsFixtureId) return;
    setApiSportsError(null);
    try {
      if (activeTab === 'stats') {
        setStatsLoading(true);
        const payload = await getApiSportsStatsAndEvents(apiSportsFixtureId, {
          isLive: live,
          refresh: true,
        });
        setQuota(payload.quota);
        setStatsData({ statistics: payload.statistics, events: payload.events });
      } else if (activeTab === 'lineups') {
        setLineupsLoading(true);
        const payload = await getApiSportsLineups(apiSportsFixtureId, {
          isLive: live,
          refresh: true,
        });
        setQuota(payload.quota);
        setLineupsData(payload.lineups);
      } else if (activeTab === 'predictions') {
        setPredictionsLoading(true);
        const payload = await getApiSportsPredictions(apiSportsFixtureId, true);
        setQuota(payload.quota);
        setPredictionData(payload.prediction);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setApiSportsError({ code: err.code, message: err.message });
      }
    } finally {
      setStatsLoading(false);
      setLineupsLoading(false);
      setPredictionsLoading(false);
    }
  }, [activeTab, apiSportsFixtureId, live]);

  const handleCheckQuota = useCallback(async () => {
    try {
      const res = await getApiSportsStatus(true);
      setQuota(res.quota);
    } catch (err) {
      if (err instanceof ApiError) {
        setApiSportsError({ code: err.code, message: err.message });
      }
    }
  }, []);

  // Merge Home + Away statistics rows
  const mergedStatRows = useMemo(() => {
    if (!statsData || statsData.statistics.length < 2) return [];
    const homeStats = statsData.statistics[0]?.statistics || [];
    const awayStats = statsData.statistics[1]?.statistics || [];
    const awayMap = new Map(awayStats.map((s) => [s.type, s.value]));

    return homeStats
      .map((item) => {
        const awayVal = awayMap.get(item.type) ?? null;
        return {
          label: item.type,
          homeRaw: item.value ?? 0,
          awayRaw: awayVal ?? 0,
          homeNum: parseStatNumeric(item.value),
          awayNum: parseStatNumeric(awayVal),
        };
      })
      .filter((row) => row.homeRaw !== null || row.awayRaw !== null);
  }, [statsData]);

  const comparisonEntries = useMemo(() => {
    const cmp = predictionData?.comparison;
    if (!cmp) return [];
    const labels: Record<string, string> = {
      form: 'Recent Form',
      att: 'Attack Strength',
      def: 'Defensive Solidity',
      poisson_distribution: 'Poisson Model',
      h2h: 'Head-to-Head Edge',
      goals: 'Goal Output',
      total: 'Overall Index',
    };
    return Object.entries(cmp)
      .filter(([, val]) => val && (val.home || val.away))
      .map(([key, val]) => ({
        key,
        label: labels[key] || key,
        homeLabel: val.home || '0%',
        awayLabel: val.away || '0%',
        homeVal: parseStatNumeric(val.home ?? 0),
        awayVal: parseStatNumeric(val.away ?? 0),
      }));
  }, [predictionData]);

  const renderApiSportsNotice = () => {
    if (apiSportsError?.code === 'APISPORTS_KEY_MISSING') {
      return (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 space-y-1">
            <p className="font-semibold text-sm text-amber-950">API-Football key required for this tab</p>
            <p className="leading-relaxed">
              Add <code className="font-mono font-semibold">APISPORTS_KEY</code> in AI Studio Secrets to unlock
              in-depth match statistics, live timeline events, starting lineups, and pre-match predictions (100
              requests/day free plan with smart server caching).
            </p>
          </div>
        </div>
      );
    }

    if (apiSportsError) {
      return (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">Unable to load API-Football data</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">{apiSportsError.message}</p>
        </div>
      );
    }

    if (apiSportsFixtureId === null) {
      return (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center space-y-1.5">
          <p className="text-sm font-medium text-slate-900">Fixture not matched on API-Football</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            This fixture date or competition pairing is outside the current API-Football free-plan coverage window.
          </p>
        </div>
      );
    }

    return null;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Match details"
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Bar */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-100 px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">
              {match.competition?.name || 'Match Overview'}
            </div>
            <div className="text-xs text-slate-500 truncate">
              {formatMatchDate(match.utcDate)} · {formatMatchTime(match.utcDate)}
              {match.matchday ? ` · Matchday ${match.matchday}` : ''}
              {match.stage && match.stage !== 'REGULAR_SEASON' ? ` · ${formatStageName(match.stage)}` : ''}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBookmark(match)}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Save match'}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                isBookmarked
                  ? 'border-[#4568DC]/30 bg-[#4568DC]/10 text-[#4568DC]'
                  : 'border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close match details"
              className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-6">
          {/* Scoreboard Hero */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 sm:p-6">
            <div className="text-center mb-4">
              <span
                className={`text-xs font-mono tabular-nums font-semibold ${
                  live ? 'text-emerald-600' : 'text-slate-600'
                }`}
              >
                {live && (
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 align-middle animate-pulse" />
                )}
                {getMatchStatusLabel(match)}
              </span>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectTeam(match.homeTeam.id);
                }}
                className="flex flex-col items-center text-center gap-2.5 group cursor-pointer min-w-0"
              >
                <TeamCrest src={match.homeTeam.crest} name={match.homeTeam.name} size="lg" />
                <span className="text-xs sm:text-sm font-semibold text-slate-900 group-hover:text-[#4568DC] transition-colors truncate w-full">
                  {match.homeTeam.name}
                </span>
              </button>

              <div className="text-center px-2 sm:px-3">
                <div className="font-mono tabular-nums text-2xl sm:text-4xl font-semibold text-slate-900 whitespace-nowrap">
                  {hasScore
                    ? `${match.score.fullTime?.home} - ${match.score.fullTime?.away}`
                    : formatMatchTime(match.utcDate)}
                </div>
                {match.score.halfTime?.home !== null && match.score.halfTime?.home !== undefined && (
                  <div className="text-[11px] sm:text-xs font-mono tabular-nums text-slate-500 mt-1">
                    Half-time {match.score.halfTime.home} - {match.score.halfTime.away}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectTeam(match.awayTeam.id);
                }}
                className="flex flex-col items-center text-center gap-2.5 group cursor-pointer min-w-0"
              >
                <TeamCrest src={match.awayTeam.crest} name={match.awayTeam.name} size="lg" />
                <span className="text-xs sm:text-sm font-semibold text-slate-900 group-hover:text-[#4568DC] transition-colors truncate w-full">
                  {match.awayTeam.name}
                </span>
              </button>
            </div>

            {(match.venue || (match.referees && match.referees.length > 0)) && (
              <div className="mt-5 pt-4 border-t border-slate-200/70 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500">
                {match.venue && <span>Venue: {match.venue}</span>}
                {match.referees && match.referees.length > 0 && (
                  <span>Referee: {match.referees[0].name}</span>
                )}
              </div>
            )}
          </div>

          {/* Segmented Modal Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {(
                [
                  { id: 'overview', label: 'Overview & H2H', icon: Activity },
                  { id: 'stats', label: 'Stats & Events', icon: BarChart3 },
                  { id: 'lineups', label: 'Lineups', icon: Users },
                  { id: 'predictions', label: 'Predictions', icon: TrendingUp },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab !== 'overview' && (
              <div className="flex items-center justify-between sm:justify-end gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
                {quota && quota.remaining !== null && quota.limit !== null ? (
                  <span>
                    Quota {quota.remaining}/{quota.limit}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleCheckQuota}
                    className="hover:text-slate-700 underline underline-offset-2 cursor-pointer"
                  >
                    Check quota
                  </button>
                )}
                {apiSportsFixtureId && (
                  <button
                    type="button"
                    onClick={handleRefreshActiveTab}
                    aria-label="Refresh API-Football tab"
                    className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
                    title="Refresh data"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        statsLoading || lineupsLoading || predictionsLoading ? 'animate-spin' : ''
                      }`}
                    />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* TAB 1: Overview & H2H */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {match.goals && match.goals.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Goal Timeline</h3>
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {match.goals.map((g, i) => (
                      <div key={i} className="px-4 py-2.5 flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono tabular-nums font-semibold text-[#4568DC] w-10 shrink-0">
                            {g.minute ? `${g.minute}'` : '-'}
                            {g.injuryTime ? `+${g.injuryTime}` : ''}
                          </span>
                          <span className="font-medium text-slate-900 truncate">
                            {g.scorer?.name || 'Goal'}
                          </span>
                          {g.assist?.name && (
                            <span className="text-slate-400 truncate hidden sm:inline">
                              ({g.assist.name})
                            </span>
                          )}
                        </div>
                        <span className="text-slate-500 shrink-0">{g.team?.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-slate-900 mb-3">Head-to-Head History</h3>

                {loading && (
                  <div className="space-y-2 animate-pulse">
                    <div className="h-16 bg-slate-100 rounded-xl" />
                    <div className="h-24 bg-slate-100 rounded-xl" />
                  </div>
                )}

                {!loading && error && (
                  <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4">
                    {error}
                  </p>
                )}

                {!loading && h2h?.aggregates && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-3 text-center bg-slate-50 border border-slate-200/80 rounded-xl p-4">
                      <div>
                        <div className="text-xs text-slate-500 truncate">
                          {h2h.aggregates.homeTeam.name} Wins
                        </div>
                        <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                          {h2h.aggregates.homeTeam.wins}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">Draws</div>
                        <div className="text-xl font-semibold font-mono tabular-nums text-slate-700 mt-1">
                          {h2h.aggregates.homeTeam.draws}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500 truncate">
                          {h2h.aggregates.awayTeam.name} Wins
                        </div>
                        <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                          {h2h.aggregates.awayTeam.wins}
                        </div>
                      </div>
                    </div>

                    {h2h.matches.length > 0 && (
                      <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                        {h2h.matches.slice(0, 6).map((prev) => (
                          <div
                            key={prev.id}
                            className="px-3 sm:px-4 py-2.5 grid grid-cols-[68px_1fr_68px] sm:grid-cols-[88px_1fr_88px] items-center gap-2 sm:gap-3 text-xs"
                          >
                            <span className="text-slate-400 font-mono tabular-nums truncate">
                              {formatMatchDate(prev.utcDate)}
                            </span>
                            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 min-w-0">
                              <span className="truncate text-right font-medium text-slate-700">
                                {prev.homeTeam.shortName || prev.homeTeam.name}
                              </span>
                              <span className="font-mono tabular-nums font-semibold text-slate-900 px-2 py-0.5 bg-slate-100 rounded text-center min-w-[50px] shrink-0">
                                {prev.score.fullTime?.home ?? '-'} - {prev.score.fullTime?.away ?? '-'}
                              </span>
                              <span className="truncate font-medium text-slate-700">
                                {prev.awayTeam.shortName || prev.awayTeam.name}
                              </span>
                            </div>
                            <span className="text-slate-400 font-mono text-right truncate">
                              {prev.competition?.code || ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {!loading && !error && !h2h?.aggregates && (
                  <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4">
                    No previous head-to-head meetings recorded for this pairing.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Stats & Events (API-Football) */}
          {activeTab === 'stats' && (
            <div className="space-y-6">
              {statsLoading && (
                <div className="space-y-3 animate-pulse">
                  <div className="h-44 bg-slate-100 rounded-xl" />
                  <div className="h-32 bg-slate-100 rounded-xl" />
                </div>
              )}

              {!statsLoading && renderApiSportsNotice()}

              {!statsLoading && !apiSportsError && apiSportsFixtureId !== null && statsData && (
                <>
                  {mergedStatRows.length === 0 && statsData.events.length === 0 ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center">
                      <p className="text-sm font-medium text-slate-900">Match statistics not available yet</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Team statistics and match events populate once the match kicks off.
                      </p>
                    </div>
                  ) : (
                    <>
                      {mergedStatRows.length > 0 && (
                        <div>
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-3">
                            <span>{statsData.statistics[0]?.team.name || match.homeTeam.name}</span>
                            <span className="text-slate-400 font-normal">Team Comparison</span>
                            <span>{statsData.statistics[1]?.team.name || match.awayTeam.name}</span>
                          </div>

                          <div className="border border-slate-200 rounded-xl p-4 space-y-3.5">
                            {mergedStatRows.map((row) => {
                              const total = row.homeNum + row.awayNum;
                              const homePct = total > 0 ? (row.homeNum / total) * 100 : 50;
                              const awayPct = total > 0 ? (row.awayNum / total) * 100 : 50;
                              return (
                                <div key={row.label} className="space-y-1.5">
                                  <div className="grid grid-cols-[1fr_auto_1fr] items-center text-xs">
                                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                                      {row.homeRaw}
                                    </span>
                                    <span className="text-slate-500 px-3 text-center">{row.label}</span>
                                    <span className="font-mono tabular-nums font-semibold text-slate-900 text-right">
                                      {row.awayRaw}
                                    </span>
                                  </div>
                                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden flex gap-0.5">
                                    <div
                                      className="h-full bg-[#4568DC] rounded-l-full transition-all"
                                      style={{ width: `${homePct}%` }}
                                    />
                                    <div
                                      className="h-full bg-[#0EA5E9] rounded-r-full transition-all"
                                      style={{ width: `${awayPct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {statsData.events.length > 0 && (
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900 mb-3">Match Events</h3>
                          <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                            {statsData.events.map((ev, idx) => {
                              const badge = formatEventCategory(ev);
                              return (
                                <div
                                  key={`${ev.time.elapsed}-${idx}`}
                                  className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span className="font-mono tabular-nums font-semibold text-slate-700 w-11 shrink-0">
                                      {ev.time.elapsed ?? '-'}&apos;
                                      {ev.time.extra ? `+${ev.time.extra}` : ''}
                                    </span>
                                    <span className={`font-semibold w-20 shrink-0 ${badge.colorClass}`}>
                                      {badge.label}
                                    </span>
                                    <div className="min-w-0">
                                      <span className="font-medium text-slate-900 truncate block">
                                        {ev.player?.name || ev.detail}
                                      </span>
                                      {ev.assist?.name && (
                                        <span className="text-[11px] text-slate-400 truncate block">
                                          {ev.type.toLowerCase() === 'subst' ? 'For: ' : 'Assist: '}
                                          {ev.assist.name}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <span className="text-slate-500 text-right shrink-0 truncate max-w-[120px]">
                                    {ev.team.name}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 3: Lineups (API-Football) */}
          {activeTab === 'lineups' && (
            <div className="space-y-4">
              {lineupsLoading && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-pulse">
                  <div className="h-64 bg-slate-100 rounded-xl" />
                  <div className="h-64 bg-slate-100 rounded-xl" />
                </div>
              )}

              {!lineupsLoading && renderApiSportsNotice()}

              {!lineupsLoading && !apiSportsError && apiSportsFixtureId !== null && lineupsData && (
                <>
                  {lineupsData.length === 0 ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center">
                      <p className="text-sm font-medium text-slate-900">Lineups not published yet</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Official starting XI and substitutes typically appear 45–60 minutes before kickoff.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {lineupsData.map((teamLineup) => (
                        <div
                          key={teamLineup.team.id}
                          className="border border-slate-200 rounded-xl overflow-hidden bg-white"
                        >
                          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 truncate">
                                {teamLineup.team.name}
                              </div>
                              {teamLineup.coach?.name && (
                                <div className="text-[11px] text-slate-500 truncate">
                                  Coach: {teamLineup.coach.name}
                                </div>
                              )}
                            </div>
                            {teamLineup.formation && (
                              <span className="font-mono tabular-nums text-xs font-semibold text-[#4568DC] shrink-0">
                                {teamLineup.formation}
                              </span>
                            )}
                          </div>

                          <div className="p-4 space-y-4">
                            <div>
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                                Starting XI
                              </div>
                              <div className="divide-y divide-slate-100">
                                {teamLineup.startXI.map((entry) => (
                                  <div
                                    key={entry.player.id}
                                    className="py-1.5 flex items-center justify-between gap-2 text-xs"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="font-mono tabular-nums text-slate-400 w-5 text-right shrink-0">
                                        {entry.player.number ?? '-'}
                                      </span>
                                      <span className="font-medium text-slate-800 truncate">
                                        {entry.player.name}
                                      </span>
                                    </div>
                                    <span className="font-mono text-[11px] text-slate-400 shrink-0">
                                      {entry.player.pos || ''}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {teamLineup.substitutes.length > 0 && (
                              <div>
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                                  Substitutes
                                </div>
                                <div className="divide-y divide-slate-100">
                                  {teamLineup.substitutes.map((entry) => (
                                    <div
                                      key={entry.player.id}
                                      className="py-1.5 flex items-center justify-between gap-2 text-xs"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span className="font-mono tabular-nums text-slate-400 w-5 text-right shrink-0">
                                          {entry.player.number ?? '-'}
                                        </span>
                                        <span className="text-slate-600 truncate">
                                          {entry.player.name}
                                        </span>
                                      </div>
                                      <span className="font-mono text-[11px] text-slate-400 shrink-0">
                                        {entry.player.pos || ''}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 4: Predictions (API-Football) */}
          {activeTab === 'predictions' && (
            <div className="space-y-5">
              {predictionsLoading && (
                <div className="space-y-3 animate-pulse">
                  <div className="h-28 bg-slate-100 rounded-xl" />
                  <div className="h-44 bg-slate-100 rounded-xl" />
                </div>
              )}

              {!predictionsLoading && renderApiSportsNotice()}

              {!predictionsLoading && !apiSportsError && apiSportsFixtureId !== null && (
                <>
                  {!predictionData?.predictions ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center">
                      <p className="text-sm font-medium text-slate-900">No prediction model available</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Pre-match probability forecasts are unavailable for this fixture.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Win / Draw / Loss Probability Bar */}
                      {predictionData.predictions.percent && (
                        <div className="border border-slate-200 rounded-xl p-5 space-y-3">
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                            <span className="truncate max-w-[38%]">
                              {match.homeTeam.shortName || match.homeTeam.name}
                            </span>
                            <span className="text-slate-400 font-normal">Draw</span>
                            <span className="truncate max-w-[38%] text-right">
                              {match.awayTeam.shortName || match.awayTeam.name}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 text-center font-mono tabular-nums text-base sm:text-lg font-semibold">
                            <span className="text-left text-[#4568DC]">
                              {predictionData.predictions.percent.home || '0%'}
                            </span>
                            <span className="text-slate-600">
                              {predictionData.predictions.percent.draw || '0%'}
                            </span>
                            <span className="text-right text-[#0EA5E9]">
                              {predictionData.predictions.percent.away || '0%'}
                            </span>
                          </div>

                          <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100">
                            <div
                              className="bg-[#4568DC] h-full"
                              style={{
                                width: `${parseStatNumeric(predictionData.predictions.percent.home || 0)}%`,
                              }}
                            />
                            <div
                              className="bg-slate-300 h-full"
                              style={{
                                width: `${parseStatNumeric(predictionData.predictions.percent.draw || 0)}%`,
                              }}
                            />
                            <div
                              className="bg-[#0EA5E9] h-full"
                              style={{
                                width: `${parseStatNumeric(predictionData.predictions.percent.away || 0)}%`,
                              }}
                            />
                          </div>

                          {(predictionData.predictions.advice || predictionData.predictions.winner?.name) && (
                            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                              {predictionData.predictions.advice && (
                                <span className="text-slate-700">
                                  Outlook:{' '}
                                  <strong className="font-semibold text-slate-900">
                                    {predictionData.predictions.advice}
                                  </strong>
                                </span>
                              )}
                              {predictionData.predictions.under_over && (
                                <span className="font-mono text-slate-500">
                                  Total Goals O/U: {predictionData.predictions.under_over}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Comparison Metrics */}
                      {comparisonEntries.length > 0 && (
                        <div className="border border-slate-200 rounded-xl p-5 space-y-3.5">
                          <h3 className="text-sm font-semibold text-slate-900">Model Comparison</h3>
                          {comparisonEntries.map((item) => (
                            <div key={item.key} className="space-y-1.5">
                              <div className="grid grid-cols-[1fr_auto_1fr] items-center text-xs">
                                <span className="font-mono tabular-nums font-semibold text-slate-900">
                                  {item.homeLabel}
                                </span>
                                <span className="text-slate-500 px-3 text-center">{item.label}</span>
                                <span className="font-mono tabular-nums font-semibold text-slate-900 text-right">
                                  {item.awayLabel}
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden flex gap-0.5">
                                <div
                                  className="h-full bg-[#4568DC] rounded-l-full"
                                  style={{ width: `${item.homeVal}%` }}
                                />
                                <div
                                  className="h-full bg-[#0EA5E9] rounded-r-full"
                                  style={{ width: `${item.awayVal}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
