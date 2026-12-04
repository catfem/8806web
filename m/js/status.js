// The workshop status on a member card: a placeholder until the team's check-in system is connected.
//
// When it is, set STATUS_API to its address. The card asks  GET {STATUS_API}?u=<member id>  and expects
// JSON like
//   { "state": "in" | "out",          // in the workshop now, or not
//     "since": "2026-12-04T16:40:00+08:00",   // when that state began (checked in / checked out)
//     "lastIn": "2026-12-03T16:35:00+08:00",  // optional: the last check-in, shown while "out"
//     "hours": 128,                   // optional: hours this season
//     "task": "Intake rollers" }      // optional: what they are working on (shown as plain text)
// Anything else (no answer within 4 s, an error, another shape) shows the placeholder again. The record is
// read-only here; checking in and out happens in the check-in system, behind its own login.
export const STATUS_API = '';

const ISO = (s) => typeof s === 'string' && !Number.isNaN(Date.parse(s));

export function checkStatus(j) {
  if (!j || (j.state !== 'in' && j.state !== 'out') || !ISO(j.since)) return null;
  return {
    state: j.state,
    since: j.since,
    lastIn: ISO(j.lastIn) ? j.lastIn : null,
    hours: Number.isFinite(j.hours) ? j.hours : null,
    task: typeof j.task === 'string' ? j.task.slice(0, 80) : '',
  };
}

export async function getStatus(id) {
  if (!STATUS_API) return null;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 4000);
  try {
    const u = new URL(STATUS_API, location.href);
    u.searchParams.set('u', id);
    const r = await fetch(u, { signal: ctl.signal, credentials: 'omit', headers: { Accept: 'application/json' } });
    return r.ok ? checkStatus(await r.json()) : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

// Sample records for the card maker's preview.
export function sampleStatus(state) {
  const now = Date.now();
  if (state === 'in') return { state: 'in', since: new Date(now - 95 * 60e3).toISOString(), hours: 128, task: 'Intake rollers' };
  if (state === 'out') return { state: 'out', since: new Date(now - 26 * 3600e3).toISOString(), lastIn: new Date(now - 30 * 3600e3).toISOString(), hours: 128, task: '' };
  return null;
}
