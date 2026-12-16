import {config,places,photos,dates,range,longDay,target,windows,summarize,rank,costs,statuses,budgets} from './trip.js'
import {unlock,pack,unpack,publishURL,readEntries,latest} from './sync.js'

const $ = s=>document.querySelector(s)
const all = s=>[...document.querySelectorAll(s)]
const plural = (n,word)=>n+' '+word+(n===1?'':'s')
const photo = i=>'assets/photos/'+photos[i][0]+'.webp'
const setText = (selector,txt)=>{ $(selector).textContent=txt }
const base = location.origin+location.pathname
const params = new URLSearchParams(location.hash.slice(1))
const pendingInvite=params.get('invite')
const incoming=params.get('deliver')
if(pendingInvite || incoming) history.replaceState(null,'',location.pathname)
function read(k,store='localStorage'){
  try{return window[store].getItem('blyth27-'+k)}catch{return null}
}
function save(k,v,store='localStorage'){
  try{window[store].setItem('blyth27-'+k,v);return true}catch{return false}
}
const blank = ()=>({days:[],rsvp:'maybe',place:'',budget:'',name:'',note:'',message:''})
let draft=blank(), stored=true
try{Object.assign(draft,JSON.parse(read('draft')))}catch{ /* Start fresh */ }
let group, secret, entries=[], replies=[], pending, expanded=false, checking=false, loaded=false
let current='dates', photoIndex=0
const chosen=()=>places.find(p=>p.id===draft.place)
const own=()=>replies.find(e=>e.name===draft.name)
const dirty=()=>draft.days.length||draft.place||draft.budget||draft.note||draft.rsvp!=='maybe'
function persist(){
  stored=save('draft',JSON.stringify(draft))
  setText('#draft-info',stored?'Draft kept on this device. Share to update the group.':'Storage unavailable. Share before closing this tab.')
}
function clock(){
  const time=Math.max(0,Math.floor((Date.parse(config.start)-Date.now())/1000))
  const parts=[Math.floor(time/86400),Math.floor(time/3600)%24,Math.floor(time/60)%60,time%60]
  setText('#trip-date',range(target,target+4)+', 2027'+(config.confirmed?'':' · Tentative'))
  if(!time) setText('#clock-label',config.confirmed?'Departure day has arrived':'The tentative date has passed')
  $('#clock').innerHTML=parts.map((x,i)=>`<div><b>${String(x).padStart(2,'0')}</b>${['Days','Hours','Mins','Secs'][i]}</div>`).join('<i>:</i>')
}
clock()
setInterval(clock,1000)

// Keep the wedding site's one-section-at-a-time navigation, including deep links.
function show(id,scroll=true){
  const next=all('.panel').find(el=>el.id===id)
  if(next)current=id
  all('.panel').forEach(el=>el.hidden=el.id!==current)
  all('nav a').forEach(a=>{
    if(a.hash==='#'+current && id!=='home')a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  })
  if(scroll) (next?$('.stage'):$('#home')).scrollIntoView({block:'start'})
}
function go(id){
  $('dialog[open]')?.close()
  if(location.hash!=='#'+id)history.pushState(null,'','#'+id)
  show(id)
}
window.addEventListener('popstate',()=>{
  if(location.hash.startsWith('#invite='))location.reload()
  else show(location.hash.slice(1)||'home')
})
window.addEventListener('scroll',()=>{
  const scrolled=scrollY>$('.landscape').offsetHeight*.65
  $('header').classList.toggle('scrolled',scrolled)
  if(scrolled && !$('nav [aria-current]')) $('nav a[href="#'+current+'"]').setAttribute('aria-current','page')
  if(!scrolled) $('nav [aria-current]')?.removeAttribute('aria-current')
},{passive:true})
function gallery(i){
  photoIndex=(i+photos.length)%photos.length
  $('#viewer img').src=photo(photoIndex)
  $('#viewer img').alt=photos[photoIndex][1]
  setText('#viewer span',photos[photoIndex][1]+'  ·  '+(photoIndex+1)+' / '+photos.length)
  if(!$('#viewer').open)$('#viewer').showModal()
}
$('.gallery').innerHTML=photos.map(([,alt],i)=>`<button data-photo="${i}"><img loading="lazy" src="${photo(i)}" alt="${alt}"></button>`).join('')
$('#viewer div button').onclick=()=>gallery(photoIndex-1)
$('#viewer div button:last-child').onclick=()=>gallery(photoIndex+1)
$('#viewer').onkeydown=e=>{
  if(e.key==='ArrowRight')gallery(photoIndex+1)
  if(e.key==='ArrowLeft')gallery(photoIndex-1)
}
document.addEventListener('click',e=>{
  const el=e.target.closest('a,button,dialog')
  if(!el)return
  if(el.matches('a[href^="#"]') && !(e.ctrlKey||e.metaKey||e.shiftKey)){
    e.preventDefault();go(el.hash.slice(1))
  }
  if(el.matches('.dismiss')||e.target.matches('dialog') && outside(e)) el.closest('dialog').close()
  if(el.hasAttribute('data-photo'))gallery(Number(el.dataset.photo))
  if(el.dataset.section)go(el.dataset.section)
  if(el.hasAttribute('data-review'))review()
})
function outside(e){
  const b=e.target.getBoundingClientRect()
  return e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom
}

