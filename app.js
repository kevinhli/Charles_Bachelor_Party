import {config,lineup,places,photos,dates,range,longDay,target,windows,summarize,rank,costs,statuses,budgets} from './trip.js'
import {unlock,pack,unpack,publishURL,readEntries,latest,replyLink,readReply} from './sync.js'

const $ = s=>document.querySelector(s)
const all = s=>[...document.querySelectorAll(s)]
const plural = (n,word)=>n+' '+word+(n===1?'':'s')
const photo = i=>'assets/photos/'+photos[i][0]+'.webp'
const setText = (selector,txt)=>{ $(selector).textContent=txt }
const base = location.origin+location.pathname
const params = new URLSearchParams(location.hash.slice(1))
const pendingInvite=params.get('invite')
const incoming=params.get('deliver')
const forwardedReply=params.get('reply')
if(pendingInvite || incoming || forwardedReply) history.replaceState(null,'',location.pathname)
function read(k,store='localStorage'){
  try{return window[store].getItem('blyth27-'+k)}catch{return null}
}
function save(k,v,store='localStorage'){
  try{window[store].setItem('blyth27-'+k,v);return true}catch{return false}
}
const blank = ()=>({days:[],rsvp:'',budget:'',person:-1,note:'',message:''})
let draft=blank(), stored=true
try{Object.assign(draft,JSON.parse(read('draft')))}catch{ /* Start fresh */ }
delete draft.place // Ignore a destination left in a draft from an older version.
const names=()=>group?.names??lineup
let group, secret, entries=[], replies=[], pending, expanded=false, checking=false, loaded=false
let current='dates', photoIndex=0
const own=()=>replies.find(e=>e.name===names()[draft.person])
const dirty=()=>draft.days.length||draft.budget||draft.note||draft.rsvp
function persist(){
  stored=save('draft',JSON.stringify(draft))
  status()
}
function matchesPosted(saved){
  return saved && saved.rsvp===draft.rsvp && !draft.note &&
    (draft.rsvp==='no'||(saved.budget===draft.budget &&
      summarize(saved.days)===summarize(draft.days)))
}
function status(){
  const saved=own()
  setText('#draft-info',!stored?'Storage blocked. Keep this tab open.':matchesPosted(saved)?'✓ RSVP posted':dirty()?'Draft · Not posted yet':'')
  setText('#submit-rsvp span',saved?'Review updated RSVP':'Review RSVP')
  $('#resume').hidden=!pending||pending.forwarded||pending.index!==draft.person||pending.kind!=='picks'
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
  if(id==='home')id='dates'
  if(next || id==='dates') current=id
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
  if(/^#(invite|reply)=/.test(location.hash))location.reload()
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
function tile(i){
  return `<button type="button" data-photo="${i}"><img loading="lazy" src="${photo(i)}" alt="${photos[i][1]}"></button>`
}
function setMotion(paused){
  document.body.classList.toggle('paused',paused)
  const control=$('#motion')
  control.title=paused?'Resume motion':'Pause motion'
  control.setAttribute('aria-label',control.title)
  control.querySelector('path').setAttribute('d',paused?'M6 4v16l13-8z':'M8 5v14m8-14v14')
}
setMotion(read('motion')==='paused')
$('#motion').onclick=()=>{
  const paused=!document.body.classList.contains('paused')
  setMotion(paused)
  save('motion',paused?'paused':'playing')
}
let touchX
$('#viewer img').addEventListener('touchstart',e=>{touchX=e.changedTouches[0].clientX},{passive:true})
$('#viewer img').addEventListener('touchend',e=>{
  const delta=e.changedTouches[0].clientX-touchX
  if(Math.abs(delta)>52)gallery(photoIndex+(delta>0?-1:1))
},{passive:true})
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
  if(el.matches('button[data-person]')){
    if(switchName(Number(el.dataset.person)))go('dates')
  }
})
function outside(e){
  const b=e.target.getBoundingClientRect()
  return e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom
}

