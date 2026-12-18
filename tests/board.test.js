import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {readBoard,submitReply,latestReplies,mergeEntries,syncSelection,guestNotes} from '../board.js'
import {receiver} from './receiver-fixture.js'
import {budgetOptions,statuses} from '../trip.js'

const endpoint='https://example.invalid/exec'
function setup(t){
  const server=receiver()
  const entry={kind:'picks',id:crypto.randomUUID(),person:1,days:[30,31],rsvp:'yes',note:'Hi!',budget:'ok'}
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    assert.equal(url,endpoint)
    assert.equal(init.credentials,'omit')
    if(init.method!=='POST')return Response.json(server.read())
    assert.ok(!init.body.includes('proof'))
    return Response.json(server.write(init.body))
  })
  return {server,entry}
}
test('public RSVPs and messages survive a second read and retries are idempotent',async t=>{
  const {server,entry}=setup(t)
  const receipt=await submitReply(endpoint,entry)
  assert.deepEqual(await submitReply(endpoint,entry),receipt)
  assert.equal(server.read().rows.length,1)
  assert.deepEqual((await readBoard(endpoint)).entries,receipt.entries)
  const comment={id:crypto.randomUUID(),kind:'note',person:17,note:'Another reply'}
  await submitReply(endpoint,comment)
  const update={...entry,id:crypto.randomUUID(),days:[10],note:'',budget:'lower'}
  await submitReply(endpoint,update)
  const {entries,totals}=await readBoard(endpoint)
  assert.equal(entries.length,3)
  const replies=latestReplies(mergeEntries(entries,receipt.entries))
  assert.equal(replies.length,1)
  assert.equal(replies[0].name,'Kevin')
  assert.equal(replies[0].rsvp,'yes')
  assert.deepEqual(replies[0].days,[10])
  assert.deepEqual(totals,{ok:0,lower:0,unsure:0})
  assert.equal(entries.filter(e=>e.note).length,2)
  assert.equal(entries.find(e=>e.id===comment.id).name,'Tony')
  assert.equal(entries.find(e=>e.id===comment.id).note,comment.note)
})
test('only yes and no can be submitted, and an older tentative reply needs a new choice',async t=>{
  const {entry,server}=setup(t)
  assert.deepEqual(statuses,{yes:'Count me in',no:'Can’t make it'})
  await submitReply(endpoint,entry)
  const old={...entry,id:crypto.randomUUID(),rsvp:'maybe',days:[27],note:'Still checking',maxCents:84000}
  await assert.rejects(submitReply(endpoint,old),/attendance/)
  assert.equal(server.read().rows.length,1)
  // Simulate a guest who still has the previous page open.
  assert.equal(server.write(JSON.stringify(old)).saved,old.id)
  const {entries}=await readBoard(endpoint)
  const [latest]=latestReplies(entries)
  assert.equal(latest.rsvp,'')
  assert.equal(guestNotes(entries).get(1)[0].note,old.note)
  const form=syncSelection({person:1,rsvp:'',days:[]},entries)
  assert.equal(form.rsvp,'')
  assert.deepEqual(form.days,old.days)
  assert.equal(form.maximum,'840')
  const updated=await submitReply(endpoint,{...old,id:crypto.randomUUID(),rsvp:'no',note:''})
  assert.equal(latestReplies(updated.entries)[0].rsvp,'no')
  assert.equal(guestNotes(updated.entries).get(1)[0].note,old.note)
})

