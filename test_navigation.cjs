const fs=require('node:fs'),assert=require('node:assert/strict')
const location={hash:''},events={},listeners={},stack=[]
const window={addEventListener(k,f){events[k]=f},scrollY:0,scrollTo(){}}
const history={get state(){return stack.at(-1)},pushState(s){stack.push(structuredClone(s))},replaceState(s){if(stack.length)stack.pop();this.pushState(s)},back(){if(stack.length>1){stack.pop();events.popstate({state:this.state})}}}
const nodes={}
const document={getElementById(k){return nodes[k]??={addEventListener(t,f){listeners[t]=f},showModal(){this.open=true},close(){if(this.open){this.open=false;listeners.close()}}}}}
const scrollTo=()=>{}
eval(fs.readFileSync('dist/app.js','utf8').split('\nboot()')[0]+`
act=()=>{}
today=Date.UTC(2026,11,14);now=14;user={today:'2026-12-14',now:'2026-12-14T14:00:00',team:'하음성',inventory:[],login:'demo',manager:true,members:[]}
assert.equal(teamLabel('본부'),'본부')
assert.equal(teamLabel('새소리'),'기타(새소리)')
assert.equal(teamLabel('기타(새소리)'),'기타(새소리)')
assert(affiliationFields('새소리').includes('value="새소리"'))
let input={closest(){return this},focus(){}},sel={value:'other',form:{elements:{customTeam:input}}}
toggleAffiliation(sel);assert(input.required&&!input.hidden&&!input.disabled)
sel.value='본부';toggleAffiliation(sel);assert(input.disabled&&!input.required&&input.hidden)
data=[{id:1,t:0,a:16.5,b:18.5,s:1,d:0,end:0,begins:serial(0,16.5),ends:serial(0,18.5),team:'새소리',r:[0],g:[],p:[]}]
teams=data.map(x=>teamLabel(x.team))
assert(availability().includes('다음 예약까지'))
assert(availability().includes('2시간 30분 이용 가능'))
assert(availability().includes('16:30 · 기타(새소리)'))
assert.equal(availability().split('익일 02:00 마감').length,2)
const screen=home()
assert.equal(weekRoom,1)
assert(!screen.includes('studio.webp'))
assert(screen.indexOf('drums.webp')<screen.indexOf('vocal.webp'))
for(const asset of ['drums.webp','vocal.webp','guitar.webp']){
 assert(screen.includes(asset))
 assert(fs.existsSync('dist/'+asset))
}
assert.equal((screen.match(/class="wkDate"/g)||[]).length,7)
assert(screen.includes('연습실 예약하기')&&screen.includes('장비 대여 현황')&&!screen.includes('보유 장비')&&screen.includes('내 예약'))
weekSelect(0,0)
assert(weekSchedule().includes('기타(새소리)'))
assert(booking().includes('name=roomId value="0" checked'))
weekSelect(0,1)
assert(!weekSchedule().includes('기타(새소리)'))
history.back();history.back()
assert.equal(weekRoom,1)
go(3);go(2);detail(0);assert(pop.open)
history.back();assert(!pop.open);assert.equal(page,2)
history.back();assert.equal(page,3)
history.back();assert.equal(page,0)
weekSelect(0,1);history.back();assert.equal(weekRoom,1);assert.equal(weekOffset,0)
go(5);admin=2;go(5);history.back();assert.equal(admin,7)
history.back();assert.equal(page,0)
detail(0);pop.close();assert.equal(stack.length,1)
console.log('PASS custom affiliation, countdown, week, modal, tab and admin back navigation')
`)
