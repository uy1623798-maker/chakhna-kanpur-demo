import './check-menu.mjs'
import {mkdirSync,copyFileSync,readdirSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
for (const file of readdirSync('.', {withFileTypes:true})) {
  if(file.isFile() && !file.name.startsWith('.') && /\.(html|css|js|webp|png|jpg|mp4|svg|woff2|xml|ico|txt|json)$/i.test(file.name) && file.name!=='vercel.json')
    copyFileSync(file.name,'dist/'+file.name)
}

import {cpSync,rmSync} from 'node:fs'
rmSync('dist/pos',{recursive:true,force:true})
cpSync('pos-public','dist/pos',{recursive:true})
