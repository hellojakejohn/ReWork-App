// The nightly/weekly live check signs in as a throwaway user (loop-test+<date>@rework.careers) that
// is created and deleted by the run itself. It must never get mail or count as a real person.
// Real users cannot take this address: sign-in is Google or a link sent to the mailbox, and
// rework.careers mailboxes are ours.
const TEST_EMAIL = /^loop-test\+[a-z0-9-]{1,40}@rework\.careers$/i

export function isTestAccountEmail(email: string | null | undefined): boolean {
  return !!email && TEST_EMAIL.test(email.trim())
}
