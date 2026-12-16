// Encrypt the public snapshot before it goes into permanent Git history.
import {createCipheriv,createDecipheriv,createECDH,createHash,hkdfSync,randomBytes} from 'node:crypto'
const recipient='BI3/9okTaRn23v07c3LgO48JMXccd3S9xlpn2/JbXCquCeRq/y/s+HCk10ySeqdS98o/aFs4Zgy8WU2XMiojOFw='
const key=(pair,peer,salt)=>hkdfSync('sha256',pair.computeSecret(Buffer.from(peer,'base64')),salt,'blyth27/snapshot/v1',32)
export const checksum=text=>createHash('sha256').update(text).digest('hex')

export function seal(text,publicKey=recipient){
  const pair=createECDH('prime256v1')
  const ephemeral=pair.generateKeys('base64')
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',key(pair,publicKey,iv),iv)
  const body=Buffer.concat([cipher.update(text,'utf8'),cipher.final()])
  return {version:2,checksum:checksum(text),ephemeral,iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),body:body.toString('base64')}
}

export function openSnapshot(snapshot,secret){
  const pair=createECDH('prime256v1')
  pair.setPrivateKey(createHash('sha256').update('blyth27/backup/v1/'+secret).digest())
  const iv=Buffer.from(snapshot.iv,'base64')
  const cipher=createDecipheriv('aes-256-gcm',key(pair,snapshot.ephemeral,iv),iv)
  cipher.setAuthTag(Buffer.from(snapshot.tag,'base64'))
  return Buffer.concat([cipher.update(snapshot.body,'base64'),cipher.final()]).toString('utf8')
}