test('earlier budget responses remain aggregate-only across legacy date edits',async t=>{
  const {server,entry}=setup(t)
  await submitReply(endpoint,entry)
  await submitReply(endpoint,{...entry,id:crypto.randomUUID(),days:[31],budget:null})
  assert.deepEqual(server.read().totals,{ok:1,lower:0,unsure:0})
  assert.ok(server.read().rows.every(row=>!Object.hasOwn(row,'budget')))
  await submitReply(endpoint,{...entry,id:crypto.randomUUID(),rsvp:'no'})
  const {entries,totals}=await readBoard(endpoint)
  assert.deepEqual(entries[0].days,[])
  assert.deepEqual(totals,{ok:0,lower:0,unsure:0})
})
test('server rejects invalid public input and ignores unknown fields',async t=>{
  const {server,entry}=setup(t)
  for(const change of [{person:18},{person:-1},{person:'1'},{id:'abc'},{kind:'admin'},
    {note:'a'.repeat(401)},{kind:'note',note:'  '},{days:[0,0]},{days:[62]},{days:[-1]},
    {days:['1']},{rsvp:'bogus'},{rsvp:['yes']},{budget:'other'}]){
    await assert.rejects(submitReply(endpoint,{...entry,...change}))
  }
  assert.equal(server.write('oops').error,'invalid')
  assert.equal(server.read().rows.length,0)
  server.write(JSON.stringify({...entry,name:'Fake',data:'extra',proof:'extra',time:23}))
  const row=server.read().rows[0]
  assert(!row.name && !row.data && !row.proof && row.time!==23)
})
test('a probe is never publicly stored and a bad receipt is rejected',async t=>{
  const {server,entry}=setup(t)
  await submitReply(endpoint,entry,true)
  assert.deepEqual(server.read().rows,[])
  globalThis.fetch.mock.mockImplementation(async()=>Response.json({saved:crypto.randomUUID(),time:Date.now()}))
  await assert.rejects(submitReply(endpoint,entry))
  await assert.rejects(readBoard(endpoint))
})
test('public migration preserves the original encrypted reply, ID, and timestamp',t=>{
  const {entry}=setup(t)
  const proof=randomBytes(32).toString('base64url')
  const old={id:entry.id,time:1234,data:randomBytes(128).toString('base64url'),attendance:{person:1,rsvp:'yes'}}
  const server=receiver(proof,[old])
  assert.equal(server.write(JSON.stringify(entry)).error,'denied')
  assert.equal(server.write(JSON.stringify({...entry,data:old.data,proof:'wrong'})).error,'denied')
  assert.deepEqual(server.read().rows,[old])
  const receipt=server.write(JSON.stringify({...entry,data:old.data,proof}))
  assert.equal(receipt.time,old.time)
  assert.equal(server.read().rows.length,1)
  const saved=server.read().rows[0]
  assert.equal(saved.data,old.data)
  assert.deepEqual(saved.days,entry.days)
  assert.equal(saved.note,entry.note)
  assert.equal(saved.proof,undefined)
  assert.equal(server.write(JSON.stringify({...entry,days:[]})).time,old.time)
  assert.deepEqual(server.read().rows[0],saved)
})
test('a burst of public submissions is bounded and existing receipts still work',t=>{
  const {server,entry}=setup(t)
  const submit=i=>server.write(JSON.stringify({...entry,id:i===0?entry.id:crypto.randomUUID()}))
  for(let i=0;i<30;i++)assert.ok(submit(i).saved)
  assert.equal(submit(30).error,'busy')
  assert.equal(submit(0).saved,entry.id)
  assert.equal(server.read().rows.length,30)
})

test('the latest RSVP updates a selected name and keeps unsent messages intact',()=>{
  const old={id:'old',person:4,kind:'picks',days:[],rsvp:'no'}
  const next={...old,id:'new',rsvp:'yes',days:[30,31]}
  const other={...old,id:'other',person:1}
  const draft={person:4,rsvp:'',days:[],budget:'',message:'Hi',note:'Try hiking'}
  const saved=syncSelection(draft,[old])
  assert.equal(saved.savedId,old.id)
  const updated=syncSelection(saved,[other,next,old])
  assert.equal(updated.rsvp,'yes')
  assert.deepEqual(updated.days,[30,31])
  assert.equal(updated.note,draft.note)
  assert.equal(updated.message,draft.message)
  assert.equal(updated.savedId,next.id)
  const editing={...saved,rsvp:'yes',days:[10,11]}
  assert.equal(syncSelection(editing,[next,old]),editing)
  const legacy={...saved,savedId:undefined,budget:'lower',budgetChanged:true}
  const synced=syncSelection(legacy,[next,old])
  assert.equal(synced.rsvp,'yes')
  assert.equal(synced.budget,'lower')
})

test('only two budget options are offered and an unanswered RSVP stays neutral',async t=>{
  assert.deepEqual(budgetOptions,{ok:'Works for me',lower:'Too Expensive'})
  const {entry}=setup(t)
  const blank={...entry,budget:null,maxCents:null}
  const initial=await submitReply(endpoint,blank)
  assert.deepEqual(initial.totals,{ok:0,lower:0,unsure:0})
  assert.equal(initial.entries[0].spending.choice,null)
  const edited=await submitReply(endpoint,{...blank,id:crypto.randomUUID(),days:[27],maxCents:100000})
  assert.deepEqual(edited.entries[0].spending,{choice:null,maxCents:100000})
  assert.deepEqual(edited.totals,initial.totals)
})

test('each name has one RSVP and one active budget answer after repeated edits',async t=>{
  const {entry}=setup(t)
  for(const budget of ['ok','lower','unsure']){
    const {entries,totals}=await submitReply(endpoint,{...entry,id:crypto.randomUUID(),budget})
    assert.equal(latestReplies(entries).length,1)
    const expected=budget==='lower'?0:1
    assert.equal(totals[budget],expected)
    assert.equal(Object.values(totals).reduce((a,b)=>a+b),expected)
  }
})

