import {readFile,writeFile} from 'node:fs/promises'
import {config} from '../trip.js'
import {checksum,seal} from './backup.mjs'

if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(config.receiver))throw Error('Check the deployment URL')
const response=await fetch(config.receiver,{signal:AbortSignal.timeout(30000)})
if(!response.ok)throw Error('Cannot read the response archive')
const {version,rows,totals}=await response.json()
if(version!==2||!Array.isArray(rows)||!totals)throw Error('Invalid archive')
const text=JSON.stringify({version,rows,totals})
const previous=await readFile('previous.json','utf8').catch(()=>null)
if(rows.length && (!previous || JSON.parse(previous).checksum!==checksum(text))){
  await writeFile('board.json',JSON.stringify(seal(text),null,2)+'\n')
}
