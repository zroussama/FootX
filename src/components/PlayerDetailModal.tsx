import { useEffect, useMemo, useState } from 'react';
import { Bookmark, X } from 'lucide-react';
import type { PersonMatchesResponse } from '../types/football';
import { getPersonMatches } from '../lib/api';
import { formatMatchDate } from '../lib/competitions';
import { TeamCrest } from './TeamCrest';

interface PlayerDetailModalProps {
  playerId: number;
  isBookmarked: boolean;
  onToggleBookmark: (player: {
    id: number;
    name: string;
    position?: string | null;
    teamName?: string;
    teamCrest?: string | null;
  }) => void;
  onSelectTeam: (teamId: number) => void;
  onClose: () => void;
}

export function PlayerDetailModal({
  playerId,
  isBookmarked,
  onToggleBookmark,
  onSelectTeam,
  onClose,
}: PlayerDetailModalProps) {
  const [data, setData] = useState<PersonMatchesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    getPersonMatches(playerId, { limit: 15, status: 'FINISHED' }, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to load player statistics.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [playerId]);

  // Build real cumulative points trajectory from finished matches for the club
  const formSeries = useMemo(() => {
    if (!data?.matches || !data.person?.currentTeam?.id) return [];
    const teamId = data.person.currentTeam.id;
    const chronological = [...data.matches]
      .filter((m) => m.status === 'FINISHED')
      .sort((a, b) => new Date(a.utcDate).getTime() - new Date(b.utcDate).getTime());

    let cumulative = 0;
    return chronological.map((m) => {
      const isHome = m.homeTeam.id === teamId;
      let pts = 0;
      let outcome: 'W' | 'D' | 'L' = 'D';
      if (m.score.winner === 'DRAW') {
        pts = 1;
        outcome = 'D';
      } else if (
        (isHome && m.score.winner === 'HOME_TEAM') ||
        (!isHome && m.score.winner === 'AWAY_TEAM')
      ) {
        pts = 3;
        outcome = 'W';
      } else {
        pts = 0;
        outcome = 'L';
      }
      cumulative += pts;
      return {
        id: m.id,
        label: formatMatchDate(m.utcDate),
        cumulative,
        outcome,
      };
    });
  }, [data]);

  const chartPath = useMemo(() => {
    if (formSeries.length < 2) return null;
    const w = 520;
    const h = 130;
    const padX = 16;
    const padY = 16;
    const maxY = Math.max(...formSeries.map((p) => p.cumulative), 3);

    const coords = formSeries.map((pt, idx) => {
      const x = padX + (idx / (formSeries.length - 1)) * (w - padX * 2);
      const y = h - padY - (pt.cumulative / maxY) * (h - padY * 2);
      return { x, y, ...pt };
    });

    const line = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const area = `${line} L ${coords[coords.length - 1].x.toFixed(1)} ${(h - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(h - padY).toFixed(1)} Z`;

    return { w, h, coords, line, area };
  }, [formSeries]);

  const person = data?.person;
  const agg = data?.aggregations;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Player statistics"
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[88vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-100 px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-base font-semibold text-slate-900 truncate">
              {person ? person.name : 'Player Statistics'}
            </div>
            {person && (
              <div className="text-xs text-slate-500 truncate">
                {[person.position, person.nationality, person.dateOfBirth ? `Born ${person.dateOfBirth}` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {person && (
              <button
                type="button"
                onClick={() =>
                  onToggleBookmark({
                    id: person.id,
                    name: person.name,
                    position: person.position,
                    teamName: person.currentTeam?.name,
                    teamCrest: person.currentTeam?.crest,
                  })
                }
                aria-label={isBookmarked ? 'Remove player bookmark' : 'Save player'}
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
              aria-label="Close player statistics"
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
              <div className="h-40 bg-slate-100 rounded-xl" />
              <div className="h-48 bg-slate-100 rounded-xl" />
            </div>
          )}

          {!loading && error && (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-900">Unable to load player stats</p>
              <p className="text-xs text-slate-500 mt-1">{error}</p>
            </div>
          )}

          {!loading && !error && person && (
            <>
              {/* Current Club & Shirt */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  {person.currentTeam ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectTeam(person.currentTeam!.id);
                      }}
                      className="flex items-center gap-3 text-left group cursor-pointer"
                    >
                      <TeamCrest
                        src={person.currentTeam.crest}
                        name={person.currentTeam.name}
                        size="md"
                      />
                      <div>
                        <div className="text-xs text-slate-500">Current Club</div>
                        <div className="text-sm font-semibold text-slate-900 group-hover:text-[#4568DC]">
                          {person.currentTeam.name}
                        </div>
                      </div>
                    </button>
                  ) : (
                    <div className="text-sm text-slate-600">Free Agent / Unlisted</div>
                  )}
                </div>

                {person.shirtNumber !== null && person.shirtNumber !== undefined && (
                  <div className="text-right shrink-0">
                    <div className="text-xs text-slate-500">Shirt</div>
                    <div className="text-2xl font-semibold font-mono tabular-nums text-[#4568DC]">
                      #{person.shirtNumber}
                    </div>
                  </div>
                )}
              </div>

              {/* Aggregated Stats Strip (only real API fields) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Matches</div>
                  <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                    {agg?.matchesOnPitch ?? data.matches.length}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Goals</div>
                  <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                    {agg?.goals ?? '-'}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Assists</div>
                  <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                    {agg?.assists ?? '-'}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Minutes</div>
                  <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                    {agg?.minutesPlayed ?? '-'}
                  </div>
                </div>
              </div>

              {/* Team Points Trajectory Over Player's Recent Matches */}
              {chartPath && (
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Recent Results Trajectory
                    </h3>
                    <span className="text-xs text-slate-500">
                      Cumulative points across last {formSeries.length} matches
                    </span>
                  </div>
                  <svg
                    viewBox={`0 0 ${chartPath.w} ${chartPath.h}`}
                    className="w-full h-32 overflow-visible"
                    role="img"
                    aria-label="Recent match points trajectory chart"
                  >
                    <defs>
                      <linearGradient id="pitchlineAmber" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.24" />
                        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    <path d={chartPath.area} fill="url(#pitchlineAmber)" />
                    <path d={chartPath.line} fill="none" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    {chartPath.coords.map((pt) => (
                      <circle
                        key={pt.id}
                        cx={pt.x}
                        cy={pt.y}
                        r="3.5"
                        fill="#FFFFFF"
                        stroke="#D97706"
                        strokeWidth="2"
                      />
                    ))}
                  </svg>
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mt-1">
                    <span>{formSeries[0]?.label}</span>
                    <span>{formSeries[formSeries.length - 1]?.label}</span>
                  </div>
                </div>
              )}

              {/* Recent Match Log */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Recent Matches ({data.matches.length})
                </h3>
                {data.matches.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4">
                    No finished matches returned for this player.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {data.matches.map((m) => (
                      <div
                        key={m.id}
                        className="px-3 sm:px-4 py-2.5 grid grid-cols-[68px_1fr_36px] sm:grid-cols-[88px_1fr_48px] items-center gap-2 sm:gap-3 text-xs"
                      >
                        <span className="text-slate-400 font-mono tabular-nums truncate">
                          {formatMatchDate(m.utcDate)}
                        </span>
                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 min-w-0">
                          <span className="truncate text-right font-medium text-slate-700">
                            {m.homeTeam.shortName || m.homeTeam.name}
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-slate-900 px-2 py-0.5 bg-slate-100 rounded text-center min-w-[50px] shrink-0">
                            {m.score.fullTime?.home ?? '-'} - {m.score.fullTime?.away ?? '-'}
                          </span>
                          <span className="truncate font-medium text-slate-700">
                            {m.awayTeam.shortName || m.awayTeam.name}
                          </span>
                        </div>
                        <span className="text-slate-400 font-mono text-right truncate">
                          {m.competition?.code || ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
