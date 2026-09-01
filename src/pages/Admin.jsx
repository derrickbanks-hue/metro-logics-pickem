import { useEffect, useState } from 'react'
import { supabase, SEASON } from '../lib/supabaseClient'

export default function Admin() {
  const [weeks, setWeeks] = useState([])
  const [selectedWeek, setSelectedWeek] = useState(null)
  const [games, setGames] = useState([])
  const [pickStatuses, setPickStatuses] = useState([])
  const [loading, setLoading] = useState(true)
  const [sendState, setSendState] = useState('idle') // idle | sending | done | error
  const [sendResult, setSendResult] = useState(null)
  const [reminderState, setReminderState] = useState('idle') // idle | sending | done | error
  const [reminderResult, setReminderResult] = useState(null)

  useEffect(() => {
    async function load() {
      const { data: gameRows } = await supabase
        .from('pickem_games')
        .select('week')
        .eq('season', SEASON)
        .order('week', { ascending: true })
      const weekList = [...new Set((gameRows ?? []).map((g) => g.week))]
      setWeeks(weekList)
      setSelectedWeek(weekList[weekList.length - 1] ?? null)
      setLoading(false)
    }
    load()
  }, [])

  useEffect(() => {
    if (!selectedWeek) return
    async function loadWeek() {
      const { data: gameRows } = await supabase
        .from('pickem_games')
        .select('*')
        .eq('season', SEASON)
        .eq('week', selectedWeek)
        .order('start_date', { ascending: true })
      setGames(gameRows ?? [])

      // Pick status: relies on the admin-only RLS policy that allows
      // seeing everyone's picks regardless of whether the game has
      // started, so this works for upcoming weeks too, not just past ones.
      const gameIds = (gameRows ?? []).map((g) => g.id)
      const [{ data: allPicks }, { data: profiles }] = await Promise.all([
        gameIds.length
          ? supabase.from('pickem_picks').select('user_id, game_id').in('game_id', gameIds)
          : Promise.resolve({ data: [] }),
        supabase.from('pickem_profiles').select('id, full_name, email').order('full_name', { ascending: true }),
      ])

      const pickedByUser = {}
      for (const p of allPicks ?? []) {
        if (!pickedByUser[p.user_id]) pickedByUser[p.user_id] = new Set()
        pickedByUser[p.user_id].add(p.game_id)
      }

      const total = gameIds.length
      const statuses = (profiles ?? [])
        .filter((p) => p.email)
        .map((p) => ({
          full_name: p.full_name,
          email: p.email,
          made: pickedByUser[p.id]?.size ?? 0,
          total,
        }))
        .sort((a, b) => a.made - b.made || a.full_name.localeCompare(b.full_name))
      setPickStatuses(statuses)
    }
    loadWeek()
  }, [selectedWeek])

  async function sendRecap() {
    setSendState('sending')
    setSendResult(null)
    const { data, error } = await supabase.functions.invoke('send-weekly-recap', {
      body: { week: selectedWeek },
    })
    if (error) {
      setSendState('error')
      setSendResult(error.message ?? 'Send failed')
      return
    }
    setSendState('done')
    setSendResult(`Sent to ${data?.emailsSent ?? 0} people.`)
  }

  async function sendReminder() {
    setReminderState('sending')
    setReminderResult(null)
    const { data, error } = await supabase.functions.invoke('send-pick-reminder', { body: {} })
    if (error) {
      setReminderState('error')
      setReminderResult(error.message ?? 'Send failed')
      return
    }
    if (data?.skipped) {
      setReminderState('done')
      setReminderResult(`Skipped: ${data.skipped}.`)
      return
    }
    setReminderState('done')
    setReminderResult(`Sent to ${data?.emailsSent ?? 0} people for Week ${data?.week}.`)
  }

  if (loading) return <p className="text-chalkDim font-mono text-sm">LOADING…</p>

  const finalCount = games.filter((g) => g.status === 'final').length
  const notStartedCount = pickStatuses.filter((s) => s.made === 0).length

  return (
    <div>
      <h1 className="font-display font-bold text-3xl text-chalk tracking-wide mb-6">ADMIN</h1>

      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <label className="text-xs font-mono uppercase text-chalkDim">Week</label>
        <select
          value={selectedWeek ?? ''}
          onChange={(e) => setSelectedWeek(Number(e.target.value))}
          className="bg-panelLight border border-line rounded px-3 py-1.5 text-sm font-mono text-chalk"
        >
          {weeks.map((w) => (
            <option key={w} value={w}>
              WEEK {w}
            </option>
          ))}
        </select>
        <span className="text-xs font-mono text-chalkDim">
          {finalCount}/{games.length} games final
        </span>
      </div>

      <div className="bg-panel border border-line rounded-md overflow-hidden shadow-sm mb-6">
        <div className="px-4 py-3 border-b border-line font-mono text-xs uppercase text-chalkDim flex items-center justify-between">
          <span>Pick status</span>
          {pickStatuses.length > 0 && (
            <span className="text-crimson normal-case">{notStartedCount} haven&apos;t started</span>
          )}
        </div>
        <div className="divide-y divide-line/50 max-h-96 overflow-y-auto">
          {pickStatuses.map((s) => {
            const complete = s.total > 0 && s.made === s.total
            const color = complete ? 'text-chalkDim' : s.made === 0 ? 'text-crimson' : 'text-amber'
            return (
              <div key={s.email} className="flex items-center justify-between px-4 py-2 text-sm gap-3">
                <div className="min-w-0">
                  <div className="text-chalk truncate">{s.full_name}</div>
                  <a
                    href={`mailto:${s.email}?subject=${encodeURIComponent(`Metro Pick'em - Week ${selectedWeek} picks`)}`}
                    className="text-chalkDim text-xs truncate hover:text-amber transition-colors"
                  >
                    {s.email}
                  </a>
                </div>
                <span className={`font-mono tabular-nums font-bold shrink-0 ${color}`}>
                  {s.made}/{s.total}
                </span>
              </div>
            )
          })}
          {pickStatuses.length === 0 && (
            <div className="px-4 py-4 text-sm text-chalkDim">No games synced for this week.</div>
          )}
        </div>
      </div>

      <div className="bg-panel border border-line rounded-md overflow-hidden shadow-sm mb-6">
        <div className="px-4 py-3 border-b border-line font-mono text-xs uppercase text-chalkDim">
          This week&apos;s results
        </div>
        <div className="divide-y divide-line/50">
          {games.map((g) => (
            <div key={g.id} className="flex items-center justify-between px-4 py-2 text-sm">
              <span className="text-chalkDim">
                {g.away_team} @ {g.home_team}
              </span>
              <span className="font-mono tabular-nums text-chalk">
                {g.status === 'final'
                  ? `${g.away_points}-${g.home_points} · ${g.winner}`
                  : g.status.replace('_', ' ').toUpperCase()}
              </span>
            </div>
          ))}
          {games.length === 0 && (
            <div className="px-4 py-4 text-sm text-chalkDim">No games synced for this week.</div>
          )}
        </div>
      </div>

      <div className="bg-panel border border-line rounded-md shadow-sm p-4 mb-8">
        <div className="font-mono text-xs uppercase text-chalkDim mb-2">Weekly recap email</div>
        <p className="text-chalkDim text-sm mb-3">
          Sends everyone their personal record, this week&apos;s results, and the top-10 standings.
        </p>
        <button
          onClick={sendRecap}
          disabled={sendState === 'sending' || finalCount === 0}
          className="bg-amber text-metroPrimary font-mono uppercase text-sm font-bold px-5 py-2.5 rounded hover:brightness-110 transition disabled:opacity-50"
        >
          {sendState === 'sending' ? 'Sending…' : `Send Week ${selectedWeek} recap to everyone`}
        </button>
        {finalCount === 0 && (
          <p className="text-chalkDim text-xs font-mono mt-2">
            No games are final yet this week — nothing to recap.
          </p>
        )}
        {sendResult && (
          <p className={`text-sm font-mono mt-3 ${sendState === 'error' ? 'text-crimson' : 'text-amber'}`}>
            {sendResult}
          </p>
        )}
      </div>

      <div className="bg-panel border border-line rounded-md shadow-sm p-4">
        <div className="font-mono text-xs uppercase text-chalkDim mb-2">Friday picks reminder</div>
        <p className="text-chalkDim text-sm mb-3">
          Runs automatically every Friday at 9am Central. Use this to test it or send an extra nudge —
          it targets whichever week has the next unplayed game, and lists each person&apos;s
          still-missing picks.
        </p>
        <button
          onClick={sendReminder}
          disabled={reminderState === 'sending'}
          className="bg-panelLight text-chalk border border-line font-mono uppercase text-sm font-bold px-5 py-2.5 rounded hover:border-amber transition disabled:opacity-50"
        >
          {reminderState === 'sending' ? 'Sending…' : 'Send reminder now'}
        </button>
        {reminderResult && (
          <p className={`text-sm font-mono mt-3 ${reminderState === 'error' ? 'text-crimson' : 'text-amber'}`}>
            {reminderResult}
          </p>
        )}
      </div>
    </div>
  )
}
