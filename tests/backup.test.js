import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createECDH,createHash,randomBytes} from 'node:crypto'
import {seal,openSnapshot} from '../receiver/backup.mjs'

test('the daily backup requires the organizer key and detects tampering',()=>{
  const secret=randomBytes(32).toString('base64url')
  const pair=createECDH('prime256v1')
  pair.setPrivateKey(createHash('sha256').update('blyth27/backup/v1/'+secret).digest())
  const text=JSON.stringify({note:'A message for the group',days:[0,20]})
  const snapshot=seal(text,pair.getPublicKey('base64'))
  assert.equal(openSnapshot(snapshot,secret),text)
  assert(!JSON.stringify(snapshot).includes('A message'))
  assert.throws(()=>openSnapshot(snapshot,'another key'))
  assert.throws(()=>openSnapshot({...snapshot,body:snapshot.body.slice(4)},secret))
})
