// This job needs no invite or guest data in clear text. Export only stored packets.
import {writeFile} from 'node:fs/promises'
import {config} from '../trip.js'

if(!config.receiver){
  console.log('Receiver is not configured.')
  process.exit(0)
}
if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(config.receiver))throw Error('Check the deployment URL')
const response=await fetch(config.receiver,{signal:AbortSignal.timeout(30000)})
if(!response.ok)throw Error('Cannot read the response archive')
const {version,rows}=await response.json()
if(version!==1||!Array.isArray(rows))throw Error('Invalid archive')
const packets=rows.map(({id,time,data})=>{
  if(!/^[a-f0-9-]{36}$/.test(id) || !Number.isSafeInteger(time) || !/^[A-Za-z0-9_-]{40,3400}$/.test(data))throw Error('Invalid packet')
  return {id,time,data}
})
if(packets.length)await writeFile('board.json',JSON.stringify({version,rows:packets},null,2)+'\n')
