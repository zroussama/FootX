import { useMemo, useState } from 'react';
import { Bookmark, Search } from 'lucide-react';
import type { Competition, TeamDetail, TeamSummary } from '../types/football';
import { TeamCrest } from './TeamCrest';

interface TeamsViewProps {
  competition?: Competition;
  competitionCode: string;
  teams: TeamDetail[];
  loading: boolean;
  error: string | null;
  onSelectTeam: (teamId: number) => void;
  onToggleBookmarkTeam: (team: TeamSummary) => void;
  bookmarkedTeamIds: Set<number>;
  onRetry: () => void;
}

export function TeamsView({
  competition,
  competitionCode,
  teams,
  loading,
  error,
  onSelectTeam,
  onToggleBookmarkTeam,
  bookmarkedTeamIds,
  onRetry,
}: TeamsViewProps) {
  const [search, setSearch] = useState('');

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        (t.shortName || '').toLowerCase().includes(q) ||
        (t.venue || '').toLowerCase().includes(q)
    );
  }, [teams, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {competition?.emblem && <TeamCrest src={competition.emblem} name={competition.name} size="md" />}
          <div>
            <h1 className="text-lg sm:text-2xl font-semibold tracking-tight text-slate-900">
              {competition?.name || competitionCode} Clubs
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {teams.length} registered clubs · Click any club to inspect squad and fixtures
            </p>
          </div>
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search club or stadium..."
            aria-label="Search clubs"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4568DC]/20 focus:border-[#4568DC]"
          />
        </div>
      </div>

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 animate-pulse">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-36 bg-white border border-slate-200 rounded-xl" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center">
          <p className="text-sm font-medium text-slate-900">Unable to load clubs</p>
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

      {!loading && !error && filteredTeams.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center">
          <p className="text-sm font-medium text-slate-900">No matching clubs</p>
          <p className="text-xs text-slate-500 mt-1">Try clearing your search filter.</p>
        </div>
      )}

      {!loading && !error && filteredTeams.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredTeams.map((team) => {
            const bookmarked = bookmarkedTeamIds.has(team.id);
            return (
              <div
                key={team.id}
                className="bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectTeam(team.id)}
                    className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
                  >
                    <TeamCrest src={team.crest} name={team.name} size="lg" />
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-slate-900 group-hover:text-[#4568DC] truncate">
                        {team.shortName || team.name}
                      </h2>
                      <p className="text-xs text-slate-500 truncate">
                        {team.tla || team.area?.name || 'Club'}
                        {team.founded ? ` · Est. ${team.founded}` : ''}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onToggleBookmarkTeam({
                        id: team.id,
                        name: team.name,
                        shortName: team.shortName,
                        tla: team.tla,
                        crest: team.crest,
                      })
                    }
                    aria-label={bookmarked ? `Remove ${team.name} from saved` : `Save ${team.name}`}
                    className={`p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer ${
                      bookmarked
                        ? 'text-[#4568DC] bg-[#4568DC]/10'
                        : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Bookmark className="w-4 h-4" fill={bookmarked ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="truncate">{team.venue || 'Stadium listed in profile'}</span>
                  <button
                    type="button"
                    onClick={() => onSelectTeam(team.id)}
                    className="font-medium text-[#4568DC] hover:text-[#3552b8] shrink-0 cursor-pointer"
                  >
                    Squad
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
