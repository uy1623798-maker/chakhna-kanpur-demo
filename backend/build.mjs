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

// Combine the classic scripts in document order. Inline handlers rely on global names.
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
const readPos=name=>readFileSync('dist/pos/'+name,'utf8')
let html=readPos('index.html'),login=readPos('login.html')
const scripts=[...html.matchAll(/<script defer[^>]*src="([\w.-]+\.js)\?[^"]+"><\/script>/g)]
const styles=[...html.matchAll(/<link rel="?stylesheet"? href="([\w.-]+\.css)\?[^"]+">/g)]
if(!scripts.length||!styles.length)throw Error('Missing POS entry assets')
for(const [ext,tags] of [['js',scripts],['css',styles]]){
 const content=tags.map(([,file])=>readPos(file)).join(ext==='js'?'\n;\n':'\n')
 const key=createHash('sha256').update(content).digest('hex').slice(0,16)
 const asset='pos-'+key+'.'+ext
 writeFileSync('dist/pos/'+asset,content)
 const tag=ext==='js'?'<script defer fetchpriority="high" src="'+asset+'"></script>':'<link rel="stylesheet" href="'+asset+'">'
 tags.forEach(([original],i)=>{html=html.replace(original,i?'':tag)})
 login=login.replace('</head>','<link rel="prefetch" href="'+asset+'">\n</head>')
}
writeFileSync('dist/pos/index.html',html)
writeFileSync('dist/pos/login.html',login)
