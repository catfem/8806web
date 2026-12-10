// The workshop status on a member card, from the team's check-in system (catfem/FCguestsys).
//
// The check-in server keeps a link open to this site (worker/hub.js) and sends the status of members who
// turned "show on my member card" on in their account (account/). The card asks
// GET {STATUS_API}?u=<member id>  and gets JSON like
//   { "state": "in" | "out",          // in the workshop now, or not
//     "since": "2026-12-04T16:40:00+08:00",   // when that state began (checked in / checked out)
//     "lastIn": "2026-12-03T16:35:00+08:00",  // optional: the last check-in, shown while "out"
//     "hours": 128,                   // optional: hours this season
//     "task": "Intake rollers" }      // optional: what they are working on (shown as plain text)
// A member who didn't turn it on gets 404, and every card gets 503 while the check-in server is offline.
// Anything but a status (no answer within 4 s, an error, another shape) shows "not shown right now". The
// record is read-only here; checking in and out happens at the workshop's kiosk.
export const STATUS_API = '/api/status';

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
