const fs=require('fs'),assert=require('node:assert/strict')
const location={hash:''},window={addEventListener(){}},nodes={}
const document={getElementById(k){return nodes[k]??={showModal(){},querySelectorAll(){return []}}},querySelectorAll(k){return k.includes('roomId')?[{value:'1'}]:[]}}
eval(fs.readFileSync('dist/app.js','utf8').split('\nboot()')[0]+`
today=Date.UTC(2026,11,14);now=14;user={now:'2026-12-14T14:00:00',today:'2026-12-14',inventory:[],team:'하음성',manager:true,members:[],login:'a'}
toast=()=>{}
const x={id:2,r:[1],g:[],team:'하음성',s:1,d:0,end:0,t:0,a:16,b:17,begins:serial(0,16),ends:serial(0,17),events:[],p:[],mine:true}
data=[x];teams=[x.team]
assert(availability().includes('2시간 이용 가능'))
assert(obstacle(14,[1]));assert(!obstacle(14,[0]))
selectSlot(12);selectSlot(16);assert.deepEqual(range,[12,12])
day=1;resetRange();assert.equal((nodes.slots.innerHTML.match(/aria-pressed/g)||[]).length,34)
selectSlot(0);selectSlot(7);selectSlot(8);assert.deepEqual(range,[0,7])
assert(nodes.selection.innerHTML.includes('4시간'))
assert.equal(serial(day,25.5),'2026-12-16T01:30:00')
records=[x];admin=7;assert(manage().includes('소속별 이용 통계'))
now=18;assert.equal(logState(x),'unused');x.s=2;assert.equal(logState(x),'late')
assert(qr().includes('강제 퇴실'));user.manager=false;assert(!qr().includes('check(0)'))
user.manager=true;x.s=3;syncLogs();admin=1;assert(manage().includes('사진 없음'));openRecord(0);assert(pop.innerHTML.includes('관리자 확인 완료'))
x.events.push({action:'review',id:3,keys:[],detail:{}});assert(reviewed(x))
assert(!checkAreas(x,visual,false).split('공용 공간').at(-1).includes('에어컨'))
console.log('PASS slots, dates, status, QR actions, dashboard and reviews')
`)
