// Charles Blyth's trip. Only encrypted replies and their receipt times are stored.
const VERIFIER = 'd1EWXrzj00Mw6-mXEhuA1jecYMjssIAU43nCybK4Ug8';

function json(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  const saved = PropertiesService.getScriptProperties().getProperties();
  const rows = Object.keys(saved).filter(k => k.startsWith('reply:')).map(k => JSON.parse(saved[k]));
  return json({version: 1, rows: rows.sort((a,b) => b.time - a.time)});
}

function doPost(e) {
  const body = e.postData && e.postData.contents;
  if (!body || body.length > 4300) return json({error: 'invalid'});
  let item;
  try { item = JSON.parse(body); } catch (_) { return json({error: 'invalid'}); }
  if (!item || !/^[A-Za-z0-9_-]{43}$/.test(item.proof)) return json({error: 'denied'});
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, item.proof);
  if (Utilities.base64EncodeWebSafe(digest).replace(/=+$/, '') !== VERIFIER) return json({error: 'denied'});
  if (typeof item.id !== 'string' || !/^[0-9a-f-]{36}$/.test(item.id) ||
      typeof item.data !== 'string' || !/^[A-Za-z0-9_-]{40,3400}$/.test(item.data)) return json({error: 'invalid'});
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return json({error: 'busy'});
  try {
    const store = PropertiesService.getScriptProperties();
    const key = (item.probe === true ? 'probe:' : 'reply:') + item.id;
    if (!store.getProperty(key)) store.setProperty(key, JSON.stringify({id: item.id, data: item.data, time: Date.now()}));
    const saved = JSON.parse(store.getProperty(key));
    if (item.probe === true) store.deleteProperty(key);
    return json({saved: saved.id, time: saved.time});
  } finally {
    lock.releaseLock();
  }
}
