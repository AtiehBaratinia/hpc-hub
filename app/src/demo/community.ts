// Demo answers for the community site sign-in (hpc_hub/core/community.py): signed out at first; any .edu email gets
// a pretend code, and 123456 signs in (on the waitlist). ?community=approved starts signed in and approved.
type Status = { signed_in: boolean; masked?: string; state?: string; name?: string | null; credit?: boolean | null }

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const asked = () => new URLSearchParams(location.search).get('community')
let status: Status = asked() === 'approved'
  ? { signed_in: true, masked: 'j***@example.edu', state: 'approved', name: 'jdoe', credit: true }
  : { signed_in: false }
let masked = ''

export const answers: Record<string, unknown> = {
  'community.status': async () => { await wait(200); return status },
  'community.join': async ({ email }: { email: string }) => {
    await wait(400)
    if (!/@[\w.-]+\.edu$/i.test(email.trim())) throw new Error('Please use an email ending in .edu, like name@university.edu.')
    masked = `${email.trim()[0]}***@${email.trim().split('@')[1]}`
    return { masked }
  },
  'community.resend': async () => { await wait(300); return { masked } },
  'community.verify': async ({ code }: { code: string }) => {
    await wait(400)
    if (code.trim() !== '123456') throw new Error("That code doesn't match. Please check it and try again.")
    status = { signed_in: true, masked, state: 'verified', name: null, credit: null }
    return status
  },
  'community.sign_out': async () => { await wait(300); status = { signed_in: false }; return status },
  'community.page': async () => ({ url: 'https://hpchub.staylazy.app/community/mine' }),
}
