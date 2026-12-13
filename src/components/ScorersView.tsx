import { Award } from 'lucide-react';
import type { Competition, ScorerEntry } from '../types/football';
import { TeamCrest } from './TeamCrest';

interface ScorersViewProps {
  competition?: Competition;
  competitionCode: string;
  scorers: ScorerEntry[];
  loading: boolean;
  error: string | null;
  onSelectPlayer: (playerId: number) => void;
  onSelectTeam: (teamId: number) => void;
  onRetry: () => void;
}

export function ScorersView({
  competition,
  competitionCode,
  scorers,
  loading,
  error,
  onSelectPlayer,
  onSelectTeam,
  onRetry,
}: ScorersViewProps) {
  const leader = scorers[0];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        {competition?.emblem && <TeamCrest src={competition.emblem} name={competition.name} size="md" />}
        <div>
          <h1 className="text-lg sm:text-2xl font-semibold tracking-tight text-slate-900">
            {competition?.name || competitionCode} Top Scorers
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Official goalscoring leaders, assists, and conversion metrics
          </p>
        </div>
      </div>

      {loading && (
        <div className="space-y-4 animate-pulse">
          <div className="h-36 bg-white border border-slate-200 rounded-xl" />
          <div className="h-72 bg-white border border-slate-200 rounded-xl" />
        </div>
      )}

      {!loading && error && (
        <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center">
          <p className="text-sm font-medium text-slate-900">Unable to load top scorers</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#4568DC] rounded-lg hover:bg-[#3857c0] transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && scorers.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center">
          <p className="text-sm font-medium text-slate-900">No scorer statistics available</p>
          <p className="text-xs text-slate-500 mt-1">
            Goalscorer data will populate once goals are recorded in this competition.
          </p>
        </div>
      )}

      {!loading && !error && leader && (
        <>
          {/* Leader Spotlight Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center shrink-0">
                <Award className="w-7 h-7 text-amber-600" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-amber-700">
                  Competition Leader · {leader.team.name}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPlayer(leader.player.id)}
                  className="text-base sm:text-xl font-semibold text-slate-900 hover:text-[#4568DC] transition-colors text-left truncate block cursor-pointer"
                >
                  {leader.player.name}
                </button>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                  {leader.player.nationality && <span>{leader.player.nationality}</span>}
                  {leader.player.position && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{leader.player.position}</span>
                    </>
                  )}
                  {leader.playedMatches !== null && leader.playedMatches !== undefined && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{leader.playedMatches} matches</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-6 sm:gap-8 pt-4 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
              <div className="text-left sm:text-right">
                <div className="text-xs text-slate-500">Goals</div>
                <div className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-amber-600">
                  {leader.goals}
                </div>
              </div>
              <div className="text-left sm:text-right">
                <div className="text-xs text-slate-500">Assists</div>
                <div className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {leader.assists ?? '-'}
                </div>
              </div>
              <div className="text-left sm:text-right">
                <div className="text-xs text-slate-500">Penalties</div>
                <div className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {leader.penalties ?? '-'}
                </div>
              </div>
            </div>
          </div>

          {/* Ranked Scorers Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-slate-500 border-b border-slate-200 bg-slate-50/60">
                    <th className="py-3 pl-5 pr-2 text-left font-medium w-12">#</th>
                    <th className="py-3 px-2 text-left font-medium">Player</th>
                    <th className="py-3 px-2 text-left font-medium">Club</th>
                    <th className="py-3 px-2 text-right font-medium w-20 hidden sm:table-cell">Matches</th>
                    <th className="py-3 px-2 text-right font-medium w-20">Assists</th>
                    <th className="py-3 px-2 text-right font-medium w-20 hidden sm:table-cell">Pen</th>
                    <th className="py-3 pl-2 pr-5 text-right font-semibold text-slate-700 w-20">Goals</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scorers.map((entry, idx) => (
                    <tr key={entry.player.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 pl-5 pr-2 font-mono tabular-nums text-xs font-semibold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-2">
                        <button
                          type="button"
                          onClick={() => onSelectPlayer(entry.player.id)}
                          className="text-left group cursor-pointer"
                        >
                          <div className="font-medium text-slate-900 group-hover:text-[#4568DC] transition-colors">
                            {entry.player.name}
                          </div>
                          {entry.player.nationality && (
                            <div className="text-xs text-slate-400">{entry.player.nationality}</div>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-2">
                        <button
                          type="button"
                          onClick={() => onSelectTeam(entry.team.id)}
                          className="inline-flex items-center gap-2 text-left hover:text-[#4568DC] transition-colors cursor-pointer"
                        >
                          <TeamCrest src={entry.team.crest} name={entry.team.name} size="xs" />
                          <span className="text-slate-700 truncate max-w-[140px] sm:max-w-none">
                            {entry.team.shortName || entry.team.name}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-600 hidden sm:table-cell">
                        {entry.playedMatches ?? '-'}
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-600">
                        {entry.assists ?? '-'}
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-600 hidden sm:table-cell">
                        {entry.penalties ?? '-'}
                      </td>
                      <td className="py-3 pl-2 pr-5 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {entry.goals}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