$('.calendars').innerHTML=['July','August'].map((m,index)=>{
  const start=index*31
  return `<div class="month"><h3>${m} 2027</h3>
  <div class="grid">${['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=>'<span>'+d+'</span>').join('')}
  ${'<span></span>'.repeat(dates[start].getUTCDay())}
  ${dates.slice(start,start+31).map((d,j)=>`<button data-day="${start+j}" class="${start+j<5?'holiday':''}">${j+1}</button>`).join('')}</div>
  <button class="text" data-month="${index}">Select all of ${m}</button></div>`
}).join('')
function updateDates(){
  all('[data-day]').forEach((button,i)=>{
    const selected=draft.days.includes(i)
    const count=replies.filter(r=>r.rsvp!=='no'&&r.days.includes(i)).length
    button.setAttribute('aria-pressed',selected)
    button.setAttribute('aria-label',longDay(dates[i])+(i<5?', holiday weekend':'')+(count?', '+count+' free':''))
    button.title=button.getAttribute('aria-label')
    button.innerHTML=(i%31+1)+(count?'<small>'+count+'</small>':'')
  })
  setText('#selection',draft.days.length?plural(draft.days.length,'day')+' selected':'No dates selected')
  const ranked=rank(replies)
  setText('#rank-info',replies.length?'Ranked by the number of people free for all five days. Small numbers on the calendar show daily availability.':'Try a five-day stretch below. As RSVPs come in, the best matches will move to the top.')
  $('#rank').innerHTML=ranked.slice(0,expanded?ranked.length:3).map(w=>{
    const checked=w.slots.every(i=>draft.days.includes(i))
    return `<div class="window">
      <div><b>${w.label}</b><span>${w.days}${w.holiday?' · Holiday':w.i===target?' · Target':''}</span></div>
      <div>${replies.length?w.people.length+' free':''}</div>
      <button class="line" data-window="${w.i}" aria-pressed="${checked}" aria-label="${checked?'Remove':'Add'} ${w.label}">${checked?'✓ Added':'+ Add'}</button>
      ${w.people.length?'<span class="who">'+w.people.join(', ')+'</span>':''}
    </div>`
  }).join('')
  setText('#more',expanded?'Show top three':'See all '+ranked.length+' date options')
  $('#more').setAttribute('aria-expanded',expanded)
}
function changeDays(slots){
  const next=new Set(draft.days)
  const remove=slots.every(i=>next.has(i))
  slots.forEach(i=>remove?next.delete(i):next.add(i))
  draft.days=[...next].sort((a,b)=>a-b)
  persist();updateDates()
}
$('#dates').addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  const {day,month,window:start}=b.dataset
  if(day!==undefined)changeDays([+day])
  if(month!==undefined)changeDays(Array.from({length:31},(_,i)=>31*month+i))
  if(start!==undefined){
    const w=windows.find(w=>w.i===+start)
    changeDays(w.slots)
    $('[data-window="'+start+'"]').focus({preventScroll:true})
  }
})
$('#all').onclick=()=>{draft.days=dates.map((_,i)=>i);persist();updateDates()}
$('#clear').onclick=()=>{draft.days=[];persist();updateDates()}
$('#more').onclick=()=>{expanded=!expanded;updateDates(); if(!expanded)$('#rank').scrollIntoView({block:'center'})}

