import {validCheck} from './availability.js'
import {config,places,statuses,budgets} from './trip.js'
import {roster} from './roster.js'

const b64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const bytes = s => Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')), c=>c.charCodeAt(0))
const prefix = 'CB27.'
const repoURL = 'https://github.com/'+config.repo
export const issues = 'https://api.github.com/repos/'+config.repo+'/issues'
async function importKey(secret) {
  if(!/^[\w-]{43}$/.test(secret)) throw Error('Invalid invite')
  return crypto.subtle.importKey('raw',bytes(secret),'AES-GCM',false,['decrypt','encrypt'])
}

export async function unlock(secret) {
  const key=await importKey(secret)
  const names=await decrypt(key,roster)
  return {key,names}
}
async function decrypt(key,data) {
  const buf=bytes(data)
  const json=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},key,buf.slice(12))
  return JSON.parse(new TextDecoder().decode(json))
}
export async function pack(key,entry) {
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const plain=new TextEncoder().encode(JSON.stringify(entry))
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain)
  return b64(new Uint8Array([...iv,...new Uint8Array(cipher)]))
}
export async function unpack(group,encoded) {
  if(!/^[\w-]{40,3400}$/.test(encoded)) throw Error('Bad encoding')
  const response=await decrypt(group.key,encoded)
  const {id,name,rsvp,days,place,budget,note,kind}=response
  if(kind==='calendar'){
    if(!/^[a-f0-9-]{36}$/.test(id) || !validCheck(response))throw Error('Bad calendar entry')
    const {start,result,checked}=response
    return {id,kind,place,start,result,checked}
  }
  if(!group.names.includes(name) || !/^[a-f0-9-]{36}$/.test(id) || !['picks','note'].includes(kind) ||
     typeof note!=='string' || note.length>400) throw Error('Bad message')
  if(kind==='note'){
    if(!note.trim()) throw Error('Empty message')
    return {kind,name,id,note}
  }
  if(!Object.hasOwn(statuses,rsvp) || (budget!=='' && !Object.hasOwn(budgets,budget)) ||
    (place!=='' && !places.some(p=>p.id===place)) || !Array.isArray(days) || days.length>62 ||
    !days.every(d=>Number.isInteger(d)&&d>=0&&d<62) || new Set(days).size!==days.length) throw Error('Bad response')
  return {kind,name,id,rsvp,days,place,budget,note}
}
// A forwarded link grants access to one reply. Never put the group key in it.
// Only send the person's index, so the receiver can match the private roster.
export async function replyLink(entry,index){
  const secret=b64(crypto.getRandomValues(new Uint8Array(32)))
  const key=await importKey(secret)
  return secret+'.'+await pack(key,{...entry,name:String(index)})
}
export async function readReply(value){
  const [secret,data]=value.split('.')
  const key=await importKey(secret)
  const codes=Array.from({length:18},(_,i)=>String(i))
  const entry=await unpack({key,names:codes},data)
  if(entry.kind==='calendar')throw Error('Invalid reply')
  return {...entry,index:Number(entry.name)}
}

export function publishURL(encoded){
  const url=new URL(repoURL+'/issues/new')
  url.searchParams.set('title','Trip response · '+encoded.slice(0,8))
  url.searchParams.set('body','Encrypted group response. Please leave the line below unchanged.\n\n`'+prefix+encoded+'`')
  return url.href
}
export async function readEntries(group) {
  const entries=[], seen=new Set()
  for(let page=1;page<=20;page++){
    const result=await fetch(issues+'?state=open&per_page=100&sort=created&direction=desc&page='+page,
      {credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)})
    if(!result.ok) throw Error('GitHub '+result.status)
    const list=await result.json()
    for(const item of list){
      if(item.pull_request || !item.body || item.body.length>4000) continue
      const encoded=item.body.match(/`CB27\.([\w-]+)`/)?.[1]
      if(!encoded) continue
      try{
        const entry=await unpack(group,encoded)
        if(seen.has(entry.id)) continue
        seen.add(entry.id)
        entries.push({...entry,number:item.number,created:item.created_at})
      }catch{ /* Ignore malformed, unrelated and unauthenticated issue content. */ }
    }
    if(list.length<100) return entries.sort((a,b)=>b.number-a.number)
  }
  throw Error('Too many entries')
}
export function latest(entries){
  const people=new Map()
  for(const e of entries){
    if(e.kind==='picks' && !people.has(e.name)) people.set(e.name,e)
  }
  return [...people.values()]
}
