// Calendar days use UTC everywhere so a guest's time zone never changes a trip window.
export const config = {
  repo: 'kevinhli/Charles_Bachelor_Party',
  receiver: 'https://script.google.com/macros/s/AKfycbwYBq6SHC_9uGHYJzdYvx5I5ii9SVApfX37K4G1tXjI_tOqRinxhHoaojDBe8c60v0qLA/exec',
  start: '2027-07-28T16:00:00-06:00',
  confirmed: false,
}
// These positions identify saved replies. Append new guests without reordering.
export const lineup = [
  'Charlie','Kevin','Galen','Jeremy','JJ','Marty','Nico','RJ',
  'Brent','Brian','Geoff','Jake','Luke','Mark','Matt D.','Matt N.','Nick','Tony',
]
export const relationships = lineup.map((_,i)=>{
  if(i===0)return 'Groom'
  if(i===1)return 'Best man'
  if(i===2 || i===3)return 'Brother of the groom'
  return i<8?'Groomsman':'Friend'
})
export const places = [
  {
    id:'gallatin', town:'Gallatin Gateway', state:'Montana', house:'Montana Escape', sleeps:12, beds:7, rooms:5,
    url:'https://www.vrbo.com/2949101',
    description:'Hot tub and firepit near Big Sky.',
    caution:'The title says 14, but the details list 12 guests. No events. Check with the host before booking.',
    activities:[
      ['Raft the Gallatin River','https://montanawhitewater.com/locations/gallatin-office-big-sky-mt/'],
      ['Hike to Ousel Falls','https://www.visitbigsky.com/articles/post/for-the-love-of-ousel-falls/'],
      ['Play 18 at Big Sky','https://www.bigskyresort.com/summer-activities/golf'],
    ], evening:'Make burgers on the grill and catch the sunset from the hot tub.',
  },{
    id:'port', town:'Port Angeles', state:'Washington', house:'Mountain Estate', sleeps:12, beds:9, rooms:5,
    url:'https://www.airbnb.com/rooms/1556961989386699785',
    description:'Pickleball, a hot tub and a game room near Olympic National Park.',
    caution:'No parties or events. Check that a quiet stay with our group is allowed.',
    activities:[
      ['Hike to Marymere Falls','https://www.nps.gov/olym/planyourvisit/visiting-lake-crescent.htm'],
      ['Paddle Lake Crescent','https://www.nps.gov/olym/planyourvisit/boating.htm']
    ], evening:'Run a doubles pickleball bracket, then pick a movie for the home theater.',
  },{
    id:'summerland', town:'Summerland', state:'British Columbia', house:'Lakeview Vineyard', sleeps:8, beds:5, rooms:4,
    url:'https://www.airbnb.com/rooms/1609934802564891486',
    description:'Heated pool and hot tub overlooking Okanagan Lake.',
    caution:'Eight guests maximum. This one only works for the smaller crew. Check Canadian travel requirements.',
    activities:[
      ['Swim at Sun-Oka Beach','https://bcparks.ca/sun-oka-beach-park/'],
      ['Play Summerland Golf & Country Club','https://www.summerlandgolf.com/'],
    ], evening:'Pick up dinner in town and eat poolside with a view of the lake.',
  },{
    id:'red', town:'Red Lodge', state:'Montana', house:'Point of Rocks', sleeps:16, beds:10, rooms:4,
    url:'https://www.airbnb.com/rooms/49925194',
    description:'Creekside lodge with a pool, sauna, hot tub and firepit.',
    caution:'Check road conditions before planning a drive over the pass.',
    activities:[
      ['Drive the Beartooth Highway','https://www.recreation.gov/gateways/13571'],
      ['Golf at Red Lodge Mountain','https://golf.redlodgemountain.com/']
    ], evening:'Swim at the house, then take a deck of cards down to the creek.',
  },{
    id:'sunriver', town:'Sunriver', state:'Oregon', house:'The Stay Away A-frame', sleeps:10, beds:6, rooms:5,
    url:'https://www.airbnb.com/rooms/31475366',
    description:'A-frame with bikes, a sauna and a hot tub. Four-night estimate of $5,023.',
    caution:'No parties. Ask the host about a quiet group stay. The saved rate may have changed.',
    activities:[
      ['Float the Deschutes River','https://www.sunriverresort.com/play/marina'],
      ['Bike or golf in Sunriver','https://www.sunriverresort.com/play']
    ], evening:'Walk to the village for dinner and finish with a pool tournament at the house.',
  },{
    id:'morrison', town:'Morrison', state:'Colorado', house:'Colorado Mountain Villa', sleeps:14, beds:8, rooms:4,
    url:'https://www.airbnb.com/rooms/40139088',
    description:'Deck, hot tub and firepit near Denver. Four-night estimate of $4,172.',
    caution:'Respect quiet hours. The saved rate may have changed.',
    activities:[
      ['Hike the Trading Post Trail','https://www.redrocksonline.com/explore-red-rocks/recreation/'],
      ['Visit Bear Creek Lake Park','https://www.lakewoodco.gov/Local-Government/Departments/Community-Resources/Parks-Forestry-and-Open-Space/A-to-Z-Park-List/Bear-Creek-Lake-Park']
    ], evening:'Check the Red Rocks calendar for a show or cook out on the deck.',
  }
]
export const photos = [
  ['canyon','Charlie at the Grand Canyon'],
  ['sail','Charlie out on the water'],
  ['engaged','Charlie and Rachel showing off the ring'],
  ['shades','Charlie in his shades'],
  ['wheel','Charlie on the Ferris wheel'],
  ['together','Charlie and Rachel under the pergola'],
  ['rocks','Charlie climbing the rocks'],
  ['peaks','Charlie and Rachel at a mountain overlook'],
  ['falls','Charlie below the waterfall'],
  ['hike','Charlie out for a hike'],
  ['overlook','Charlie and Rachel on the coast'],
  ['lookout','Charlie on the canyon rim'],
  ['rim','Charlie on a canyon trail'],
  ['summit','Charlie on the ridge'],
  ['lanterns','Charlie under the lanterns'],
  ['hug','Charlie and Rachel at home'],
  ['coffee','Coffee with Rachel'],
]
export const dates = Array.from({length:62}, (_,i)=>new Date(Date.UTC(2027,6,i+1)))
const format = (date, opts) => date.toLocaleDateString('en-US',{...opts,timeZone:'UTC'})
export const longDay = d => format(d,{weekday:'long',month:'long',day:'numeric'})
export function range(i,j) {
  const a=dates[i], b=dates[j]
  return format(a,{month:'short',day:'numeric'})+'–'+(a.getUTCMonth()===b.getUTCMonth()?b.getUTCDate():format(b,{month:'short',day:'numeric'}))
}
export const target = dates.findIndex(d=>d.toISOString().slice(0,10)===config.start.slice(0,10))
export const months = ['July','August'].map((name,i)=>{
  const days=dates.flatMap((date,index)=>date.getUTCMonth()===6+i?[index]:[])
  return {name,days,offset:dates[days[0]].getUTCDay()}
})
export function toggleDays(selected,days) {
  const next=new Set(selected)
  const remove=days.every(day=>next.has(day))
  for(const day of days){
    if(remove)next.delete(day)
    else next.add(day)
  }
  return [...next].sort((a,b)=>a-b)
}
export function summarize(days) {
  const groups=[]
  for(const d of [...days].sort((a,b)=>a-b)){
    const last = groups.at(-1)
    if(last && last[1]+1===d) last[1]=d
    else groups.push([d,d])
  }
  return groups.map(([i,j])=>i===j?format(dates[i],{month:'short',day:'numeric'}):range(i,j)).join(', ')
}
export const costs = (people,home,cars,rate,flight) => {
  const group = home+cars*rate+1000
  return {group,share:group/people,total:group/people+flight}
}
export const controls=[
  ['People splitting costs',8,12,1,8],['House for 4 nights',3000,5000,50,5000],
  ['Rental vehicles',2,3,1,3],['Per vehicle',400,500,10,500],['Your round-trip flight',300,700,25,500]
]
// Sharing with more people lowers the individual cost. All other sliders increase it.
export const bounds=[1,2].map(side=>costs(...controls.map((control,i)=>control[i===0?3-side:side])))
export const statuses = {yes:'Count me in',no:'Can’t make it'}
// Keep earlier replies readable without offering the retired option.
export const isStoredStatus = value => value==='maybe' || Object.hasOwn(statuses,value)
export const budgetOptions = {ok:'Works for me',lower:'Too Expensive'}
// Older replies and backups can still contain the retired choice.
export const budgets = {...budgetOptions,unsure:'No Preference'}
