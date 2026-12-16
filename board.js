import {pack,unpack} from './sync.js'

// Plain text avoids a CORS preflight. Apps Script redirects the JSON response
// to script.googleusercontent.com. Never put proof or the invite in the URL.
export async function submitReply(endpoint,group,entry,probe=false){
  const data=await pack(group.key,entry)
  const body=JSON.stringify({id:entry.id,data,proof:group.proof,probe})
  const res=await fetch(endpoint,{
    method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
    body,signal:AbortSignal.timeout(25000)
  })
  if(!res.ok)throw Error('Unable to submit')
  const receipt=await res.json()
  if(receipt.saved!==entry.id || !Number.isSafeInteger(receipt.time))throw Error('No receipt')
  return {...entry,created:new Date(receipt.time).toISOString()}
}

export async function readBoard(endpoint,group){
  const res=await fetch(endpoint,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)})
  if(!res.ok)throw Error('Unable to load')
  const data=await res.json()
  if(data.version!==1 || !Array.isArray(data.rows))throw Error('Invalid response')
  const entries=[]
  for(const row of data.rows){
    try{
      const entry=await unpack(group,row.data)
      if(entry.id===row.id && Number.isSafeInteger(row.time)){
        entries.push({...entry,created:new Date(row.time).toISOString()})
      }
    }catch{ /* Never show unauthenticated replies. */ }
  }
  if(data.rows.length && !entries.length)throw Error('No readable replies')
  return entries
}

// Keep the first occurrence of a retry, and order by the server receipt time.
export function mergeEntries(...sources){
  const rows=new Map()
  for(const entries of sources){
    for(const e of entries)if(!rows.has(e.id))rows.set(e.id,e)
  }
  return [...rows.values()].sort((a,b)=>b.created.localeCompare(a.created))
}
