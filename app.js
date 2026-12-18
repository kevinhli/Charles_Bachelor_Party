import {config,lineup,relationships,controls,bounds,places,photos,dates,longDay,target,months,toggleDays,summarize,costs,statuses,budgetOptions} from './trip.js?v=10'
import {submitReply,readBoard,guestNotes,latestReplies,sameAvailability,syncSelection,matchesSubmission,maximumText} from './board.js?v=10'

const $ = s=>document.querySelector(s)
const all = s=>[...document.querySelectorAll(s)]
const photo = i=>'assets/photos/'+photos[i][0]+'.webp'
const setText = (selector,txt)=>{ $(selector).textContent=txt }
// Ignore and immediately strip secrets from old bookmarks.
function stripOldLink(){
  if(/^#(invite|reply|deliver)=/.test(location.hash)) history.replaceState(null,'',location.pathname)
}
stripOldLink()
for(const storage of ['sessionStorage','localStorage']){
  try{window[storage].removeItem('blyth27-invite')}catch{}
}
function read(k){
  try{return localStorage.getItem('blyth27-'+k)}catch{return null}
}
function save(k,v){
  try{localStorage.setItem('blyth27-'+k,v);return true}catch{return false}
}
const blank = ()=>({days:[],rsvp:'',budget:'',maximum:'',person:-1,note:''})
const drafts=new Map()
let draft=blank(), stored=true
try{Object.assign(draft,JSON.parse(read('draft')))}catch{ /* Start fresh */ }
delete draft.place
if(!Object.hasOwn(statuses,draft.rsvp))draft.rsvp=''
// Bring an unfinished note over from the former standalone form.
if(!draft.note && draft.message){
  draft.note=draft.message
  delete draft.message
}
let entries=[], replies=[], pending, checking=false, loaded=false
let current='dates', photoIndex=0
let sending=false,lastRefresh=0,boardRevision=0
const own=()=>replies.find(e=>e.person===draft.person)
const dirty=()=>draft.days.length||draft.budget||draft.maximum||draft.note||draft.rsvp
function persist(){
  stored=save('draft',JSON.stringify(draft))
  status()
}
function matchesPosted(saved){
  return sameAvailability(draft,saved) && (draft.rsvp==='no'||(!draft.budgetChanged && !draft.maxChanged))
}
function noteOnly(){
  if(!draft.note.trim())return false
  // A greeting alone must never change attendance, availability or budget.
  return matchesPosted(own()) || (!draft.rsvp && !draft.days.length && !draft.budgetChanged && !draft.budget && !draft.maximum)
}
function status(){
  const saved=own()
  const answered=saved?.rsvp
  const postingNote=noteOnly()
  all('[name=attend]').forEach(input=>input.required=!postingNote)
  setText('#draft-info',!stored?'Storage blocked. Keep this tab open.':answered && matchesPosted(saved) && !draft.note?'✓ RSVP shared with the group':dirty()?'Draft saved in this browser · Not shared yet':'')
  setText('#submit-rsvp span',postingNote?'Review message':answered?'Review updated RSVP':'Review RSVP')
  $('#resume').hidden=!pending||pending.person!==draft.person||pending.kind!=='picks'
}
const lastDay=dates[target+4]
setText('#trip-date',longDay(dates[target])+' – '+longDay(lastDay)+', '+lastDay.getUTCFullYear())
if(config.confirmed) setText('#clock-label','Trip countdown')
function clock(){
  const time=Math.max(0,Math.floor((Date.parse(config.start)-Date.now())/1000))
  const parts=[Math.floor(time/86400),Math.floor(time/3600)%24,Math.floor(time/60)%60,time%60]
  if(!time) setText('#clock-label',config.confirmed?'Departure day has arrived':'The tentative date has passed')
  $('#clock').innerHTML=parts.map((x,i)=>`<div><b>${String(x).padStart(2,'0')}</b>${['Days','Hours','Mins','Secs'][i]}</div>`).join('<i>:</i>')
}
clock()
setInterval(clock,1000)

// Keep the wedding site's one-section-at-a-time navigation, including deep links.
function show(id,scroll=true){
  if(id==='messages'){
    id='crew'
    history.replaceState(null,'','#crew')
  }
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
  stripOldLink()
  show(location.hash.slice(1)||'home')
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
  if(!sending && (el.matches('.dismiss')||e.target.matches('dialog') && outside(e))) el.closest('dialog').close()
  if(el.hasAttribute('data-photo'))gallery(Number(el.dataset.photo))
  if(el.dataset.section){
    go(el.dataset.section)
    if(el.dataset.guest){
      const row=$('#roster [data-guest="'+el.dataset.guest+'"]')
      row?.scrollIntoView({block:'center'})
    }
  }
  if(el.matches('button[data-person]')){
    if(switchName(Number(el.dataset.person)))go('dates')
  }
})
function outside(e){
  const b=e.target.getBoundingClientRect()
  return e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom
}

