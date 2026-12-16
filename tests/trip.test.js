import {test} from 'node:test'
import assert from 'node:assert/strict'
import {dates,windows,rank,summarize,target,costs,places} from '../trip.js'
import {pack,unpack,readEntries,publishURL,latest,replyLink,readReply} from '../sync.js'

test('calendar includes the entire summer poll and only complete allowed windows',()=>{
  assert.equal(dates.length,62)
  assert.equal(windows.length,26)
  assert.equal(windows[0].i,0)
  assert.equal(windows.at(-1).slots.at(-1),61)
  for(const w of windows){
    assert.equal(w.slots.length,5)
    assert.ok([3,4,5].includes(dates[w.i].getUTCDay()))
    assert.equal(w.slots.at(-1)-w.i,4)
  }
  assert.equal(summarize([3,28,29,27,30,31,61]),'Jul 4, Jul 28–Aug 1, Aug 31')
})

test('only full availability counts, declines are excluded and late July breaks ties',()=>{
  assert.equal(rank([])[0].i,target)
  const people=[
    {name:'Full',days:[13,14,15,16,17],rsvp:'yes'},
    {name:'Partial',days:[13,14,16,17],rsvp:'maybe'},
    {name:'Out',days:[13,14,15,16,17],rsvp:'no'}
  ]
  assert.deepEqual(rank(people)[0].people,['Full'])
  assert.equal(rank(people)[0].i,13)
})
test('flight estimates stay separate from group costs',()=>{
  assert.deepEqual(costs(8,5000,3,500,300),{group:7500,share:937.5,total:1237.5})
  assert.equal(costs(10,5000,3,500,700).share,750)
  assert.equal(costs(10,3000,2,400,300).total,780)
  assert.deepEqual(costs(12,5000,3,500,500),{group:7500,share:625,total:1125})
})
test('issue reader validates group entries, ignores duplicates, and uses the newest RSVP per person',async t=>{
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  const group={key,names:['Test person']}
  const entry={id:crypto.randomUUID(),name:group.names[0],kind:'picks',days:[27,28,29,30,31],rsvp:'yes',budget:'ok',note:'Test message'}
  const encoded=await pack(key,entry)
  assert.deepEqual(await unpack(group,encoded),entry)
  const url=publishURL(encoded)
  assert.ok(!decodeURIComponent(url.replaceAll('+',' ')).includes('Test'))
  const altered=(encoded.startsWith('a')?'b':'a')+encoded.slice(1)
  await assert.rejects(unpack(group,altered))
  await assert.rejects(unpack(group,await pack(key,{...entry,days:[62]})))
  await assert.rejects(unpack(group,await pack(key,{...entry,name:'Unknown'})))
  const issue=(payload,number)=>({body:new URL(publishURL(payload)).searchParams.get('body'),number})
  const newer=await pack(key,{...entry,id:crypto.randomUUID(),rsvp:'maybe',days:[12,18],note:''})
  const note=await pack(key,{name:entry.name,id:crypto.randomUUID(),kind:'note',note:'Hello!'})
  const data=[issue(altered,8),issue(note,7),issue(note,6),issue(newer,4),issue(encoded,2),{body:'Unrelated'}]
  t.mock.method(globalThis,'fetch',async()=>Response.json(data))
  const entries=await readEntries(group)
  assert.equal(entries.length,3)
  assert.equal(latest(entries).length,1)
  assert.equal(latest(entries)[0].rsvp,'maybe')
  assert.deepEqual(latest(entries)[0].days,[12,18])
  assert.equal(entries.filter(e=>e.note).length,2)
})
test('a forwarded link works for one person with no roster or group key',async()=>{
  const entry={id:crypto.randomUUID(),kind:'note',note:'Hello'}
  const link=await replyLink(entry,2)
  assert.deepEqual(await readReply(link),{...entry,index:2,name:'2'})
  await assert.rejects(readReply(await replyLink(entry,19)))
  await assert.rejects(readReply(link.slice(0,-10)))
})
test('old RSVP links keep availability and drop retired fields',async()=>{
  const reply={id:crypto.randomUUID(),kind:'picks',days:[28,29,30,31],rsvp:'yes',budget:'lower',note:'Hi!'}
  const legacy={...reply,place:'gallatin'}
  const decoded=await readReply(await replyLink(legacy,9))
  assert.deepEqual(decoded,{...reply,index:9,name:'9'})
  assert.equal(summarize(decoded.days),'Jul 29–Aug 1')
  const declined=await readReply(await replyLink({...legacy,rsvp:'no'},9))
  assert.deepEqual(declined.days,[])
  await assert.rejects(readReply(await replyLink({...legacy,kind:'calendar'},9)))
})

test('each home links directly to its listing without dates',()=>{
  assert.equal(places.length,6)
  for(const place of places){
    assert.equal(new URL(place.url).search,'')
    assert.ok(place.activities.length>0)
  }
  assert.equal(places.filter(p=>p.sleeps<12).length,2)
})
