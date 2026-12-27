import { revalidateTag, unstable_cache } from 'next/cache'

const ONE_DAY = 24 * 3600
const AFTER_PULL = 'after-job-pull'

/**
 * unstable_cache for a day, with a key that survives deploys. Next adds the function's compiled source
 * to the key, and a new build renames things in that source, so every deploy used to start from an
 * empty cache: the first sitemap request took 38 seconds and read the whole job list again.
 *
 * The name is the whole key, so bump its version whenever the function's result changes shape or meaning.
 * Never call one of these from inside another: Next skips the cache for the inner one.
 *
 * Pass afterPull for a list we say is updated every morning, so the job pull can refresh it. On the
 * timer alone it stays a day behind: it expires a day after it was last read, not when jobs change.
 */
export function dayCache<A extends unknown[], T>(name: string, load: (...args: A) => Promise<T>, { afterPull = false } = {}): (...args: A) => Promise<T> {
  const run = (...args: A) => load(...args)
  run.toString = () => name
  return unstable_cache(run, [name], { revalidate: ONE_DAY, tags: afterPull ? [AFTER_PULL] : [] })
}

/** Called once the day's job pull is in. The next visit reads the new counts instead of yesterday's. */
export function refreshAfterPull() {
  revalidateTag(AFTER_PULL, { expire: 0 })
}
