// "Upload first, sign in after": the landing buttons go to /start (a resume drop with a free,
// no-AI first look) instead of straight to the sign-in wall. Default ON. To switch it off, set
// NEXT_PUBLIC_UPLOAD_FIRST=0 in Vercel Prod and redeploy; every button then goes to sign-in as before.
export const UPLOAD_FIRST = process.env.NEXT_PUBLIC_UPLOAD_FIRST !== '0'

/** Where the landing page's primary sign-up buttons go. */
export const SIGNUP_HREF = UPLOAD_FIRST ? '/start' : '/auth/signin'
