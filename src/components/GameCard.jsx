import Countdown from './Countdown'
import TeamHelmet from './TeamHelmet'

function confAccent(conf) {
  return conf === 'SEC' ? 'bg-crimson' : 'bg-line'
}

function TeamButton({ team, conference, points, colors, rank, isPicked, isWinner, isLoser, locked, onClick }) {
  return (
    <button
      type="button"
      disabled={locked}
      onClick={onClick}
      className={`w-full sm:flex-1 min-w-0 flex items-center justify-between gap-2 rounded px-3 py-3 border text-left transition
        ${isPicked ? 'border-amber bg-amber/10' : 'border-line bg-panelLight hover:border-chalkDim/40'}
        ${isLoser ? 'opacity-50' : ''}
        ${locked && !isPicked ? 'cursor-default' : ''}
      `}
    >
      <span className="flex items-center gap-2 min-w-0">
        <TeamHelmet
          primary={colors?.primary_color || '#5C7085'}
          secondary={colors?.secondary_color || '#FFFFFF'}
          className="w-7 h-6 shrink-0"
        />
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${confAccent(conference)}`} />
        {rank != null && (
          <span className="font-mono text-[10px] font-bold text-amber bg-amber/15 rounded px-1 shrink-0">
            #{rank}
          </span>
        )}
        <span className={`truncate font-medium ${isWinner ? 'text-amber' : 'text-chalk'}`}>
          {team}
        </span>
      </span>
      {points != null && (
        <span className="font-mono tabular-nums text-sm text-chalkDim shrink-0">{points}</span>
      )}
    </button>
  )
}

export default function GameCard({ game, pick, onPick, teamColors = {}, rankings = {} }) {
  const locked = game.status !== 'scheduled' || new Date(game.start_date) <= new Date()
  const isFinal = game.status === 'final'
  const pickedTeam = pick?.picked_team ?? null

  const kickoff = new Date(game.start_date)
  const kickoffLabel = kickoff.toLocaleString('en-US', {
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })

  return (
    <div className="bg-panel border border-line rounded-md overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-4 pt-3 pb-1">
        <span className="font-mono text-xs text-chalkDim">{kickoffLabel}</span>
        {isFinal ? (
          <span className="font-mono text-xs text-amber tracking-wide">FINAL</span>
        ) : locked ? (
          <span className="font-mono text-xs text-crimson tracking-wide">LOCKED</span>
        ) : (
          <Countdown startDate={game.start_date} />
        )}
      </div>
      <div className="flex flex-col sm:flex-row gap-1 sm:gap-2 p-3">
        <TeamButton
          team={game.away_team}
          conference={game.away_conference}
          points={isFinal ? game.away_points : null}
          colors={teamColors[game.away_team]}
          rank={rankings[game.away_team]}
          isPicked={pickedTeam === game.away_team}
          isWinner={isFinal && game.winner === game.away_team}
          isLoser={isFinal && game.winner && game.winner !== game.away_team}
          locked={locked}
          onClick={() => onPick(game.id, game.away_team)}
        />
        <span className="self-center text-chalkDim/50 text-xs font-mono leading-none">@</span>
        <TeamButton
          team={game.home_team}
          conference={game.home_conference}
          points={isFinal ? game.home_points : null}
          colors={teamColors[game.home_team]}
          rank={rankings[game.home_team]}
          isPicked={pickedTeam === game.home_team}
          isWinner={isFinal && game.winner === game.home_team}
          isLoser={isFinal && game.winner && game.winner !== game.home_team}
          locked={locked}
          onClick={() => onPick(game.id, game.home_team)}
        />
      </div>
      {isFinal && pick && (
        <div
          className={`px-4 pb-3 text-xs font-mono ${
            pick.is_correct ? 'text-amber' : 'text-crimson'
          }`}
        >
          {pick.is_correct ? '✓ CORRECT PICK' : '✗ MISSED'}
        </div>
      )}
      {locked && !isFinal && !pickedTeam && (
        <div className="px-4 pb-3 text-xs font-mono text-chalkDim/70">NO PICK MADE</div>
      )}
    </div>
  )
}