$('.calendars').innerHTML=months.map(({name,days,offset},i)=>`
  <div class="calendar" role="group" aria-labelledby="month-${i}">
    <div class="month-heading">
      <strong id="month-${i}">${name} 2027</strong>
      <button type="button" class="text" data-full="${i}"></button>
    </div>
    <div class="grid">
      ${['Su','Mo','Tu','We','Th','Fr','Sa'].map(day=>'<span aria-hidden="true">'+day+'</span>').join('')}
      ${'<span aria-hidden="true"></span>'.repeat(offset)}
      ${days.map(d=>`<button type="button" data-day="${d}" aria-label="${longDay(dates[d])}">${dates[d].getUTCDate()}</button>`).join('')}
    </div>
  </div>`).join('')

function updateDates(){
  const declined=draft.rsvp==='no'
  $('#availability').hidden=declined
  $('#options').hidden=declined
  $('#max-budget').disabled=declined || budgetChoice()==='lower'
  $('.rsvp-picks').classList.toggle('declined',declined)
  const selected=new Set(draft.days)
  all('[data-day]').forEach(button=>button.setAttribute('aria-pressed',selected.has(+button.dataset.day)))
  all('[data-full]').forEach(button=>{
    const {name,days}=months[button.dataset.full]
    button.textContent=days.every(d=>selected.has(d))?'Clear '+name:'Select all of '+name
  })
  $('#clear').hidden=!selected.size
  setText('#selection',summarize(draft.days)||'None selected')
}
$('.calendars').addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(!button)return
  const {day,full}=button.dataset
  draft.days=toggleDays(draft.days,day!==undefined?[+day]:months[full].days)
  persist()
  updateDates()
})
$('#clear').onclick=()=>{draft.days=[];persist();updateDates()}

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
placePhoto('#availability .section-heading','lookout','patch','west-low')
placePhoto('#stays .section-heading','hike','arch','east')
placePhoto(cardElements[0],'rim','patch','west')
placePhoto(cardElements[2],'rocks','stamp','east-low')
placePhoto(cardElements[4],'summit','round','west-low')
placePhoto(cardElements[5],'peaks','print-photo','east-end','wide-only')
placePhoto('#budget .section-heading','lanterns','stamp','east')
placePhoto('#budget','overlook','round','west','wide-only')
placePhoto('.budget-footer','coffee','print-photo','east-low')
placePhoto('#crew .section-heading','wheel','patch','east')
placePhoto('#crew','together','arch','west','wide-only')
placePhoto('#crew','engaged','arch','east-low','wide-only')
placePhoto('#crew','hug','round','west-low','wide-only')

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
const [low,high]=bounds
all('.cost-range').forEach(el=>el.textContent=usd(low.total)+'–'+usd(high.total)+' per person')
setText('#estimate-basis','The low end splits '+usd(low.group)+' among '+controls[0][2]+' people and adds a '+usd(controls[4][1])+' flight. The high end splits '+usd(high.group)+' among '+controls[0][1]+' people and adds a '+usd(controls[4][2])+' flight.')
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
$('#cost-answer').innerHTML=Object.entries(budgetOptions).map(([value,label])=>
  `<label><input type="radio" name="budget" value="${value}"><span>${label}</span></label>`).join('')
function budgetChoice(){
  // A null choice preserves earlier private feedback during date-only edits.
  const value=draft.budgetChanged?draft.budget:own()?.spending?.choice
  return Object.hasOwn(budgetOptions,value)?value:null
}
function feedback(){
  const choice=budgetChoice()
  all('#cost-answer input').forEach(el=>el.checked=el.value===choice)
  const privateAnswer=choice==='lower'
  $('#private-budget').hidden=!privateAnswer
  $('.maximum').hidden=privateAnswer
  $('#max-budget').disabled=privateAnswer || draft.rsvp==='no'
  // A previously private answer blocks publishing a new maximum until explicitly changed.
  const saved=own()
  const needsChoice=saved && saved.rsvp!=='no' && !saved.spending && !choice && draft.maximum
  $('#max-budget').setCustomValidity(needsChoice?'Choose a budget answer to share a new maximum.':'')
}
$('#cost-answer').onchange=e=>{
  draft.budgetChanged=true
  draft.budget=e.target.value
  persist();feedback()
}
$('#max-budget').oninput=e=>{
  draft.maximum=e.target.value
  draft.maxChanged=draft.maximum!==maximumText(own())
  persist();feedback()
}

