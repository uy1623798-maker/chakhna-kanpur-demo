if (!location.hostname.endsWith('.github.io') && location.protocol.startsWith('http')) {
  fetch('/api/auth/me',{cache:'no-store'}).then(async response=>{
    if(!response.ok) return
    const {customer}=await response.json()
    const link = document.createElement('a')
    link.href='account.html'
    link.textContent=customer?'My account':'Sign in / Account'
    document.querySelector('.explore-nav')?.append(link)
  }).catch(()=>{})
}
