// Blyth 2027. Only new, explicitly shared budget preferences appear on The Crew.
const VERIFIER = 'd1EWXrzj00Mw6-mXEhuA1jecYMjssIAU43nCybK4Ug8';

function json(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function loadBoard(store) {
  const saved = store.getProperties();
  const rows = Object.keys(saved).filter(k => k.startsWith('reply:')).map(k => JSON.parse(saved[k]));
  rows.sort((a,b) => b.time - a.time);
  const totals = {ok:0, lower:0, unsure:0};
  const latest = new Map();
  for (const row of rows) {
    if (row.kind !== 'picks' || latest.has(row.person)) continue;
    latest.set(row.person, row);
    if (row.budget && row.budget !== 'lower') totals[row.budget]++;
  }
  return {rows, latest, totals};
}

function response(board, receipt) {
  const rows = board.rows.map(({budget, spending, ...row}) => {
    const latest = board.latest.get(row.person);
    if (spending && budget !== 'lower' && spending.choice !== 'lower' && latest && latest.id === row.id) row.spending = spending;
    return row;
  });
  return json({version:2, budgetVersion:1, totals:board.totals, rows, ...receipt});
}

function doGet() {
  return response(loadBoard(PropertiesService.getScriptProperties()), {});
}

// Only the original organizer can add public fields to a legacy encrypted reply.
function canMigrate(item, old) {
  if (!old.data || old.kind || old.data !== item.data || typeof item.proof !== 'string') return false;
  const hash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, item.proof);
  return Utilities.base64EncodeWebSafe(hash).replace(/=+$/, '') === VERIFIER;
}

function validate(item) {
  if (!item || typeof item.id !== 'string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(item.id) ||
      !Number.isInteger(item.person) || item.person < 0 || item.person >= 18 ||
      typeof item.note !== 'string' || item.note.length > 400) return null;
  const row = {id:item.id, person:item.person, kind:item.kind, note:item.note.trim()};
  if (item.kind === 'note') return row.note ? row : null;
  if (item.kind !== 'picks' || !['yes','maybe','no'].includes(item.rsvp) ||
      !['','ok','lower','unsure',null].includes(item.budget) ||
      !Array.isArray(item.days) || item.days.length > 62 || new Set(item.days).size !== item.days.length ||
      !item.days.every(d => Number.isInteger(d) && d >= 0 && d < 62)) return null;
  row.rsvp = item.rsvp;
  row.days = item.rsvp === 'no' ? [] : item.days.slice().sort((a,b) => a-b);
  row.budget = item.rsvp === 'no' ? '' : item.budget;
  if (item.maxCents !== undefined && item.rsvp !== 'no') {
    const amount = item.maxCents;
    if (amount !== null && (!Number.isSafeInteger(amount) || amount < 0 || amount > 999999999)) return null;
    row.spending = {choice:item.budget || null, maxCents:amount};
  }
  return row;
}

function doPost(e) {
  const body = e.postData && e.postData.contents;
  if (!body || body.length > 6500) return json({error:'invalid'});
  let item;
  try { item = JSON.parse(body); } catch (_) { return json({error:'invalid'}); }
  const row = validate(item);
  if (!row) return json({error:'invalid'});
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return json({error:'busy'});
  try {
    const store = PropertiesService.getScriptProperties();
    const probe = item.probe === true;
    const key = (probe ? 'probe:' : 'reply:') + row.id;
    const previous = store.getProperty(key);
    const board = loadBoard(store);
    if (previous) {
      const old = JSON.parse(previous);
      if (old.kind) return response(board, {saved:old.id, time:old.time});
      if (!canMigrate(item, old)) return json({error:'denied'});
      row.time = old.time;
      row.data = old.data;
    } else {
      const now = Date.now();
      if (board.rows.filter(r => r.time > now - 60000).length >= 30) return json({error:'busy'});
      row.time = Math.max(now, (board.rows[0] || {time:0}).time + 1);
    }
    if (row.kind === 'picks' && row.rsvp !== 'no') {
      const last = board.latest.get(row.person) || {};
      if (row.budget === null) row.budget = last.budget || '';
      // Updates from an older page never publish a formerly private answer.
      if (!row.spending && last.spending) row.spending = last.spending;
      if (row.budget === 'lower') delete row.spending;
    }
    store.setProperty(key, JSON.stringify(row));
    const saved = JSON.parse(store.getProperty(key));
    if (probe) {
      store.deleteProperty(key);
      return response(board, {saved:saved.id, time:saved.time, probeSpending:saved.spending});
    }
    return response(loadBoard(store), {saved:saved.id, time:saved.time});
  } finally {
    lock.releaseLock();
  }
}
