// Execute the actual Apps Script locally with in-memory versions of its services.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import vm from 'node:vm'

export function receiver(testProof,oldRows=[]){
  const db=new Map(oldRows.map(row=>['reply:'+row.id,JSON.stringify(row)]))
  const properties={
    getProperties:()=>Object.fromEntries(db),
    getProperty:k=>db.get(k),
    setProperty:(k,v)=>db.set(k,v),
    deleteProperty:k=>db.delete(k)
  }
  const environment={
    PropertiesService:{getScriptProperties:()=>properties},
    LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
    ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({setMimeType:()=>JSON.parse(value)})},
    Utilities:{
      computeDigest:(algo,proof)=>createHash('sha256').update(proof).digest(),
      base64EncodeWebSafe:bytes=>bytes.toString('base64url'),
      DigestAlgorithm:{SHA_256:'sha256'}
    }
  }
  let code=readFileSync(new URL('../receiver/Code.gs',import.meta.url),'utf8')
  if(testProof)code=code.replace(/const VERIFIER = '[^']+'/, "const VERIFIER = '"+createHash('sha256').update(testProof).digest('base64url')+"'")
  vm.runInNewContext(code,environment)
  return {
    read:()=>environment.doGet(),
    write:body=>environment.doPost({postData:{contents:body}})
  }
}
