import { Bookmark, Trash2 } from 'lucide-react';
import type { MatchItem, SavedBookmarks, TeamSummary } from '../types/football';
import { formatMatchDate, formatMatchTime, getMatchStatusLabel } from '../lib/competitions';
import { TeamCrest } from './TeamCrest';

interface BookmarksViewProps {
  bookmarks: SavedBookmarks;
  onSelectMatch: (match: MatchItem) => void;
  onSelectTeam: (teamId: number) => void;
  onSelectPlayer: (playerId: number) => void;
  onToggleBookmarkMatch: (match: MatchItem) => void;
  onToggleBookmarkTeam: (team: TeamSummary) => void;
  onRemovePlayerBookmark: (playerId: number) => void;
  onNavigateMatches: () => void;
}

export function BookmarksView({
  bookmarks,
  onSelectMatch,
  onSelectTeam,
  onSelectPlayer,
  onToggleBookmarkMatch,
  onToggleBookmarkTeam,
  onRemovePlayerBookmark,
  onNavigateMatches,
}: BookmarksViewProps) {
  const totalCount = bookmarks.matches.length + bookmarks.teams.length + bookmarks.players.length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-lg sm:text-2xl font-semibold tracking-tight text-slate-900">Saved Watchlist</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Bookmarked fixtures, clubs, and players stored in this browser ({totalCount} total)
        </p>
      </div>

      {totalCount === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-16 px-6 text-center">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-500">
            <Bookmark className="w-5 h-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">Your watchlist is empty</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Click the bookmark icon on any fixture, club, or player profile to keep quick shortcuts here.
          </p>
          <button
            type="button"
            onClick={onNavigateMatches}
            className="mt-5 px-4 py-2 text-xs font-medium text-white bg-[#4568DC] rounded-lg hover:bg-[#3857c0] transition-colors cursor-pointer"
          >
            Browse Matches
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Saved Matches */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
              Saved Fixtures ({bookmarks.matches.length})
            </h2>

            {bookmarks.matches.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No saved fixtures yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 mt-2">
                {bookmarks.matches.map((match) => {
                  const hasScore =
                    match.score.fullTime?.home !== null && match.score.fullTime?.home !== undefined;
                  return (
                    <div key={match.id} className="py-3 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectMatch(match)}
                        className="flex-1 min-w-0 text-left hover:bg-slate-50 p-2 -m-2 rounded-lg transition-colors cursor-pointer"
                      >
                        <div className="text-[11px] text-slate-500 mb-1.5">
                          {match.competition?.name || 'Fixture'} · {formatMatchDate(match.utcDate)} ·{' '}
                          {getMatchStatusLabel(match)}
                        </div>
                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3 text-xs sm:text-sm font-medium text-slate-900">
                          <span className="flex items-center justify-end gap-1.5 min-w-0">
                            <span className="truncate text-right">
                              {match.homeTeam.shortName || match.homeTeam.name}
                            </span>
                            <TeamCrest src={match.homeTeam.crest} name={match.homeTeam.name} size="xs" />
                          </span>
                          <span className="font-mono tabular-nums text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-center min-w-[54px] shrink-0">
                            {hasScore
                              ? `${match.score.fullTime?.home} - ${match.score.fullTime?.away}`
                              : formatMatchTime(match.utcDate)}
                          </span>
                          <span className="flex items-center justify-start gap-1.5 min-w-0">
                            <TeamCrest src={match.awayTeam.crest} name={match.awayTeam.name} size="xs" />
                            <span className="truncate">
                              {match.awayTeam.shortName || match.awayTeam.name}
                            </span>
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleBookmarkMatch(match)}
                        aria-label="Remove saved match"
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Saved Clubs & Players */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
                Saved Clubs ({bookmarks.teams.length})
              </h2>
              {bookmarks.teams.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No saved clubs yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 mt-2">
                  {bookmarks.teams.map((team) => (
                    <div key={team.id} className="py-2.5 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectTeam(team.id)}
                        className="flex items-center gap-2.5 min-w-0 text-left hover:text-[#4568DC] transition-colors cursor-pointer"
                      >
                        <TeamCrest src={team.crest} name={team.name} size="sm" />
                        <span className="text-sm font-medium text-slate-900 truncate">{team.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBookmarkTeam(team)}
                        aria-label={`Remove ${team.name}`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
                Saved Players ({bookmarks.players.length})
              </h2>
              {bookmarks.players.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No saved players yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 mt-2">
                  {bookmarks.players.map((player) => (
                    <div key={player.id} className="py-2.5 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectPlayer(player.id)}
                        className="flex items-center gap-2.5 min-w-0 text-left hover:text-[#4568DC] transition-colors cursor-pointer"
                      >
                        <TeamCrest
                          src={player.teamCrest}
                          name={player.teamName || player.name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">{player.name}</div>
                          <div className="text-xs text-slate-500 truncate">
                            {[player.position, player.teamName].filter(Boolean).join(' · ') || 'Player'}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemovePlayerBookmark(player.id)}
                        aria-label={`Remove ${player.name}`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
