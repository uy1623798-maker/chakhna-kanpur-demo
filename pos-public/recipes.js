const websiteMenu=[
  ["Lemon Coriander Soup", [39], "Veg", "Soups", 0],
  ["Hot & Sour Veg Soup", [49], "Veg", "Soups", 1],
  ["Hot & Sour Chicken Soup", [59], "Non-Veg", "Soups", 2],
  ["Chilli Potato", [69], "Veg", "Veg starters", 3],
  ["Salt & Pepper Crispy Corn", [79], "Veg", "Veg starters", 4],
  ["Chilli Crispy Corn", [89], "Veg", "Veg starters", 5],
  ["Chilli Mushroom", [89], "Veg", "Veg starters", 6],
  ["Chilli Paneer", [99], "Veg", "Veg starters", 7],
  ["Chicken Popcorn", [139], "Non-Veg", "Chicken starters (dry)", 8],
  ["Garlic Chicken", [129], "Non-Veg", "Chicken starters (dry)", 9],
  ["Lemon Pepper Dry", [169], "Non-Veg", "Chicken starters (dry)", 10],
  ["Dragon Chicken", [129], "Non-Veg", "Chicken starters (saucy)", 11],
  ["Chicken Schezwan", [139], "Non-Veg", "Chicken starters (saucy)", 12],
  ["Chicken Fry", [149], "Non-Veg", "Chicken starters (dry)", "plate8.webp|50% 47%|340%"],
  ["Chicken Lollipop", [129, 219], "Non-Veg", "Chicken starters (saucy)", 14],
  ["Mushroom Tikka", [129], "Veg", "Veg starters", 15],
  ["Paneer Tikka", [149], "Veg", "Veg starters", 16],
  ["Chicken Tikka", [169, 229], "Non-Veg", "Chicken starters (saucy)", 17],
  ["Tandoori Chicken", [219, 399], "Non-Veg", "Chicken starters (saucy)", 18],
  ["Dragon Egg Fry", [69], "Non-Veg", "Chakhna Special", 19],
  ["Veg Fried Rice", [39, 69], "Veg", "Fried Rice", 20],
  ["Egg Fried Rice", [59, 99], "Non-Veg", "Fried Rice", 21],
  ["Chicken Fried Rice", [79, 149], "Non-Veg", "Fried Rice", 22],
  ["Schezwan Veg Fried Rice", [79, 149], "Veg", "Fried Rice", 23],
  ["Schezwan Chicken Fried Rice", [99, 169], "Non-Veg", "Fried Rice", 24],
  ["Veg Hakka Noodles", [99], "Veg", "Noodles", 25],
  ["Chicken Hakka Noodles", [119], "Non-Veg", "Noodles", 26],
  ["Honey Chilli Potato", [79], "Veg", "Veg starters", 3],
  ["Chicken Masala Fry", [179], "Non-Veg", "Chicken starters (dry)", "plate8.webp|94% 28%|480%"],
  ["Rawa Fish", [119], "Non-Veg", "Fish", "plate2.webp|10% 85%|300%"],
  ["Masala Fry Fish", [129], "Non-Veg", "Fish", "plate2.webp|45% 3%|350%"],
  ["Tandori Fish", [139], "Non-Veg", "Fish", "plate2.webp|96% 89%|340%"],
  ["Kalegi Masala Fry", [99], "Non-Veg", "Chakhna Special", "plate6.webp|8% 92%|300%"]
]
// Per plate in grams, millilitres or pieces. Stock prices are illustrative INR per kg, litre or piece.
function setPlateEstimates(outlet,fresh=false){
 if(outlet.kanpurMenuVersion>=2)return false

 const additions=[
 ['Honey','kg',0,.1,500],['Fish','kg',0,.5,320],['Semolina','kg',0,.25,60],['Liver','kg',0,.25,240],
 ['Mushroom','kg',0,.5,180],['Sweet corn','kg',0,.5,130],['Coriander','kg',0,.1,100],
 ['Noodles','kg',0,1,95],['Schezwan sauce','L',0,.25,180],['Black pepper','kg',0,.1,650],
 ['Onion','kg',0,1,40],['Capsicum','kg',0,1,90],['Garlic','kg',0,.2,210],
 ['Ginger','kg',0,.2,120],['Green chilli','kg',0,.1,90],['Spring onion','kg',0,.2,100],
 ['Cornflour','kg',0,.5,75],['Maida','kg',0,.5,45],['Soy sauce','L',0,.2,140],
 ['Red chilli sauce','L',0,.4,130],['Ketchup','L',0,.4,110],['Vinegar','L',0,.2,70],
 ['Curd','kg',0,.5,85],['Besan','kg',0,.2,100],['Lemon juice','L',0,.2,180],
 ['Mint chutney','kg',0,.25,140],['Carrot','kg',0,.5,60],['Cabbage','kg',0,.5,35],
 ['Salt','kg',0,.2,25],['Sugar','kg',0,.2,50],['Chicken wings','kg',0,1,220]
 ]
 const coating={Cornflour:20,Maida:10,Ginger:4,Garlic:7,'Green chilli':3}
 const sauce={'Soy sauce':8,'Red chilli sauce':12,Ketchup:10,Vinegar:4,'Spring onion':5,Sugar:2}
 const rice={Rice:110,'Cooking oil':16,Onion:20,Garlic:5,Carrot:20,Cabbage:25,Capsicum:15,'Spring onion':8,'Soy sauce':8,Vinegar:4,'Green chilli':2,Spices:2,Salt:2}
 const soup={Carrot:20,Cabbage:20,'Spring onion':6,Garlic:3,Ginger:3,Cornflour:7,'Cooking oil':4,'Black pepper':1,Salt:2}
 const hotSoup={...soup,'Soy sauce':6,Vinegar:7,'Red chilli sauce':7,'Green chilli':2}
 const dry={...coating,Chicken:180,'Cooking oil':24,Spices:4,Salt:2}
 const saucy={...dry,...sauce,Onion:30,Capsicum:30}
 const tikka={Curd:45,Besan:8,Onion:30,Capsicum:25,'Cooking oil':14,Ginger:5,Garlic:6,'Lemon juice':8,'Mint chutney':25,Spices:8,Salt:2}
 const noodles={Noodles:110,'Cooking oil':18,Onion:25,Garlic:6,Carrot:25,Cabbage:40,Capsicum:25,'Spring onion':8,'Soy sauce':9,Vinegar:5,'Black pepper':1,Salt:2}
 const corn={'Sweet corn':160,Cornflour:24,Garlic:6,Onion:20,Capsicum:20,'Cooking oil':22,Salt:2}
 const plates={
 'Lemon Coriander Soup':{...soup,Coriander:12,'Lemon juice':15},
 'Hot & Sour Veg Soup':{...hotSoup,Mushroom:25},
 'Hot & Sour Chicken Soup':{...hotSoup,Chicken:55},
 'Salt & Pepper Crispy Corn':{...corn,'Black pepper':3,'Green chilli':4},
 'Chilli Crispy Corn':{...corn,...sauce,'Green chilli':4},
 'Chilli Mushroom':{...coating,...sauce,Mushroom:170,Onion:30,Capsicum:30,'Cooking oil':22,Salt:2},
 'Chicken Popcorn':{...dry,Maida:28,Cornflour:25,Curd:25,Ketchup:20},
 'Lemon Pepper Dry':{...dry,'Lemon juice':16,'Black pepper':4,Onion:20},
 'Dragon Chicken':{...saucy,'Red chilli sauce':18,Garlic:10},
 'Chicken Schezwan':{...saucy,'Schezwan sauce':24},
 'Mushroom Tikka':{...tikka,Mushroom:180},
 'Chicken Tikka':{...tikka,Chicken:340,Curd:75,Spices:14},
 'Tandoori Chicken':{...tikka,Chicken:800,Curd:140,Spices:24,Garlic:18,Ginger:16,'Cooking oil':30},
 'Dragon Egg Fry':{...sauce,Eggs:2,Onion:30,Capsicum:25,Garlic:7,'Cooking oil':15,Cornflour:10,Salt:2},
 'Schezwan Veg Fried Rice':{...rice,'Schezwan sauce':24,Carrot:30,Cabbage:40},
 'Schezwan Chicken Fried Rice':{...rice,'Schezwan sauce':25,Chicken:100,'Cooking oil':20},
 'Veg Hakka Noodles':noodles,
 'Chicken Hakka Noodles':{...noodles,Chicken:90,'Cooking oil':22},
 'Chicken Fry':{...dry,Curd:20,'Lemon juice':8},
 'Chicken Masala Fry':{...dry,Onion:35,Spices:9,Curd:20},
 'Rawa Fish':{Fish:150,Semolina:25,Spices:6,'Lemon juice':8,'Cooking oil':20,Salt:2},
 'Masala Fry Fish':{Fish:170,Onion:30,Garlic:8,Spices:9,'Cooking oil':24,Salt:2},
 'Tandori Fish':{...tikka,Fish:180},
 'Kalegi Masala Fry':{Liver:150,Onion:35,Garlic:8,Ginger:5,Spices:8,'Cooking oil':20,Salt:2},
 'Honey Chilli Potato':{...coating,...sauce,Potato:240,Cornflour:30,Onion:25,Capsicum:20,'Cooking oil':28,Spices:3,Salt:2,Honey:10},
 'Paneer Tikka':{Paneer:150,Curd:40,Besan:8,Onion:35,Capsicum:30,'Cooking oil':12,Ginger:4,Garlic:5,'Lemon juice':6,'Mint chutney':25,Spices:7,Salt:2},
 'Chicken Fried Rice':{...rice,Chicken:100,'Cooking oil':20},
 'Chilli Potato':{...coating,...sauce,Potato:240,Cornflour:30,Onion:25,Capsicum:20,'Cooking oil':28,Spices:3,Salt:2},
 'Chicken Lollipop':{'Chicken wings':220,Garlic:8,Ginger:5,'Soy sauce':6,'Red chilli sauce':20,Vinegar:4,Maida:18,Cornflour:22,'Cooking oil':26,Spices:5,Salt:2},
 'Egg Fried Rice':{...rice,Eggs:2,'Cooking oil':20},
 'Chilli Paneer':{...coating,...sauce,Paneer:120,Onion:30,Capsicum:30,'Cooking oil':20,Spices:3,Salt:2},
 'Garlic Chicken':{...coating,...sauce,Chicken:180,Garlic:20,Onion:30,Capsicum:20,'Cooking oil':23,Spices:4,Salt:2},
 'Veg Fried Rice':{...rice,Carrot:30,Cabbage:40,Capsicum:25}
 }
 // Append only. Saved tickets reference product and ingredient array positions.
 const {products,stock}=outlet
 for(const p of products){
  if(p.name==='Chilli Chicken')p.archived=true
  if(p.name==='Dragon Egg')p.name='Dragon Egg Fry'
 }

 for(const [name,unit,qty,min,cost] of additions){
  if(!stock.some(s=>s.name===name))stock.push({name,unit,qty,min,cost,estimated:true})
 }
 for(const p of products)while(p.recipe.length<stock.length)p.recipe.push(0)
 for(const [name,prices,diet,cat] of websiteMenu){
  const original=products.find(p=>p.name===name)
  const primary=name==='Chicken Lollipop'?0:prices.length-1
  prices.forEach((price,j)=>{
   const label=j===primary?name:name+' (Option '+(j+1)+')'
   let p=j===primary?original:products.find(x=>x.name===label)
   if(!p){
    p={name:label,price,cat,extra:7}
    products.push(p)
   }
   Object.assign(p,{menuName:name,price,cat})
   if(name==='Chicken Lollipop')p.name=name+(j?' (6 pcs)':' (3 pcs)')
   if(!fresh&&p.recipe?.some(Boolean))return
   const scale=name==='Chicken Lollipop'?(j===0?1:2):j===primary?1:0.5
   const plate={...plates[name],Packaging:1}
   p.recipe=stock.map(s=>{
    const amount=(plate[s.name]||0)*(s.name==='Packaging'?1:scale)
    return s.unit==='pcs'?amount:amount/1000
   })
   p.estimated=true
  })
 }
 outlet.kanpurMenuVersion=2
 return true
}
if(typeof module!=='undefined')module.exports=setPlateEstimates
