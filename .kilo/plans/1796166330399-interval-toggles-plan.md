# Plan: Add per-interval toggle settings (mirror chord settings)

## Goal
Let the user enable/disable individual intervals in the intervals drill, mirroring the existing per-chord / per-inversion toggle settings. Currently all 12 intervals are always active with no way to narrow the pool.

## Files affected
1. `src/hooks/useEarTrainer.ts` — add `enabledIntervals` state, `toggleInterval`, refs, filtering in question generation and answer matching.
2. `src/screens/TrainerScreen.tsx` — add an interval settings section (shown when `exerciseMode === 'INTERVALS'`) with a toggle grid for each interval, structurally identical to the chord settings block.

## Design decisions (recommended)

| Decision | Recommendation |
|---|---|
| Default enabled set | All 12 intervals enabled (backward compatible). |
| Stored key | Same persistence pattern as chords is NOT needed (intervals aren't customizable per-user); keep in local state only. |
| Fallback when all disabled | Fall back to every interval (mirrors chord behavior in `pickChordQuestion`). |
| When to show settings | Only when `exerciseMode === 'INTERVALS'` (mirrors chord settings only showing for `CHORDS`). |
| Layout | A toggle grid under a "Intervals" subhead, one row-like grid of toggles (not split into chord/inversion subsections). |
| Count line | Show `{enabledIntervals.length}/{INTERVALS.length}` mirroring chord count line. |
| Hint text | "Tap an interval to include or exclude it from the drill." |

## Changes

### `src/hooks/useEarTrainer.ts`
1. Add state: `const [enabledIntervals, setEnabledIntervalsState] = useState<string[]>(INTERVALS.map((i) => i.id))`.
2. Add ref: `const enabledIntervalsRef = useRef<string[]>(INTERVALS.map((i) => i.id))`.
3. Add callback `toggleInterval(id)` mirroring `toggleChord` (add/remove id, update ref + state).
4. In `startNextQuestion` interval branch: build the candidate pool from `enabledIntervalsRef.current`; fallback to all `INTERVALS` if empty.
5. In `startNextQuestion`: set `candidates` for interval drill to the enabled intervals (fallback to all `INTERVALS` if none enabled).
6. Export `enabledIntervals` and `toggleInterval` from the return object.

### `src/screens/TrainerScreen.tsx`
1. Destructure `enabledIntervals` and `toggleInterval` from `useEarTrainer()`.
2. Add an interval settings block inside `drillSetup`, gated on `!isChordDrill`, mirroring `settingsWrap`/`settingsBody`:
   - Disclosure button "Interval settings" / `+` `−`.
   - Subhead "Intervals" with count `{enabledIntervals.length}/{INTERVALS.length}`.
   - Grid of toggles, one per `INTERVALS` entry, using `INTERVALS[i].name` / `.id` / `.aliases`.
   - Hint: "Tap an interval to include or exclude it from the drill."

## Validation
- `npx tsc --noEmit` passes (no type errors).
- Existing chord toggle behavior unchanged.
- Interval drill respects enabled set: disabling all but one interval always yields that interval.

## Open questions (none blocking)
- None; all decisions have a recommended default.