const external=(url,title)=>`<a href="${url}" target="_blank" rel="noreferrer">${title} ↗</a>`
$('.stays').innerHTML=places.map((p,i)=>`<article>
  <div class="house-photo"><img loading="lazy" alt="${p.house}" src="assets/stays/${p.id}.webp">${i?'':'<strong>★ Charlie’s pick</strong>'}</div>
  <h3>${p.town}</h3><div class="location">${p.state} · ${external(p.url,i?'Airbnb':'Vrbo')}</div>
  <strong>${p.sleeps}${p.id==='red'?'+':''} guests · ${p.rooms} bedrooms · ${p.beds} beds</strong>
  <p>${p.description}</p>
  <details><summary>Activities &amp; house rules</summary>
    <ul>${p.activities.map(a=>'<li>'+external(a[1],a[0])+'</li>').join('')}</ul>
    <p>${p.evening}</p><p><b>Before booking</b> · ${p.caution}</p>
  </details>
  <div class="voting"><button class="line" data-vote="${p.id}"></button><span></span></div>
</article>`).join('')
function votes(){
  all('[data-vote]').forEach((b,i)=>{
    const yes=b.dataset.vote===draft.place
    const voters=replies.filter(r=>r.place===b.dataset.vote && r.rsvp!=='no')
    b.textContent=yes?'✓ My pick':'Vote here'
    b.setAttribute('aria-pressed',yes)
    b.setAttribute('aria-label','Vote for '+places[i].town)
    b.nextElementSibling.textContent=loaded?plural(voters.length,'vote'):''
  })
  setText('#vote',chosen()?'Your pick · '+chosen().town:'No destination selected')
}
all('[data-vote]').forEach(b=>b.onclick=()=>{
  draft.place=b.dataset.vote===draft.place?'':b.dataset.vote
  persist();votes()
})

const usd=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:Number.isInteger(n)?0:2})
const controls=[
  ['People splitting costs',8,10,1,8],['House for 4 nights',3000,5000,50,5000],
  ['Rental vehicles',2,3,1,3],['Per vehicle',400,500,10,500],['Your round-trip flight',300,700,25,500]
]
$('#calculator').innerHTML=controls.map(([text,min,max,step,value],i)=>`<label>${text}<output></output><input type="range" min="${min}" max="${max}" step="${step}" value="${Number(read('cost'+i))||value}"></label>`).join('')
function calculate(){
  const values=all('#calculator input').map((el,i)=>{
    const n=+el.value
    save('cost'+i,n)
    el.previousElementSibling.value=[0,2].includes(i)?n:usd(n)
    return n
  })
  const [people,home,cars,rate,flight]=values
  const {group,share,total}=costs(...values)
  $('#bill').innerHTML=[['House',home],['Vehicles',cars*rate],['Groceries & drinks',1000],['Shared by '+people,group],['Your share',share],['Your flight',flight],['Per person',total]].map(([label,value])=>`<div><dt>${label}</dt><dd>${usd(value)}</dd></div>`).join('')
}
$('#calculator').oninput=calculate
calculate()
$('#feedback').innerHTML=Object.entries(budgets).map(([v,label])=>`<button class="line" value="${v}">${label}</button>`).join('')
function feedback(){
  all('#feedback button').forEach(b=>b.setAttribute('aria-pressed',b.value===draft.budget))
  setText('#feedback-count',replies.length?'Group feedback · '+Object.entries(budgets).map(([k,v])=>v+' ('+replies.filter(r=>r.budget===k).length+')').join(' · '):'')
}
all('#feedback button').forEach(b=>b.onclick=()=>{
  draft.budget=draft.budget===b.value?'':b.value
  persist();feedback()
})

