import type { Question } from '../../types/clusters'

/** The answer to a password question with a Remember my password box (q.remember says how it starts: unchecked,
 *  hpc_hub/api/methods/logins.py password_for): the password and the box as JSON. A question without the box gets
 *  the text alone. The desktop's QuestionDialog and the phone's Questions both answer this way. */
export function askAnswer(q: Pick<Question, 'remember'>, text: string, remember: boolean): string {
  return q.remember === undefined ? text : JSON.stringify({ password: text, remember })
}
