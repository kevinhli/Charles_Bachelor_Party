import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {latest} from '../sync.js'
import {readBoard,submitReply,mergeEntries} from '../board.js'
import {receiver} from './receiver-fixture.js'

const endpoint='https://example.invalid/exec'
async function setup(t){
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  const group={key,names:['Test guest'],proof:randomBytes(32).toString('base64url')}
  const server=receiver(group.proof)
  const entry={kind:'picks',id:crypto.randomUUID(),name:'Test guest',days:[30,31],rsvp:'yes',note:'A private message',budget:'ok'}
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    assert.equal(url,endpoint)
    assert.equal(init.credentials,'omit')
    if(init.method!=='POST')return Response.json(server.read())
    assert.ok(!init.body.includes(entry.name) && !init.body.includes(entry.note))
    return Response.json(server.write(init.body))
  })
  return {group,server,entry}
}
test('server acknowledges an encrypted reply and retries do not duplicate it',async t=>{
  const {group,server,entry}=await setup(t)
  const receipt=await submitReply(endpoint,group,entry)
  await submitReply(endpoint,group,entry)
  assert.equal(server.read().rows.length,1)
  assert(!JSON.stringify(server.read()).includes(group.proof))
  assert.deepEqual(await readBoard(endpoint,group),[receipt])
  const comment={id:crypto.randomUUID(),kind:'note',name:entry.name,note:'Another reply'}
  await submitReply(endpoint,group,comment)
  const update={...entry,id:crypto.randomUUID(),days:[10]}
  await submitReply(endpoint,group,update)
  const feed=await readBoard(endpoint,group)
  assert.equal(feed.length,3)
  assert.equal(latest(mergeEntries(feed,[receipt])).length,1)
  assert.equal(feed.find(e=>e.id===comment.id).note,comment.note)
})
test('invalid invite proofs are refused and test writes leave the board untouched',async t=>{
  const {group,server,entry}=await setup(t)
  assert.equal(server.write('{}').error,'denied')
  assert.equal(server.write('oops').error,'invalid')
  await assert.rejects(submitReply(endpoint,{...group,proof:'A'.repeat(43)},entry))
  await submitReply(endpoint,group,entry,true)
  assert.deepEqual(server.read().rows,[])
})
test('a broken response cannot be mistaken for a saved reply',async t=>{
  const {group,entry}=await setup(t)
  globalThis.fetch.mock.mockImplementation(async()=>Response.json({saved:crypto.randomUUID(),time:Date.now()}))
  await assert.rejects(submitReply(endpoint,group,entry))
  await assert.rejects(readBoard(endpoint,group))
})