function crew(){
  if(!group){
    $('#roster').innerHTML='<p class="notice">Use the private group invite to see names and RSVPs. <button class="text">Open invite</button></p>'
    $('#roster button').onclick=access
    return
  }
  const roles=['Groom','Best man','Brother of the groom','Brother of the groom']
  const rows=group.names.map((name,i)=>{
    const reply=replies.find(r=>r.name===name)
    return `<li><div><strong>${name}</strong>${i<8?'<span>'+(roles[i]||'Groomsman')+'</span>':''}</div><span>${reply?statuses[reply.rsvp]:i===2||i===3?'Unlikely':i>=8?'Invite later':'Awaiting reply'}</span></li>`
  })
  $('#roster').innerHTML=`<div class="lineup"><h3>Wedding party</h3><ul>${rows.slice(0,8).join('')}</ul></div><details><summary>Additional invitees (10)</summary><ul>${rows.slice(8).join('')}</ul></details>`
}
function messages(){
  const thread=$('#thread')
  thread.replaceChildren()
  for(const entry of entries.filter(e=>e.note)){
    const post=document.createElement('article')
    const name=document.createElement('b'), when=document.createElement('time'), p=document.createElement('p')
    name.textContent=entry.name
    when.dateTime=entry.created
    when.textContent=new Date(entry.created).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
    p.textContent=entry.note
    post.append(name,when,p);thread.append(post)
  }
  if(!thread.childElementCount)thread.textContent=!group?'Open the group invite to read and share messages.':loaded?'No messages yet.':'Messages haven’t loaded yet.'
}
function render(){
  updateDates();votes();feedback();crew();messages()
  if(group){
    $('.group-bar').hidden=false
    setText('#summary',loaded?replies.filter(e=>e.rsvp==='yes').length+' in · '+replies.filter(e=>e.rsvp==='maybe').length+' maybe · '+replies.filter(e=>e.rsvp==='no').length+' out':'Group RSVPs')
  }
}
function updateFields(){
  all('.names').forEach(el=>{
    el.replaceChildren(new Option(group?'Choose your name':'Open the group invite',''))
    group?.names.forEach(n=>el.add(new Option(n,n)))
    el.value=group?draft.name:''
    el.required=!!group
  })
  $('#attendance').value=draft.rsvp
  $('#submit-rsvp').firstChild.textContent=group?'Share my RSVP ':'Open invite to share '
  $('#rsvp-form textarea').value=draft.note
  $('#message-form textarea').value=draft.message
  $('#access-form input').readOnly=!!group
  setText('#invite',group?'Copy group invite':'Open invite')
}
function reviewLines(){
  const out=draft.rsvp==='no'
  const fields=out?[]:[['dates','Dates',summarize(draft.days)],['stays','Destination',chosen()?.town],['budget','Budget',budgets[draft.budget]]]
  $('.review-lines').innerHTML=fields.map(([to,label,value])=>`<div><div><b>${label}</b><span>${value||'No preference yet'}</span></div><button type="button" data-section="${to}" class="text">${value?'Edit':'Add'}</button></div>`).join('')
  if(out)setText('.review-lines','Your availability, destination and budget preference will be left out of the group totals.')
  if(own()) setText('#draft-info','Sharing replaces your previous RSVP. Messages stay in the thread.')
  if(!group) setText('#draft-info','Open the group invite to add your name and share. You can make your picks first.')
  if(!stored)setText('#draft-info','Your device has blocked draft storage. Share before closing this tab.')
}
function review(){
  updateFields();persist();reviewLines()
  $('#review').showModal()
}
for(const [key,label] of Object.entries(statuses)) $('#attendance').add(new Option(label,key))
$('#attendance').onchange=e=>{draft.rsvp=e.target.value;persist();reviewLines()}
$('#rsvp-form textarea').oninput=e=>{draft.note=e.target.value;persist()}
$('#message-form textarea').oninput=e=>{draft.message=e.target.value;persist()}
all('.names').forEach(el=>{
  el.onpointerdown=e=>{if(!group){e.preventDefault();access()}}
  el.onchange=()=>{
    if(!group)return
    const before=draft.name
    const next=el.value
    const previous=replies.find(e=>e.name===next)
    if(before && next!==before && (dirty()||draft.message) && !confirm('Switch names and clear the previous person’s draft?')){
      el.value=before;return
    }
    if(before && next!==before)draft=blank()
    if(previous && (!dirty()||confirm('Load the last shared RSVP for '+next+' instead of your current picks?'))){
      for(const k of ['days','rsvp','place','budget'])draft[k]=previous[k]
    }
    draft.name=next
    updateFields();persist();render();reviewLines()
  }
})
function access(){
  const desc=group?'Anyone with this link can see the roster and submit responses. Only share it with the crew.':'Kevin’s link unlocks the names, messages and votes. You can explore the planner and make picks without it.'
  setText('#access-description',desc)
  setText('#access-status','')
  $('#access-form input').value=group?base+'#invite='+secret:''
  setText('#access-form button',group?'Copy invite link':'Open invite')
  $('#access').showModal()
}
$('#invite').onclick=access
async function copy(text,target){
  try{
    await navigator.clipboard.writeText(text)
    setText(target,'Copied. Only share this link with its intended recipient.')
  }catch{
    const box=document.createElement('textarea')
    box.value=text;box.readOnly=true
    setText(target,'Copy this link manually.')
    $(target).appendChild(box);box.select()
  }
}
async function connect(key){
  group=await unlock(key)
  secret=key
  save('invite',key,'sessionStorage')
  if(!group.names.includes(draft.name))draft.name=''
  updateFields();render()
  await refresh()
}
$('#access-form').onsubmit=async e=>{
  e.preventDefault()
  if(group)return copy(base+'#invite='+secret,'#access-status')
  try{
    const s=$('#access-form input').value.trim()
    const key=new URLSearchParams(s.split('#').pop()).get('invite')||s
    setText('#access-status','Opening invite…')
    await connect(key)
    $('#access').close()
    if($('#review').open)reviewLines()
  }catch{setText('#access-status','That invite didn’t open. Copy the complete link from Kevin and try again.')}
}
async function refresh(){
  if(!group||checking)return
  checking=true
  $('#refresh').disabled=true
  setText('#sync-state','Checking GitHub…')
  try{
    entries=await readEntries(group)
    replies=latest(entries)
    loaded=true
    setText('#sync-state','')
    render()
    if(pending){
      if(entries.some(e=>e.id===pending.id)){
        setText('#confirmation','Saved to the group. Your response is on GitHub.')
        $('#publish').hidden=true
        if(pending.name===draft.name){
          const field=pending.kind==='picks'?'note':'message'
          if(draft[field].trim()===pending.note)draft[field]=''
          persist();updateFields()
        }
        pending=null
      }else setText('#confirmation','Not on GitHub yet. After you press Create, allow a moment and check again.')
    }
  }catch{
    setText('#sync-state','Can’t reach GitHub. '+(loaded?'Showing the last results.':'Try Refresh later.'))
    if(pending)setText('#confirmation','Couldn’t verify the post. Try again later.')
  }finally{
    checking=false;$('#refresh').disabled=false
  }
}
$('#refresh').onclick=refresh
$('#verify').onclick=()=>{setText('#confirmation','Checking…');refresh()}
window.addEventListener('focus',()=>{if(pending && $('#send').open)refresh()})
function send(entry,encoded,forwarded=false){
  pending=entry
  const url=base+'#invite='+secret+'&deliver='+encoded
  $('#review').close()
  setText('#send h2',forwarded?'Post for the group?':entry.kind==='note'?'Share message':'Share RSVP')
  const parts=[entry.name]
  if(entry.kind==='picks')parts.push(statuses[entry.rsvp],summarize(entry.days),places.find(p=>p.id===entry.place)?.town,budgets[entry.budget])
  parts.push(entry.note)
  setText('#preview',parts.filter(Boolean).join(' · '))
  $('#github').href=publishURL(encoded)
  $('#proxy').hidden=forwarded
  $('#publish').hidden=entries.some(e=>e.id===entry.id)
  setText('#confirmation',$('#publish').hidden?'Already saved to the group.':'')
  $('#copy-reply').onclick=()=>copy(url,'#confirmation')
  $('#native').hidden=!navigator.share
  $('#native').onclick=async()=>{
    try{await navigator.share({title:'Charlie’s trip response for Kevin',url})}
    catch(e){if(e.name!=='AbortError')await copy(url,'#confirmation')}
  }
  $('#send').showModal()
}
async function submit(event){
  event.preventDefault()
  if(!group)return access()
  const picks=event.target.id==='rsvp-form'
  const note=(picks?draft.note:draft.message).trim()
  if(!picks && !note){$('#message-form textarea').value='';$('#message-form textarea').reportValidity();return}
  const entry={name:draft.name,id:crypto.randomUUID(),note,kind:picks?'picks':'note'}
  if(picks){
    const fields=draft.rsvp==='no'?blank():draft
    Object.assign(entry,{rsvp:draft.rsvp,days:fields.days,place:fields.place,budget:fields.budget})
    if(own() && !confirm('Update the shared RSVP for '+draft.name+'?'))return
  }
  send(entry,await pack(group.key,entry))
}
$('#message-form').onsubmit=submit
$('#rsvp-form').onsubmit=submit
render()
updateFields()
const id=location.hash.slice(1)
show(id||'home',!!id)
const key=pendingInvite || read('invite','sessionStorage')
if(key){
  try{
    await connect(key)
    if(incoming)send(await unpack(group,incoming),incoming,true)
  }catch{
    access();setText('#access-status',group?'This response link is invalid or incomplete.':'This invite is invalid. Request a new copy of the full link.')
  }
}