const targetWindow=windows.find(w=>w.i===target)
setText('#target',targetWindow.label)
$('.calendars').innerHTML=['July','August'].map((m,index)=>{
  const start=index*31
  return `<div class="month" ${index?'hidden':''} aria-label="${m} 2027">
  <div class="grid">${['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=>'<span>'+d+'</span>').join('')}
  ${'<span></span>'.repeat(dates[start].getUTCDay())}
  ${dates.slice(start,start+31).map((d,j)=>`<button type="button" data-day="${start+j}" class="${start+j<5?'holiday':''}">${j+1}</button>`).join('')}</div>
  <button type="button" class="text" data-full="${index}">Select all of ${m}</button></div>`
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
  const declined=draft.rsvp==='no'
  $('#availability').hidden=declined
  $('#options').hidden=declined
  $('.rsvp-picks').classList.toggle('declined',declined)
  $('#target').setAttribute('aria-pressed',targetWindow.slots.every(d=>draft.days.includes(d)))
  $('#all').setAttribute('aria-pressed',draft.days.length===dates.length)
  setText('#selection',declined?'':draft.days.length?summarize(draft.days):'Dates undecided')
  const ranked=rank(replies)
  setText('#rank-info',replies.length?'Ranked by full-trip availability. Small numbers show daily totals.':'Wednesday, Thursday or Friday starts.')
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
  if(month!==undefined){
    all('.month').forEach((el,i)=>el.hidden=i!==+month)
    all('[data-month]').forEach((el,i)=>el.setAttribute('aria-pressed',i===+month))
  }
  if(b.dataset.full!==undefined)changeDays(Array.from({length:31},(_,i)=>31*b.dataset.full+i))
  if(start!==undefined){
    const w=windows.find(w=>w.i===+start)
    if(draft.rsvp==='no'){draft.rsvp='';updateFields()}
    changeDays(w.slots)
    $('[data-window="'+start+'"]').focus({preventScroll:true})
  }
})
$('#target').onclick=()=>changeDays(targetWindow.slots)
$('#all').onclick=()=>changeDays(dates.map((_,i)=>i))
$('#clear').onclick=()=>{draft.days=[];persist();updateDates()}
$('#more').onclick=()=>{expanded=!expanded;updateDates(); if(!expanded)$('#rank').scrollIntoView({block:'center'})}

const external=(url,title)=>`<a href="${url}" target="_blank" rel="noreferrer">${title} ↗</a>`
$('.stays').innerHTML=places.map((p,i)=>`<article>
  <div class="house-photo"><img loading="lazy" alt="${p.house}" src="assets/stays/${p.id}.webp">${i?'':'<strong>★ Charlie’s pick</strong>'}</div>
  <h3>${p.town}</h3><div class="location">${p.state} · ${external(p.url,i?'Airbnb':'Vrbo')}</div>
  <strong>${p.sleeps}${p.id==='red'?'+':''} guests · ${p.rooms} bedrooms · ${p.beds} beds</strong>
  <p>${p.description}</p>
  <strong class="capacity" hidden>Too small for this group</strong>
  <details><summary>Activities &amp; house rules</summary>
    <ul>${p.activities.map(a=>'<li>'+external(a[1],a[0])+'</li>').join('')}</ul>
    <p>${p.evening}</p><p><b>Before booking</b> · ${p.caution}</p>
  </details>
</article>`).join('')
const cardElements=all('.stays article')

// Wide screens use the panel margins. On small screens each print belongs
// to a particular heading or photo, keeping it clear of the adjacent controls.
function placePhoto(anchor, photoName, shape, slot, extra=''){
  const parent=typeof anchor==='string'?$(anchor):anchor
  const index=photos.findIndex(([name])=>name===photoName)
  parent.insertAdjacentHTML('beforeend',tile(index))
  const button=parent.lastElementChild
  button.className='print '+shape+' '+slot+' '+extra
}
placePhoto('#dates > .section-heading','shades','round','east')
placePhoto('#options','sail','stamp','west')
placePhoto('#dates','falls','arch','east-low','wide-only')
placePhoto('.date-groups .section-heading','lookout','patch','west-low')
placePhoto('#stays .section-heading','hike','arch','east')
placePhoto(cardElements[0],'rim','patch','west')
placePhoto(cardElements[2],'rocks','stamp','east-low')
placePhoto(cardElements[4],'summit','round','west-low')
placePhoto(cardElements[5],'peaks','print-photo','east-end','wide-only')
placePhoto('#budget .section-heading','lanterns','stamp','east')
placePhoto('#budget','overlook','round','west','wide-only')
placePhoto('#budget > fieldset','coffee','print-photo','east-low')
placePhoto('#crew .section-heading','wheel','patch','east')
placePhoto('#crew','together','arch','west','wide-only')
placePhoto('#messages .section-heading','engaged','arch','east')
placePhoto('#message-form','hug','round','west')

