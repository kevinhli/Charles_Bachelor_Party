import {dates,places,target,windows} from './trip.js'

const iso = day=>dates[day].toISOString().slice(0,10)
export function datedURL(place,start,people){
  const arrival=iso(start), departure=iso(start+4)
  const url=new URL(place.url)
  const range=place.id==='gallatin'
    ? {arrival,departure,chkin:arrival,chkout:departure,startDate:arrival,endDate:departure}
    : {check_in:arrival,check_out:departure}
  url.search=new URLSearchParams({...range,adults:people})
  return url.href
}

// If several complete weekends work, suggest the one nearest Charlie’s pick.
export function preferredStart(days){
  const possible=windows.filter(w=>w.slots.every(d=>days.includes(d)))
  return possible.sort((a,b)=>Math.abs(a.i-target)-Math.abs(b.i-target))[0]?.i??target
}

export function validCheck(c){
  return !!c && places.some(p=>p.id===c.place) && windows.some(w=>w.i===c.start) &&
    ['available','unavailable','unknown'].includes(c.result) &&
    Number.isSafeInteger(c.checked) && c.checked>0 && c.checked<=Date.now()+300000
}

export function availability(place,start,people,checks,imported){
  if(people>place.sleeps)return {blocked:true,label:'Maximum '+place.sleeps+' guests',capacity:true}
  const current=checks.filter(c=>c.place===place.id && c.start===start && validCheck(c))
    .sort((a,b)=>b.checked-a.checked)[0]
  const overlap=imported?.nights.some(n=>n>=start && n<start+4)
  if(overlap && (!current || current.checked<imported.checked)){
    return {blocked:true,label:'Unavailable · Imported calendar'}
  }
  if(current && current.result!=='unknown'){
    const when=new Date(current.checked).toLocaleDateString('en-US',{month:'short',day:'numeric'})
    const blocked=current.result==='unavailable'
    return {blocked,label:(blocked?'Unavailable':'Available')+' · Checked '+when}
  }
  return {blocked:false,label:'Not checked'}
}

// Vacation rental exports use all-day VEVENT intervals with an exclusive checkout.
// Retain only occupied July/August nights. Never store guest, host or reservation data.
export function bookedNights(ics){
  if(!/^BEGIN:VCALENDAR\s*$/mi.test(ics)||!/^END:VCALENDAR\s*$/mi.test(ics))throw Error('Not an iCalendar file')
  const nights=new Set()
  for(const block of ics.replace(/\r?\n[ \t]/g,'').split(/^BEGIN:VEVENT\s*$/mi).slice(1)){
    const event=block.split(/^END:VEVENT/mi)[0]
    if(/^(?:STATUS:CANCELLED|TRANSP:TRANSPARENT)\s*$/mi.test(event))continue
    const start=event.match(/^DTSTART(?:;[^:\r\n]*)?:(\d{8})\s*$/mi)?.[1]
    const end=event.match(/^DTEND(?:;[^:\r\n]*)?:(\d{8})\s*$/mi)?.[1]
    if(!start || !end || end<=start || /^RRULE:/mi.test(event))throw Error('Expected all-day stays')
    dates.forEach((_,i)=>{
      const d=iso(i).replaceAll('-','')
      if(d>=start && d<end)nights.add(i)
    })
  }
  return [...nights].sort((a,b)=>a-b)
}