test('Crew keeps notes with the right person across edits and standalone messages',async t=>{
  const {entry}=setup(t)
  await submitReply(endpoint,entry)
  const send=(person,note)=>submitReply(endpoint,{kind:'note',person,note,id:crypto.randomUUID()})
  await send(1,'See you there!')
  await submitReply(endpoint,{...entry,id:crypto.randomUUID(),note:'',days:[4]})
  await send(14,'Congrats, Charles!')
  const {entries,totals}=await readBoard(endpoint)
  const notes=guestNotes(entries)
  assert.deepEqual(notes.get(1).map(e=>e.note),['See you there!',entry.note])
  assert.deepEqual(notes.get(14).map(e=>e.note),['Congrats, Charles!'])
  assert.equal(notes.has(15),false)
  const replies=latestReplies(entries)
  assert.equal(replies.length,1)
  assert.equal(replies[0].rsvp,'yes')
  assert.deepEqual(replies[0].days,[4])
  assert.deepEqual(totals,{ok:1,lower:0,unsure:0})
})

test('named budget feedback and maximum survive edits, messages, refreshes and retries',async t=>{
  const {entry}=setup(t)
  const first={...entry,maxCents:124999}
  await submitReply(endpoint,first)
  await submitReply(endpoint,first)
  const restored=(await readBoard(endpoint)).entries
  assert.equal(restored.length,1)
  assert.deepEqual(restored[0].spending,{choice:'ok',maxCents:124999})
  const form=syncSelection({person:1,days:[],rsvp:''},restored)
  assert.equal(form.maximum,'1249.99')
  assert.equal(form.budget,'ok')
  await submitReply(endpoint,{...first,id:crypto.randomUUID(),maxCents:80000,budget:'unsure'})
  await submitReply(endpoint,{kind:'note',person:1,id:crypto.randomUUID(),note:'Hi again!'})
  const changes=(await readBoard(endpoint)).entries
  const visible=latestReplies(changes)
  assert.equal(visible.length,1)
  assert.deepEqual(visible[0].spending,{choice:'unsure',maxCents:80000})
  assert.equal(changes.filter(e=>e.spending).length,1)
  assert.equal(syncSelection(form,changes).maximum,'800')
  assert.equal(syncSelection({...form,maximum:'712',maxChanged:true},changes).maximum,'712')
  const cleared=await submitReply(endpoint,{...first,id:crypto.randomUUID(),maxCents:null,budget:'unsure'})
  assert.deepEqual(cleared.entries[0].spending,{choice:'unsure',maxCents:null})
  const declined=await submitReply(endpoint,{...first,id:crypto.randomUUID(),rsvp:'no'})
  assert.equal(declined.entries.filter(e=>e.spending).length,0)
})
test('invalid spending limits are rejected and a private choice cannot leak through a null update',async t=>{
  const {entry,server}=setup(t)
  for(const maxCents of [-1,12.9,'50',true,1000000000,{}]){
    await assert.rejects(submitReply(endpoint,{...entry,maxCents}))
  }
  assert.equal(server.read().rows.length,0)
  await submitReply(endpoint,entry)
  const next=await submitReply(endpoint,{...entry,id:crypto.randomUUID(),budget:null,maxCents:30000})
  assert.deepEqual(next.entries[0].spending,{choice:null,maxCents:30000})
  assert.equal(next.entries[1].spending,undefined)
})

test('Too Expensive hides both current and earlier amounts, keeps attendance and never enters public counts',async t=>{
  const {entry,server}=setup(t)
  await submitReply(endpoint,{...entry,maxCents:135000})
  const privateAnswer={...entry,id:crypto.randomUUID(),budget:'lower',maxCents:75000,days:[1,61]}
  await submitReply(endpoint,privateAnswer)
  await submitReply(endpoint,privateAnswer)
  const result=await readBoard(endpoint)
  assert.equal(result.entries.length,2)
  const [current]=latestReplies(result.entries)
  assert.equal(current.rsvp,'yes')
  assert.deepEqual(current.days,[1,61])
  assert.deepEqual(result.totals,{ok:0,lower:0,unsure:0})
  assert(!server.read().rows.some(row=>'spending' in row || 'budget' in row || 'maxCents' in row))
  await submitReply(endpoint,{...privateAnswer,id:crypto.randomUUID(),days:[27],budget:null,maxCents:null})
  assert(!server.read().rows.some(row=>row.spending))
  const publicAgain=await submitReply(endpoint,{...entry,id:crypto.randomUUID(),maxCents:110000})
  assert.deepEqual(publicAgain.entries[0].spending,{choice:'ok',maxCents:110000})
})