$('#guests').onchange=e=>{
  $('#calculator input').value=e.target.value
  calculate()
}
function showCapacity(people){
  $('#guests').value=people
  cardElements.forEach((card,i)=>{
    const tooSmall=people>places[i].sleeps
    card.classList.toggle('unavailable',tooSmall)
    card.querySelector('.capacity').hidden=!tooSmall
  })
}

const usd=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:Number.isInteger(n)?0:2})
const controls=[
  ['People splitting costs',8,12,1,8],['House for 4 nights',3000,5000,50,5000],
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
  showCapacity(people)
  const {group,share,total}=costs(...values)
  $('#bill').innerHTML=[['House',home],['Vehicles',cars*rate],['Groceries & drinks',1000],['Shared by '+people,group],['Your share',share],['Your flight',flight],['Per person',total]].map(([label,value])=>`<div><dt>${label}</dt><dd>${usd(value)}</dd></div>`).join('')
}
$('#calculator').oninput=calculate
calculate()
$('#feedback').innerHTML=Object.entries(budgets).map(([v,label])=>`<button class="line" value="${v}">${label}</button>`).join('')
for(const [key,label] of Object.entries(budgets))$('#cost-answer').add(new Option(label,key))
$('#cost-answer').onchange=e=>{draft.budget=e.target.value;persist();feedback()}
function feedback(){
  $('#cost-answer').value=draft.budget
  all('#feedback button').forEach(b=>b.setAttribute('aria-pressed',b.value===draft.budget))
  setText('#feedback-count',replies.length?'Group feedback · '+Object.entries(budgets).map(([k,v])=>v+' ('+replies.filter(r=>r.budget===k).length+')').join(' · '):'')
}
all('#feedback button').forEach(b=>b.onclick=()=>{
  if(draft.rsvp==='no'){draft.rsvp='';updateFields();updateDates()}
  draft.budget=draft.budget===b.value?'':b.value
  persist();feedback()
})

