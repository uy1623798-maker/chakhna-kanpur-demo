import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
const derive=promisify(scrypt)
export const secret=()=>randomBytes(24).toString('base64url')
async function key(password,salt){
 return derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})
}
export async function hash(password){
 const salt=secret()
 return salt+':'+(await key(password,salt)).toString('hex')
}
export async function matches(password,encoded){
 const [salt,hex]=encoded?.split(':')??['dummy','00'.repeat(64)]
 return timingSafeEqual(await key(password,salt),Buffer.from(hex,'hex')) && !!encoded
}
