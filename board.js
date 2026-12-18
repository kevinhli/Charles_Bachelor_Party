import {lineup,statuses,isStoredStatus,dates,budgets} from './trip.js?v=10'

const options={credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'}
function totalsOf(data){
  if(!Object.keys(budgets).every(k=>Number.isInteger(data.totals?.[k]) && data.totals[k]>=0 && data.totals[k]<=lineup.length)){
    throw Error('Invalid totals')
  }
  return data.totals
}

// A plain-text request lets the browser follow the Apps Script redirect.
export async function submitReply(endpoint,entry,probe=false){
  if(entry.kind==='picks' && !Object.hasOwn(statuses,entry.rsvp))throw Error('Choose an attendance option')
  const res=await fetch(endpoint,{
    ...options,method:'POST',body:JSON.stringify({...entry,probe}),signal:AbortSignal.timeout(25000)
  })
  if(!res.ok)throw Error('Unable to submit')
  const receipt=await res.json()
  if(receipt.saved!==entry.id || !Number.isSafeInteger(receipt.time))throw Error('No receipt')
  if(entry.maxCents!==undefined && receipt.budgetVersion!==1)throw Error('Receiver update required')
  const board=parseBoard(receipt)
  if(!probe && !board.entries.some(item=>matchesSubmission(item,entry)))throw Error('Missing submission')
  return board
}

export function publicEntry(row){
  const {id,time,person,kind,note,rsvp,days}=row
  if(typeof id!=='string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ||
    !Number.isSafeInteger(time) || !Number.isInteger(person) || !lineup[person] ||
    typeof note!=='string'||note.length>400)throw Error('Invalid message')
  const entry={id,created:new Date(time).toISOString(),person,name:lineup[person],kind,note:note.trim()}
  if(kind==='note' && entry.note)return entry
  if(kind!=='picks' || typeof rsvp!=='string' || !isStoredStatus(rsvp) ||
    !Array.isArray(days) || days.length>dates.length || new Set(days).size!==days.length ||
    !days.every(d=>Number.isInteger(d)&&d>=0&&d<dates.length))throw Error('Invalid RSVP')
  if(row.spending && row.spending.choice!=='lower' && rsvp!=='no'){
    const {choice,maxCents}=row.spending
    if(choice!==null && (typeof choice!=='string'||!Object.hasOwn(budgets,choice)))throw Error('Invalid budget')
    if(maxCents!==null && (!Number.isSafeInteger(maxCents)||maxCents<0||maxCents>999999999))throw Error('Invalid maximum')
    entry.spending={choice,maxCents}
  }
  // A tentative reply supersedes earlier choices but still needs a decision.
  return {...entry,rsvp:rsvp==='maybe'?'':rsvp,days:rsvp==='no'?[]:days}
}

export async function readBoard(endpoint){
  const res=await fetch(endpoint,{...options,signal:AbortSignal.timeout(20000)})
  if(!res.ok)throw Error('Unable to load')
  return parseBoard(await res.json())
}

function parseBoard(data){
  if(data.version!==2 || !Array.isArray(data.rows))throw Error('Invalid response')
  const entries=[]
  for(const row of data.rows){
    try{entries.push(publicEntry(row))}catch{ /* Skip malformed or unmigrated replies. */ }
  }
  if(data.rows.length && !entries.length)throw Error('No readable replies')
  return {entries:mergeEntries(entries),totals:totalsOf(data)}
}

// A retry has the same ID. Sort by receipt time so the latest RSVP always wins.
export function mergeEntries(...sources){
  const rows=new Map()
  for(const entries of sources){
    for(const e of entries)if(!rows.has(e.id))rows.set(e.id,e)
  }
  return [...rows.values()].sort((a,b)=>b.created.localeCompare(a.created))
}

export function latestReplies(entries){
  const people=new Map()
  for(const e of entries){
    if(e.kind==='picks' && !people.has(e.person))people.set(e.person,e)
  }
  return [...people.values()]
}

export function sameAvailability(draft,saved){
  if(!saved || saved.rsvp!==draft.rsvp)return false
  return saved.rsvp==='no'||(saved.days.length===draft.days.length &&
    saved.days.every((day,i)=>day===draft.days[i]))
}

// Follow changes from other devices unless the guest has unsent edits.
// Earlier drafts had no savedId, so match them to a past response by value.
export function syncSelection(draft,entries){
  const history=entries.filter(e=>e.kind==='picks' && e.person===draft.person)
  const latest=history[0]
  if(!latest || latest.id===draft.savedId)return draft
  const base=history.find(e=>draft.savedId?e.id===draft.savedId:sameAvailability(draft,e))
  if((draft.rsvp || draft.days.length) && !sameAvailability(draft,base))return draft
  return {...draft,savedId:latest.id,rsvp:latest.rsvp,days:[...latest.days],
    budget:draft.budgetChanged?draft.budget:(latest.spending?.choice||''),
    maximum:draft.maxChanged?draft.maximum:maximumText(latest)}
}

export function maximumText(entry){
  return entry?.spending?.maxCents==null?'':String(entry.spending.maxCents/100)
}

export function matchesSubmission(entry,submitted){
  if(entry.id!==submitted.id)return false
  if(submitted.kind==='note' || submitted.rsvp==='no' || submitted.maxCents===undefined)return true
  if(submitted.budget==='lower')return !entry.spending
  if(submitted.budget===null && submitted.maxCents===null && !entry.spending)return true
  return !!entry.spending && entry.spending.choice===submitted.budget && entry.spending.maxCents===submitted.maxCents
}

// Both the original notes and messages included with an RSVP belong to the
// guest, independent of which RSVP is currently active. Input is newest first.
export function guestNotes(entries){
  const notes=new Map()
  for(const entry of entries){
    if(!entry.note)continue
    if(!notes.has(entry.person))notes.set(entry.person,[])
    notes.get(entry.person).push(entry)
  }
  return notes
}
