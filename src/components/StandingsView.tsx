import { useMemo, useState } from 'react';
import type { Competition, StandingGroup } from '../types/football';
import { formatStageName } from '../lib/competitions';
import { TeamCrest } from './TeamCrest';

interface StandingsViewProps {
  competition?: Competition;
  competitionCode: string;
  standings: StandingGroup[];
  loading: boolean;
  error: string | null;
  onSelectTeam: (teamId: number) => void;
  onRetry: () => void;
}

export function StandingsView({
  competition,
  competitionCode,
  standings,
  loading,
  error,
  onSelectTeam,
  onRetry,
}: StandingsViewProps) {
  const [tableType, setTableType] = useState<'TOTAL' | 'HOME' | 'AWAY'>('TOTAL');

  const availableTypes = useMemo(() => {
    const types = new Set(standings.map((s) => s.type));
    return ['TOTAL', 'HOME', 'AWAY'].filter((t) => types.has(t)) as Array<'TOTAL' | 'HOME' | 'AWAY'>;
  }, [standings]);

  const activeGroups = useMemo(() => {
    const filtered = standings.filter((s) => s.type === tableType);
    if (filtered.length > 0) return filtered;
    return standings;
  }, [standings, tableType]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {competition?.emblem && (
            <TeamCrest src={competition.emblem} name={competition.name} size="md" />
          )}
          <div>
            <h1 className="text-lg sm:text-2xl font-semibold tracking-tight text-slate-900">
              {competition?.name || competitionCode} Standings
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {competition?.currentSeason?.currentMatchday
                ? `Season ${competition.currentSeason.startDate.slice(0, 4)}/${competition.currentSeason.endDate.slice(2, 4)} · Matchday ${competition.currentSeason.currentMatchday}`
                : 'Official competition league table'}
            </p>
          </div>
        </div>

        {availableTypes.length > 1 && (
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200/70 self-start">
            {availableTypes.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setTableType(type)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  tableType === type
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {type === 'TOTAL' ? 'Overall' : type === 'HOME' ? 'Home' : 'Away'}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 animate-pulse">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="h-9 bg-slate-100 rounded" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center">
          <p className="text-sm font-medium text-slate-900">Unable to load standings</p>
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

      {!loading && !error && activeGroups.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center">
          <p className="text-sm font-medium text-slate-900">No standings published yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Standings will appear once the competition season begins.
          </p>
        </div>
      )}

      {!loading &&
        !error &&
        activeGroups.map((group, idx) => {
          const tableSize = group.table.length;
          return (
            <div key={`${group.stage}-${group.group || idx}`} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {(group.group || activeGroups.length > 1) && (
                <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-800">
                    {group.group ? formatStageName(group.group) : formatStageName(group.stage)}
                  </h2>
                  <span className="text-xs text-slate-500">{tableSize} clubs</span>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-slate-500 border-b border-slate-200 bg-slate-50/50">
                      <th className="py-3 pl-5 pr-2 text-left font-medium w-12">Pos</th>
                      <th className="py-3 px-2 text-left font-medium">Club</th>
                      <th className="py-3 px-2 text-right font-medium w-12">MP</th>
                      <th className="py-3 px-2 text-right font-medium w-12">W</th>
                      <th className="py-3 px-2 text-right font-medium w-12">D</th>
                      <th className="py-3 px-2 text-right font-medium w-12">L</th>
                      <th className="py-3 px-2 text-right font-medium w-12 hidden sm:table-cell">GF</th>
                      <th className="py-3 px-2 text-right font-medium w-12 hidden sm:table-cell">GA</th>
                      <th className="py-3 px-2 text-right font-medium w-14">GD</th>
                      <th className="py-3 px-3 text-right font-semibold text-slate-700 w-14">Pts</th>
                      <th className="py-3 pl-2 pr-5 text-right font-medium hidden md:table-cell w-32">Form</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {group.table.map((row) => {
                      const isTopZone = row.position <= 4;
                      const isEuropaZone = row.position === 5 || row.position === 6;
                      const isRelegation = tableSize >= 15 && row.position > tableSize - 3;

                      const formTokens = row.form ? row.form.split(',').slice(-5) : [];

                      return (
                        <tr key={row.team.id} className="hover:bg-slate-50/90 transition-colors">
                          <td className="py-2.5 pl-5 pr-2 font-mono tabular-nums text-xs font-semibold">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  isTopZone
                                    ? 'bg-[#0EA5E9]'
                                    : isEuropaZone
                                      ? 'bg-amber-500'
                                      : isRelegation
                                        ? 'bg-rose-500'
                                        : 'bg-transparent'
                                }`}
                                aria-hidden="true"
                              />
                              <span className="text-slate-700">{row.position}</span>
                            </span>
                          </td>
                          <td className="py-2.5 px-2">
                            <button
                              type="button"
                              onClick={() => onSelectTeam(row.team.id)}
                              className="flex items-center gap-2.5 text-left hover:text-[#4568DC] transition-colors cursor-pointer"
                            >
                              <TeamCrest src={row.team.crest} name={row.team.name} size="xs" />
                              <span className="font-medium text-slate-900 truncate max-w-[160px] sm:max-w-none">
                                {row.team.name}
                              </span>
                            </button>
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                            {row.playedGames}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">{row.won}</td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">{row.draw}</td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">{row.lost}</td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-500 hidden sm:table-cell">
                            {row.goalsFor}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-500 hidden sm:table-cell">
                            {row.goalsAgainst}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                            {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {row.points}
                          </td>
                          <td className="py-2.5 pl-2 pr-5 hidden md:table-cell">
                            <div className="flex items-center justify-end gap-1 font-mono text-[11px] font-semibold">
                              {formTokens.length === 0 ? (
                                <span className="text-slate-300">-</span>
                              ) : (
                                formTokens.map((res, i) => (
                                  <span
                                    key={i}
                                    className={`w-5 h-5 rounded flex items-center justify-center ${
                                      res === 'W'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : res === 'D'
                                          ? 'bg-slate-100 text-slate-600'
                                          : 'bg-rose-50 text-rose-700'
                                    }`}
                                  >
                                    {res}
                                  </span>
                                ))
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center gap-6 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#0EA5E9]" aria-hidden="true" />
                  <span>Top 4 · Champions League / Qualification</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
                  <span>5th–6th · Europa League</span>
                </div>
                {tableSize >= 15 && (
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden="true" />
                    <span>Bottom 3 · Relegation Zone</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
    </div>
  );
}
