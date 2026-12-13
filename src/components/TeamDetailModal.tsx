import { useEffect, useState } from 'react';
import { Bookmark, ExternalLink, X } from 'lucide-react';
import type { MatchItem, TeamDetail, TeamSummary } from '../types/football';
import { getTeamDetail, getTeamMatches } from '../lib/api';
import { formatMatchDate, formatMatchTime, getMatchStatusLabel, sanitizeSafeUrl } from '../lib/competitions';
import { TeamCrest } from './TeamCrest';

interface TeamDetailModalProps {
  teamId: number;
  isBookmarked: boolean;
  onToggleBookmark: (team: TeamSummary) => void;
  onSelectPlayer: (playerId: number) => void;
  onSelectMatch: (match: MatchItem) => void;
  onClose: () => void;
}

export function TeamDetailModal({
  teamId,
  isBookmarked,
  onToggleBookmark,
  onSelectPlayer,
  onSelectMatch,
  onClose,
}: TeamDetailModalProps) {
  const [team, setTeam] = useState<TeamDetail | null>(null);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [tab, setTab] = useState<'fixtures' | 'squad'>('fixtures');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    Promise.all([
      getTeamDetail(teamId, controller.signal),
      getTeamMatches(teamId, { limit: 15 }, controller.signal),
    ])
      .then(([teamRes, matchesRes]) => {
        if (controller.signal.aborted) return;
        setTeam(teamRes);
        setMatches(matchesRes.matches || []);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to load team profile.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [teamId]);

  const safeWebsite = sanitizeSafeUrl(team?.website);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Club profile"
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[88vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-100 px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {team && <TeamCrest src={team.crest} name={team.name} size="sm" />}
            <div className="min-w-0">
              <div className="text-base font-semibold text-slate-900 truncate">
                {team ? team.name : 'Club Profile'}
              </div>
              {team && (
                <div className="text-xs text-slate-500 truncate">
                  {[team.area?.name, team.venue, team.founded ? `Est. ${team.founded}` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {team && (
              <button
                type="button"
                onClick={() =>
                  onToggleBookmark({
                    id: team.id,
                    name: team.name,
                    shortName: team.shortName,
                    tla: team.tla,
                    crest: team.crest,
                  })
                }
                aria-label={isBookmarked ? 'Remove club bookmark' : 'Save club'}
                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                  isBookmarked
                    ? 'border-[#4568DC]/30 bg-[#4568DC]/10 text-[#4568DC]'
                    : 'border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close club profile"
              className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {loading && (
            <div className="space-y-4 animate-pulse">
              <div className="h-24 bg-slate-100 rounded-xl" />
              <div className="h-64 bg-slate-100 rounded-xl" />
            </div>
          )}

          {!loading && error && (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-900">Unable to load club</p>
              <p className="text-xs text-slate-500 mt-1">{error}</p>
            </div>
          )}

          {!loading && !error && team && (
            <>
              {/* Club Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-xs">
                <div>
                  <div className="text-slate-500">Head Coach</div>
                  <div className="font-semibold text-slate-900 mt-1 truncate">
                    {team.coach?.name || 'Not listed'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Club Colors</div>
                  <div className="font-semibold text-slate-900 mt-1 truncate">
                    {team.clubColors || '-'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Squad Size</div>
                  <div className="font-semibold font-mono tabular-nums text-slate-900 mt-1">
                    {team.squad?.length ?? 0} players
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Official Site</div>
                  {safeWebsite ? (
                    <a
                      href={safeWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#4568DC] hover:underline mt-1"
                    >
                      Visit <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <div className="font-semibold text-slate-900 mt-1">-</div>
                  )}
                </div>
              </div>

              {/* Section Tabs */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => setTab('fixtures')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    tab === 'fixtures'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Fixtures &amp; Results ({matches.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('squad')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    tab === 'squad'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Squad Roster ({team.squad?.length ?? 0})
                </button>
              </div>

              {tab === 'fixtures' ? (
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {matches.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">No recent or scheduled fixtures.</p>
                  ) : (
                    matches.map((m) => {
                      const hasScore =
                        m.score.fullTime?.home !== null && m.score.fullTime?.home !== undefined;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectMatch(m);
                          }}
                          className="w-full px-3 sm:px-4 py-3 grid grid-cols-[68px_1fr_44px] sm:grid-cols-[88px_1fr_52px] items-center gap-2 sm:gap-3 hover:bg-slate-50 transition-colors text-left cursor-pointer"
                        >
                          <div className="text-[11px] sm:text-xs text-slate-500 min-w-0">
                            <div className="truncate">{formatMatchDate(m.utcDate)}</div>
                            <div className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                              {m.competition?.code || ''}
                            </div>
                          </div>
                          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 min-w-0 text-xs sm:text-sm">
                            <span className="truncate text-right font-medium text-slate-800">
                              {m.homeTeam.shortName || m.homeTeam.name}
                            </span>
                            <span className="font-mono tabular-nums font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-900 text-center min-w-[52px] shrink-0">
                              {hasScore
                                ? `${m.score.fullTime?.home} - ${m.score.fullTime?.away}`
                                : formatMatchTime(m.utcDate)}
                            </span>
                            <span className="truncate font-medium text-slate-800">
                              {m.awayTeam.shortName || m.awayTeam.name}
                            </span>
                          </div>
                          <span className="text-[11px] sm:text-xs font-mono tabular-nums text-slate-500 text-right shrink-0">
                            {getMatchStatusLabel(m)}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {!team.squad || team.squad.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">Squad list unavailable.</p>
                  ) : (
                    team.squad.map((player) => (
                      <button
                        key={player.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectPlayer(player.id);
                        }}
                        className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors text-left cursor-pointer"
                      >
                        <div>
                          <div className="text-sm font-medium text-slate-900 hover:text-[#4568DC]">
                            {player.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {[player.position, player.nationality].filter(Boolean).join(' · ') || 'Squad Member'}
                          </div>
                        </div>
                        <span className="text-xs font-medium text-[#4568DC] shrink-0">View Stats</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