function crew(){
  const roles=['Groom','Best man','Brother of the groom','Brother of the groom']
  const expanded=$('#roster details')?.open
  const received=[], waiting=[], later=[]
  names().forEach((name,i)=>{
    const reply=replies.find(r=>r.name===name)
    const answer=reply && {yes:'Going',maybe:'Maybe',no:'Can’t make it'}[reply.rsvp]
    const availability=reply && reply.rsvp!=='no' ? summarize(reply.days)||'Dates undecided' : ''
    const row=`<li>
      ${i===0?tile(3):'<span class="initial" aria-hidden="true">'+name[0]+'</span>'}
      <div><strong>${name}</strong><span>${roles[i]||(i<8?'Groomsman':'Friend')}</span></div>
      ${reply?`<span class="answer ${reply.rsvp}">${answer}</span>`:''}
      ${availability?`<span class="free-days"><svg aria-hidden="true"><use href="#calendar"/></svg>${availability}</span>`:''}
      <button data-person="${i}" class="text" aria-label="${reply?'Edit RSVP for':'RSVP as'} ${name}">${reply?'Edit':'RSVP'}</button>
    </li>`
    if(reply)received.push(row)
    else if(i<8)waiting.push(row)
    else later.push(row)
  })
  const list=rows=>`<ul>${rows.join('')}</ul>`
  const sections=[]
  if(received.length)sections.push(`<section class="responses"><h3>RSVPs &amp; availability</h3>${list(received)}</section>`)
  if(waiting.length){
    if(loaded)sections.push('<h3>Awaiting reply</h3>')
    sections.push(list(waiting))
  }
  if(later.length)sections.push(`<details ${expanded?'open':''}><summary>Additional invitees (${later.length})</summary>${list(later)}</details>`)
  if(!group)sections.unshift('<button class="text" id="roster-invite">Open invite to see RSVPs &amp; dates</button>')
  $('#roster').innerHTML=sections.join('')
  if(!group)$('#roster-invite').onclick=access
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
  if(!thread.childElementCount)thread.textContent=!group?'Open your invite to read the thread.':loaded?'No messages yet.':'Messages haven’t loaded yet.'
}
function render(){
  updateDates();feedback();crew();messages();status()
  if(group){
    $('.group-bar').hidden=false
    setText('#summary',loaded?replies.filter(e=>e.rsvp==='yes').length+' in · '+replies.filter(e=>e.rsvp==='maybe').length+' maybe · '+replies.filter(e=>e.rsvp==='no').length+' out':'Group RSVPs')
  }
}
function updateFields(){
  all('.names').forEach(el=>{
    el.replaceChildren(new Option('Choose your name',''))
    names().forEach((name,i)=>el.add(new Option(name,String(i))))
    el.value=names()[draft.person]?String(draft.person):''
  })
  all('[name=attend]').forEach(input=>input.checked=draft.rsvp===input.value)
  $('#rsvp-form textarea').value=draft.note
  $('#message-form textarea').value=draft.message
  setText('#invite',group?'Group invite':'Open invite')
}
function switchName(index){
  if(draft.person===index){
    if(!own() || dirty())return true
  }else if(draft.person>=0){
    if((draft.message || (dirty() && !matchesPosted(own()))) && !confirm('Switch names and clear this draft?')){
      updateFields()
      return false
    }
    draft=blank()
  }
  draft.person=index
  const previous=own()
  if(previous && !dirty()){
    for(const k of ['days','rsvp','budget'])draft[k]=previous[k]
  }
  updateFields();persist();render()
  return true
}
all('.names').forEach(el=>el.onchange=()=>switchName(el.value===''?-1:Number(el.value)))
all('[name=attend]').forEach(input=>input.onchange=()=>{
  draft.rsvp=input.value
  persist();updateDates()
})
$('#rsvp-form textarea').oninput=e=>{draft.note=e.target.value;persist()}
$('#message-form textarea').oninput=e=>{draft.message=e.target.value;persist()}
function access(){
  setText('#access-description',group?'Only share this link with the crew.':'Paste the full link from Kevin to see group responses.')
  setText('#access-status','')
  const input=$('#access-form input')
  input.readOnly=!!group
  input.value=group?base+'#invite='+secret:''
  $('#remember').checked=!!read('invite')
  setText('#access-form button',group?'Copy invite link':'Open invite')
  $('#access').showModal()
}
$('#invite').onclick=access
$('#remember').onchange=e=>{
  if(group)save('invite',e.target.checked?secret:'')
}
async function copy(text,target,success){
  try{
    await navigator.clipboard.writeText(text)
    setText(target,success)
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
  if(draft.name && draft.person<0)draft.person=names().indexOf(draft.name)
  delete draft.name
  updateFields();render()
  await refresh()
}
$('#access-form').onsubmit=async e=>{
  e.preventDefault()
  if(group)return copy(base+'#invite='+secret,'#access-status','Invite copied.')
  try{
    const s=$('#access-form input').value.trim()
    const key=new URLSearchParams(s.split('#').pop()).get('invite')||s
    setText('#access-status','Opening invite…')
    await connect(key)
    if($('#remember').checked)save('invite',key)
    $('#access').close()
    if(pending && $('#send').open)await review(pending)
  }catch{setText('#access-status','Check the link and try again.')}
}
function checkPosted(){
  if(!pending || !entries.some(e=>e.id===pending.id))return false
  setText('#confirmation','✓ Posted to the group')
  $('#publish').hidden=true
  if(!pending.forwarded && pending.index===draft.person){
    const field=pending.kind==='picks'?'note':'message'
    if(draft[field].trim()===pending.note)draft[field]=''
    persist();updateFields()
  }
  pending=null
  status()
  return true
}
async function refresh(){
  if(!group||checking)return
  checking=true
  $('#refresh').disabled=true
  setText('#sync-state','Refreshing…')
  try{
    entries=await readEntries(group)
    replies=latest(entries)
    loaded=true
    setText('#sync-state','')
    render()
    if(!checkPosted() && pending && $('#send').open) setText('#confirmation','Not posted yet. Check again after saving on GitHub.')
  }catch{
    setText('#sync-state',loaded?'Offline · Showing last results':'Couldn’t load replies. Try again later.')
    if(pending)setText('#confirmation','Couldn’t verify the post. Try again later.')
  }finally{
    checking=false;$('#refresh').disabled=false
  }
}
$('#refresh').onclick=refresh
$('#verify').onclick=()=>{setText('#confirmation','Checking…');refresh()}
$('#unlock-reply').onclick=access
$('#resume').onclick=()=>review(pending)
let followingGitHub=false
$('#github').onclick=()=>{followingGitHub=true}
window.addEventListener('focus',()=>{
  if(followingGitHub && pending && $('#send').open){
    followingGitHub=false
    refresh()
  }
})
function preview(entry){
  const {index,kind,note,days,rsvp,budget}=entry
  const parts=[names()[index]||'Guest '+(index+1)]
  if(kind==='picks'){
    parts.push(statuses[rsvp])
    if(rsvp!=='no')parts.push(summarize(days)||'Dates undecided',budgets[budget])
  }
  parts.push(note)
  setText('#preview',parts.filter(Boolean).join('\n'))
}
async function review(entry){
  const {index,forwarded,...payload}=entry
  pending=entry
  status()
  const yourReply=index===1
  const name=names()[index]
  const type=entry.kind==='picks'?'RSVP':'message'
  const url=base+'#reply='+await replyLink(payload,index)
  $('#github').removeAttribute('href')
  if(group)$('#github').href=publishURL(await pack(group.key,{...payload,name}))
  setText('#send h2',forwarded?'Post this '+type+'?':type==='RSVP'?'Your RSVP':'Your message')
  preview(entry)
  $('#proxy').hidden=!!forwarded || yourReply
  $('#direct').hidden=!group
  $('#direct').classList.toggle('primary',!!forwarded || yourReply)
  $('#unlock-reply').hidden=!!group || (!forwarded && !yourReply)
  $('#verify').hidden=!group
  $('#publish').hidden=false
  setText('#confirmation','')
  $('#copy-reply').onclick=()=>copy(url,'#confirmation','Copied. Paste the link in a private message to Kevin.')
  $('#native').hidden=!navigator.share
  $('#native').onclick=async()=>{
    try{
      await navigator.share({title:'Charlie’s trip',text:'My '+type+' for Charlie’s trip',url})
      setText('#confirmation','Kevin can post your reply from that link.')
    }catch(e){if(e.name!=='AbortError')$('#copy-reply').click()}
  }
  checkPosted()
  if(!$('#send').open)$('#send').showModal()
}
async function submit(event){
  event.preventDefault()
  const picks=event.target.id==='rsvp-form'
  const note=(picks?draft.note:draft.message).trim()
  if(!picks && !note){$('#message-form textarea').value='';$('#message-form textarea').reportValidity();return}
  if(!names()[draft.person])return
  const entry={index:draft.person,note,kind:picks?'picks':'note'}
  if(picks){
    const fields=draft.rsvp==='no'?blank():draft
    Object.assign(entry,{rsvp:draft.rsvp,days:fields.days,budget:fields.budget})
  }
  const same=pending && !pending.forwarded && Object.keys(entry).every(k=>JSON.stringify(pending[k])===JSON.stringify(entry[k]))
  entry.id=same?pending.id:crypto.randomUUID()
  await review(entry)
}
$('#message-form').onsubmit=submit
$('#rsvp-form').onsubmit=submit
render()
updateFields()
const id=location.hash.slice(1)
show(id||'dates',!!id)
const key=pendingInvite || read('invite','sessionStorage') || read('invite')
try{
  if(key)await connect(key)
  if(forwardedReply)await review({...await readReply(forwardedReply),forwarded:true})
  else if(group && incoming){
    const entry=await unpack(group,incoming)
    await review({...entry,index:names().indexOf(entry.name),forwarded:true})
  }
}catch{
  access()
  setText('#access-status',forwardedReply||incoming?'Incomplete reply link. Ask for a new copy.':'Invalid invite. Ask Kevin for the full link.')
}
