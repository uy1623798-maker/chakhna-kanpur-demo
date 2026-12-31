const fs=require('fs'),path=require('path'),build=require('esbuild').buildSync
process.chdir(path.resolve(__dirname,'..'))
const opts={nodePaths:[path.join(__dirname,'node_modules')],bundle:true,minify:true}
const source=['pos-src/admin.jsx','pos-src/Matches.jsx','pos-src/channels.jsx',...['reports','app','counter'].map(n=>'pos-public/'+n+'.js')].map(p=>fs.readFileSync(p,'utf8')).join('\n')
const names=[...new Set([...source.matchAll(/['"]([a-z][a-z0-9-]*)['"]/g)].map(m=>m[1].replace(/(^|-)([a-z0-9])/g,(_,a,b)=>b.toUpperCase())).filter(k=>Array.isArray(require('lucide').icons[k])))]
console.log('Bundling POS with',names.length,'icons')
build({...opts,stdin:{contents:'import {createIcons,'+names+'} from "lucide";const icons={'+names+'};window.lucide={icons,createIcons:()=>createIcons({icons})}',resolveDir:process.cwd()},outfile:'pos-public/pos-icons.js'})
build({...opts,entryPoints:['pos-src/admin.jsx'],outfile:'pos-public/admin.js'})

build({...opts,entryPoints:['pos-src/pickup.jsx'],outfile:'pos-public/pickup.js',legalComments:'inline'})