function spendingSummary(spending){
  if(!spending || spending.choice==='lower')return ''
  const answer=budgetOptions[spending.choice]
  const maximum=spending.maxCents==null?'':usd(spending.maxCents/100)+' max'
  return [answer,maximum].filter(Boolean).join(' · ')
}

function crew(){
  const expanded=$('#roster details')?.open
  const groups={
    yes:{label:'Accepted',rows:[]},
    no:{label:'Declined',rows:[]}
  }
  const waiting=[], later=[]
  const notes=guestNotes(entries)
  lineup.forEach((name,i)=>{
    const saved=replies.find(r=>r.person===i)
    const reply=saved?.rsvp?saved:null
    const group=reply && groups[reply.rsvp]
    const availability=reply && reply.rsvp!=='no' ? summarize(reply.days)||'Dates undecided' : ''
    const budget=spendingSummary(reply?.spending)
    const row=`<li data-guest="${i}">
      ${i===0?tile(3):'<span class="initial" aria-hidden="true">'+name[0]+'</span>'}
      <div class="guest-name"><strong>${name}</strong><span>${relationships[i]}</span></div>
      ${reply?`<span class="answer ${reply.rsvp}">${group.label}</span>`:''}
      ${availability?`<span class="free-days"><svg aria-hidden="true"><use href="#calendar"/></svg>${availability}</span>`:''}
      ${budget?`<span class="crew-budget"><span>Budget</span> ${budget}</span>`:''}
      <button data-person="${i}" class="text" aria-label="${reply?'Edit RSVP for':'RSVP as'} ${name}">${reply?'Edit':'RSVP'}</button>
    </li>`
    if(reply)group.rows.push(row)
    else if(saved || i<8 || notes.has(i))waiting.push(row)
    else later.push(row)
  })
  const list=rows=>`<ul>${rows.join('')}</ul>`
  const sections=[]
  const totals=[]
  if(loaded){
    for(const [key,{label,rows}] of Object.entries(groups)){
      totals.push(`${rows.length} ${label.toLowerCase()}`)
      sections.push(`<section class="responses" aria-labelledby="crew-${key}">
        <h3 id="crew-${key}">${label} <span>(${rows.length})</span></h3>
        ${rows.length?list(rows):''}
      </section>`)
    }
  }
  setText('#summary',loaded?totals.join(' · '):'Group RSVPs')
  if(waiting.length){
    if(loaded)sections.push(`<h3>Awaiting reply <span>(${waiting.length})</span></h3>`)
    sections.push(list(waiting))
  }
  if(later.length)sections.push(`<details ${expanded?'open':''}><summary>Potential guests (${later.length})</summary>${list(later)}</details>`)
  $('#roster').innerHTML=sections.join('')
  for(const [person,items] of notes){
    const row=$('#roster [data-guest="'+person+'"]')
    const container=document.createElement('div')
    container.className='guest-notes'
    for(const entry of items){
      const post=document.createElement('blockquote')
      const when=document.createElement('time'), body=document.createElement('p')
      when.dateTime=entry.created
      when.textContent=new Date(entry.created).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
      body.textContent=entry.note
      post.append(body,when)
      container.append(post)
    }
    row.append(container)
  }
}
function render(){
  updateDates();feedback();crew();status()
}
function updateFields(){
  all('.names').forEach(el=>{
    el.replaceChildren(new Option('Choose your name',''))
    lineup.forEach((name,i)=>el.add(new Option(name,String(i))))
    el.value=lineup[draft.person]?String(draft.person):''
  })
  all('[name=attend]').forEach(input=>input.checked=draft.rsvp===input.value)
  $('#rsvp-form textarea').value=draft.note
  $('#max-budget').value=draft.maximum
}
function switchName(index){
  if(draft.person!==index){
    if(draft.person>=0){
      drafts.set(draft.person,draft)
      draft=drafts.get(index)??blank()
    }
    draft.person=index
    pending=null
  }
  draft=syncSelection(draft,entries)
  updateFields();persist();render()
  return true
}
all('.names').forEach(el=>el.onchange=()=>switchName(el.value===''?-1:Number(el.value)))
all('[name=attend]').forEach(input=>input.onchange=()=>{
  draft.rsvp=input.value
  persist();updateDates()
})
$('#rsvp-form textarea').oninput=e=>{draft.note=e.target.value;persist()}
function checkPosted(){
  if(!pending || !entries.some(e=>matchesSubmission(e,pending)))return false
  const picks=pending.kind==='picks'
  setText('#send h2',picks?'RSVP saved':'Message posted')
  setText('#confirmation',pending.note?'Posted under '+lineup[pending.person]+' on The Crew.':'Shared with the group.')
  $('#publish').hidden=true
  const result=$('#results')
  result.textContent='View The Crew'
  result.dataset.section='crew'
  result.dataset.guest=pending.person
  result.hidden=false
  if(pending.person===draft.person){
    if(picks){
      draft.savedId=pending.id
      draft.budgetChanged=false
      draft.maxChanged=false
      draft.maximum=maximumText(own())
      draft.budget=own()?.spending?.choice||''
      draft.days=[...pending.days]
    }
    if(draft.note.trim()===pending.note){
      draft.note=draft.message||''
      delete draft.message
    }
    persist();updateFields();feedback()
  }
  pending=null
  status()
  return true
}
function displayEntries(next){
  const changed=!loaded || JSON.stringify(next)!==JSON.stringify(entries)
  entries=next
  boardRevision++
  replies=latestReplies(entries)
  loaded=true
  if(changed){
    const synced=syncSelection(draft,entries)
    if(synced!==draft){
      draft=synced
      persist()
      updateFields()
    }
    render()
  }
  checkPosted()
}
async function refresh(silent=false){
  if(sending || checking)return
  checking=true
  const revision=boardRevision
  $('#refresh').disabled=true
  if(!silent)setText('#sync-state','Refreshing…')
  try{
    const board=await readBoard(config.receiver)
    // Discard a response that was fetched before a submission finished.
    if(revision!==boardRevision)return
    displayEntries(board.entries)
    lastRefresh=Date.now()
    setText('#sync-state','')
  }catch{
    if(revision===boardRevision)setText('#sync-state',loaded?'Offline · Showing last results':'Couldn’t load replies. Tap Refresh to retry.')
  }finally{
    checking=false
    $('#refresh').disabled=false
  }
}
$('#refresh').onclick=()=>refresh()
$('#resume').onclick=()=>$('#rsvp-form').requestSubmit()
const autoRefresh=()=>{
  if(!document.hidden && Date.now()-lastRefresh>15000)refresh(true)
}
document.addEventListener('visibilitychange',autoRefresh)
setInterval(autoRefresh,60000)
$('#post').onclick=async()=>{
  if(sending||!pending)return
  sending=true
  $('#post').disabled=true
  $('#send .dismiss').disabled=true
  setText('#confirmation','Saving…')
  try{
    const receipt=await submitReply(config.receiver,pending)
    displayEntries(receipt.entries)
    setText('#sync-state','')
  }catch{
    // A connection can drop after storage. Read back the same ID before offering retry.
    try{
      const board=await readBoard(config.receiver)
      displayEntries(board.entries)
      setText('#sync-state','')
    }catch{ /* Keep the draft and the same submission ID. */ }
    if(pending)setText('#confirmation','Couldn’t confirm the save. Your draft is here. Tap submit to retry.')
  }finally{
    sending=false
    $('#post').disabled=false
    $('#send .dismiss').disabled=false
  }
}
$('#send').oncancel=e=>{if(sending)e.preventDefault()}
function preview(entry){
  const {person,kind,note,days,rsvp,budget}=entry
  const parts=[lineup[person]]
  if(kind==='picks'){
    parts.push(statuses[rsvp])
    if(rsvp!=='no'){
      const summary=spendingSummary({choice:budget,maxCents:entry.maxCents})
      parts.push(summarize(days)||'Dates undecided',summary && 'Budget · '+summary)
      if(budget==='lower')parts.push('Please message Charles separately. Your budget answer stays private.')
    }
  }
  parts.push(note)
  setText('#preview',parts.filter(Boolean).join('\n'))
}
function review(entry){
  pending=entry
  status()
  const picks=entry.kind==='picks'
  setText('#send h2',picks?'Your RSVP':'Message for Charles and the Crew')
  preview(entry)
  $('#results').hidden=true
  $('#publish').hidden=false
  setText('#post',picks?(own()?.rsvp?'Update RSVP':'Submit RSVP'):'Post message')
  setText('#confirmation','')
  checkPosted()
  if(!$('#send').open)$('#send').showModal()
}
function submit(event){
  event.preventDefault()
  const picks=!noteOnly()
  const note=draft.note.trim()
  if(!lineup[draft.person])return
  const entry={person:draft.person,note,kind:picks?'picks':'note'}
  if(picks){
    const declined=draft.rsvp==='no'
    const budget=declined?'':budgetChoice()
    const maxCents=declined || budget==='lower' || !draft.maximum?null:Math.round(Number(draft.maximum)*100)
    Object.assign(entry,{rsvp:draft.rsvp,days:declined?[]:draft.days,budget,maxCents})
  }
  const same=pending && Object.keys(entry).every(k=>JSON.stringify(pending[k])===JSON.stringify(entry[k]))
  entry.id=same?pending.id:crypto.randomUUID()
  review(entry)
}
$('#rsvp-form').onsubmit=submit
render()
updateFields()
const id=location.hash.slice(1)
show(id||'dates',!!id)
refresh()
