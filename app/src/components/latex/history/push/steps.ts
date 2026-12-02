import type { Step } from '../../../../types/history'

/** The backend's "Get the latest from origin" step, known by its key: its label comes in the app's language. */
export const GET_LATEST = 'backend.latex.sync.getLatest'

/** A push paused on spots: every step so far done, and Get the latest says what came in when something did. */
export function pausedSteps(steps: Step[], pulledLabel: string): Step[] {
  return steps.map((s) => ({ ...s, done: true, label: s.key === GET_LATEST && pulledLabel ? pulledLabel : s.label }))
}
