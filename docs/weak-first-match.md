# Weak first match flag

A new real signup whose first match list is thin (fewer than 3 open matches at 40%+) is the
likeliest person to leave without a word. Dec 2026: 4 of the first real users got one.

Two readers, same rule (WEAK_SCORE 40, WEAK_GOOD 3 in src/lib/email/admin-digest.ts):
1. Admin digest alert (`gatherWeakFirst`). Only fires once EMAIL_ADMIN_DIGEST is dry or on, and the
   digest has never run in prod, so do not rely on it alone.
2. Morning brief: run the read-only query below (Supabase execute_sql, project ReWork Solutions) and
   report any row from the last 24h. Ids only, no emails. Skip admins and loop-test users.

```sql
WITH firsts AS (
  SELECT DISTINCT ON (e."userId") e."userId" AS uid, e.props->>'resumeId' AS rid, e."createdAt" AS at
  FROM events e JOIN users u ON u.id = e."userId"
  WHERE e.name='feed_match' AND e.props->>'ok'='true'
    AND u.email NOT LIKE 'loop-test+%'
    AND lower(u.email) NOT IN ('hellojakejohn@gmail.com','jakobmjohnson9@gmail.com')
  ORDER BY e."userId", e."createdAt")
SELECT f.uid, f.at,
 (SELECT count(*) FROM job_matches m JOIN jobs j ON j.id=m."jobId" WHERE m."resumeId"=f.rid AND j."closedAt" IS NULL AND m.score>=40)::int AS good,
 (SELECT max(m.score) FROM job_matches m WHERE m."resumeId"=f.rid)::int AS best,
 (SELECT left(array_to_string(p."targetTitles",' / '),80) FROM feed_prefs p WHERE p."resumeId"=f.rid) AS targets
FROM firsts f WHERE f.at >= now() - interval '24 hours'
ORDER BY f.at DESC;
```
(Keep rows where good < 3; it is a computed column, so filter it in an outer SELECT or by eye.) Family accounts: add their emails to the
NOT IN list, or to ADMIN_EMAILS for the digest.
