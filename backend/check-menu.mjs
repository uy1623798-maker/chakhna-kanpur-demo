import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import prices from './prices.mjs'
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
const menu=JSON.parse(read('order.js').split('const menu = ')[1].split(';')[0])
const register=JSON.parse(read('pos-public/recipes.js').split('const websiteMenu=')[1].split('// Per plate')[0])
assert.deepEqual(menu,register,'Website and register menus differ')
assert.deepEqual(menu.map(d=>d.slice(0,2)),prices,'Website and checkout prices differ')
const html=read('menu.html').split('class="price-list"')[1].split('</details>')[0]
for(const [name,rates] of prices){
 const line=html.split('<div>').find(v=>v.startsWith('<span>'+name.replaceAll('&','&amp;')+'<')||v.startsWith('<span>'+name+' ('))
 assert(line,'Missing printed dish: '+name)
 assert.deepEqual([...line.matchAll(/₹(\d+)/g)].map(m=>Number(m[1])),rates,name)
}
