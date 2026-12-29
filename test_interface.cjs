// Render the app without network calls or production credentials.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync('dist/app.js','utf8').split('\nboot()')[0]
function instance(hash=''){
 const nodes={}
 function getElementById(id){
  return nodes[id]??={classList:{remove(){},add(){}},querySelector(){},querySelectorAll(){return []},
   showModal(){assert(!this.open);this.open=true},close(){this.open=false}}
 }
 const context=vm.createContext({location:{hash},document:{getElementById,querySelectorAll(){return []}},window:{addEventListener(){}},assert})
 vm.runInContext(src,context)
 const run=code=>vm.runInContext(code,context)
 run(`
 today=Date.UTC(2026,11,14);now=14
 user={today:'2026-12-14',now:'2026-12-14T14:00:00',login:'demo',team:'본부',inventory:[],members:[],manager:true,role:'developer'}
 teams=['조선대'];tasks=['정리 사진','에어컨','조명','쓰레기','화장실 조명','화장실 잠금']
 data=[{id:10,mine:true,t:0,s:2,d:0,end:0,a:13,b:15,r:[1],g:[],p:['테스트'],begins:serial(0,13),ends:serial(0,15),team:'조선대',events:[],m:'합주'}]
 records=data;syncLogs()
 `)
 return run
}
function validate(html){
 assert.doesNotMatch(html,/undefined|NaN|\[object Object\]/)
 for(const [,code] of html.matchAll(/(?:onclick|onchange|onsubmit)="([^"]+)"/g))new Function(code.replaceAll('&quot;','"'))
 for(const tag of ['form','button','section','select','aside','div']){
  assert.equal(html.split('<'+tag).length,html.split('</'+tag+'>').length,tag+' tags')
 }
}
const run=instance()
for(let i=0;i<=6;i++)validate(run('page='+i+';render();app.innerHTML'))
assert.match(run("document.getElementById('head').innerHTML"),/hstory\.webp/);assert(fs.existsSync("dist/hstory.webp"))
for(let i=0;i<9;i++){
 const html=run('admin='+i+';manage()')
 validate(html)
 assert.match(html,/class="adminPicker"/)
}
for(const open of ['login()','detail(0)','check(0)','member()','equipmentForm(-1,"장비")','openRecord(0)','explain("force",10)']){
 const html=run(open+';pop.innerHTML')
 validate(html)
 assert.match(html,/id="dialogTitle"/)
 assert.match(html,/aria-label="닫기"/)
}
assert.match(run('pop.innerHTML'),/강제 퇴실 처리/)
assert.doesNotMatch(run('user.manager=false;qr()'),/onclick="check\(/)
for(const dir of ['enter','exit']){
 const guest=instance('#'+dir+'='+'1'.repeat(48))
 const h=guest('user.manager=false;user.login=null;data[0].s='+(dir==='enter'?1:2)+';renderDoor();app.innerHTML')
 assert.match(guest("document.getElementById('head').innerHTML"),/hstory\.webp/)
 validate(h)
 assert.match(h,/체크리스트/)
 const sheet=guest('check(0);pop.innerHTML')
 validate(sheet)
 assert.match(sheet,/메인홀/)
 assert.equal(sheet.includes('정리 사진'),dir==='exit')
}
const index=fs.readFileSync('dist/index.html','utf8')
for(const [,asset] of index.matchAll(/(?:src|href)="([^"?]+)/g))assert(fs.existsSync('dist/'+asset),asset)
console.log('PASS seven pages, nine manager views, modal switching, both QR checklists and asset links')

const audit=instance()
audit(`
 records=[data[0],{...data[0],id:11,s:3},{...data[0],id:12,s:3,events:[{action:'review',keys:[]}]}]
 query={team:'조선대',room:'1'}
 logFilter='unchecked';syncLogs()
 assert.deepEqual(logs.map(x=>x.id),[11])
 const menu=logFields().split('id="recordStatus"')[1].split('</select>')[0]
 assert.deepEqual(Array.from(menu.matchAll(/<option value="(.*?)"/g),m=>m[1]),['all','live','late','done','unused','unchecked','open','issue'])
 assert(menu.includes('value="unchecked" selected'))
 logFilter='done';syncLogs();assert.equal(logs.length,2)
 logFilter='all';syncLogs();assert.equal(logs.length,3)
 query.room='0';assert.equal(filtered().length,0)
`)
const styles=['home','interface'].map(name=>fs.readFileSync('dist/'+name+'.css','utf8')).join('')
assert.doesNotMatch(styles,/mix-blend-mode:\s*multiply/)
for(const name of ['drums','vocal','guitar']){
 assert(styles.includes(name+'-outline.svg'))
 assert(fs.existsSync('dist/'+name+'-outline.svg'))
}
console.log('PASS status dropdown, combined record filters and mascot masks')
instance()(`
 const schedule=()=>Array.from(weekSchedule().matchAll(/class="wkElapsed" style="height:([0-9.]+)%"/g),m=>+m[1])
 assert.deepEqual(schedule(),[100,500/17,0,0,0,0,0])
 now=25;assert.equal(schedule()[1],1600/17)
 now=8;assert.equal(schedule()[1],0)
 now=14
 const base=data[0]
 teams=['조선대','기타(합주)','차단','취소','거절','다음날']
 data=[{...base,t:1,a:23,b:25,s:0,begins:serial(0,23),ends:serial(0,25)},base,
  {...base,t:2,blocked:true},{...base,t:3,s:5},{...base,t:4,s:4},{...base,t:5,d:1}]
 const list=todayBookings()
 assert(list.includes('2건')&&list.includes('23:00 – 익일 01:00'))
 assert(list.indexOf('조선대')<list.indexOf('기타(합주)'))
 assert(list.includes('>승인 완료<')&&list.includes('>승인 대기<'))
 assert.doesNotMatch(list,/차단|거절|취소|다음날/)
 assert.doesNotMatch(dashboard(),/오늘 확정|이번 달 미사용|고장 장비|이용 중/)
 assert(dashboard().includes('퇴실 확인 대기')&&dashboard().includes('예약 승인 대기'))
 admin=0;assert(manage().includes('승인된 예약건 확인 및 취소'))
 data=[];assert(todayBookings().includes('오늘 예약이 없습니다'))
`)
console.log('PASS elapsed ranges and today bookings across midnight')
assert(styles.includes('filter:url(#brandBlue)'))
const matrix=index.match(/id="brandBlue"[^>]*>\s*<feColorMatrix type="matrix" values="([^"]+)"/)[1].trim().split(/\s+/).map(Number)
const alpha=(r,g,b)=>matrix[15]*r+matrix[16]*g+matrix[17]*b+matrix[18]+matrix[19]
assert(alpha(1,1,1)<=0 && alpha(.98,.98,.98)<=0 && alpha(0,.416,.757)>=1)
const fontPath='fonts/PretendardVariable.woff2'
assert(index.includes('rel="preload" href="'+fontPath+'" as="font" type="font/woff2" crossorigin'))
assert(styles.includes('url("./'+fontPath+'")') && styles.includes('font-display:swap'))
assert(styles.includes('font-family:"Pretendard Variable",Pretendard,'))
assert.equal(fs.readFileSync('dist/'+fontPath).toString('ascii',0,4),'wOF2')
assert(fs.readFileSync('dist/fonts/LICENSE.txt','utf8').includes('SIL Open Font License'))
console.log('PASS local variable font, preload, fallback and license')
const planView=instance()
for(const kind of ['book','direct','block']){
 const intro=planView("mode='"+kind+"';booking()").split('<section')[0]
 assert.equal(intro.includes('cleaning.webp'),kind==='block')
 assert.equal(intro.includes('장비 고장이나 시설 점검'),kind==='block')
 assert.equal(intro.includes('오전 9시부터'),kind!=='block')
}
assert(fs.existsSync('dist/cleaning.webp'))
const art=instance()
validate(art('artReady=true;admin=8;manage()'))
assert.equal(art('Object.keys(artSlots).length'),9)
for(const asset of art('Object.values(artSlots).map(x=>x[1])'))assert(fs.existsSync('dist/'+asset+'.webp'))
assert.match(art('guide()'),/guide.webp/)
assert.match(art('qr()'),/scan.webp/)
assert.doesNotMatch(art("menuArt.book='';mode='book';booking()"),/calendar.webp/)
assert.match(art("mode='direct';booking()"),/calendar.webp/)
for(const dir of ['enter','exit']){
 const guest=instance('#'+dir+'='+'1'.repeat(48))
 assert(guest('renderDoor();app.innerHTML').includes(dir==='enter'?'arrival.webp':'departure.webp'))
 assert.match(guest("completed='test';renderDoor();app.innerHTML"),/thanks.webp/)
 assert.doesNotMatch(guest("menuArt.done='';renderDoor();app.innerHTML"),/thanks.webp/)
}
console.log('PASS menu images, hidden slots, overrides and QR completion')
assert.match(art("menuArt.book='YWJj';mode='book';booking()"),/calendar.webp/)
assert.equal(art('Object.keys(presets).length'),31)
for(const id of art('Object.keys(presets)')){
 const path=art("artImage('book','"+id+"')").match(/src="([^"?]+)/)[1]
 assert(fs.existsSync('dist/'+path),id)
}
const picker=art("editArt('book');pop.innerHTML")
assert.doesNotMatch(picker,/type="file"|직접 등록/)
assert.equal(picker.split('name="preset"').length-1,33)
assert.match(art("menuArt.book='repair';booking()"),/presets\/repair.webp/)
console.log('PASS preset-only menu picker and 31 built-in assets')
assert.match(art("menuArt.exit='lights';artImage('exit')"),/presets\/lights.webp/)
assert.match(picker,/조명 단속/)

{
 const view=instance()
 view(`logs[0].s=5
 logs[0].events=['book','approve','cancel'].map((action,i)=>({
  action,id:79+i,login:['team1','manager_a','manager_b'][i],actor:'ignored',keys:[],
  logged:'2026-12-19T01:00:00Z',detail:i===2?{reason:'시설 점검'}:{}
 }))
 openRecord(0)
 assert.match(pop.innerHTML,/예약번호 10[^]*예약 신청[^]*10:00:00[^]*신청 계정 · team1[^]*예약 승인[^]*승인 계정 · manager_a[^]*취소 계정 · manager_b[^]*취소 사유 · 시설 점검/)
 assert.doesNotMatch(pop.innerHTML,/#(79|80|81)|ignored/)`)
 console.log('PASS separate reservation number, action accounts, KST and cancellation reason')
}
{
 const ui=instance()
 ui(`page=7;user.inventory=[{room:3,place:'지하창고',name:'마이크',kind:'장비',qty:4,damaged:1,repair:'점검 필요'}]
 stockData={account:user.login,rev:3,day:'2026-12-28',checks:[],held:[{idx:0,qty:1}],rows:[{idx:0,id:2,team:'본부',owner_id:'demo',qty:2,back:1,state:'out',title:'마이크',purpose:'공연',due:'2026-12-27',history:[]}]}
 render()
 assert.match($('head').innerHTML,/장비 현황/)
 assert.match(app.innerHTML,/가능 2개/)
 assert.match(app.innerHTML,/장비 추가/)
 assert.match(app.innerHTML,/재고 현황/)
 assert.match(app.innerHTML,/매뉴얼/)`)
 for(const cmd of ["switchStock('all')","switchStock('loans','late')","switchStock('balance')"])validate(ui(cmd+';app.innerHTML'))
 for(const cmd of ["askLoan()","stockCheck(0)","loanDetail(2)","processLoan(2,'loan_return')","equipmentForm(0)"])validate(ui(cmd+';pop.innerHTML'))
 for(const kind of ['악기','장비']){
  for(const [place,zone] of [['지하창고',1],['3층사물함',2],['연습실',0],['',0]]){
   const html=ui(`switchStock('all','free','${place}');equipmentForm(-1,'${kind}');pop.innerHTML`)
   validate(html)
   assert(html.includes(`value="${zone}" selected>${place||'연습실'}</option>`))
   assert.equal(html.includes('id="placeLabel" hidden'),zone!==0)
  }
 }
 assert(ui("switchStock('all','all','3층사물함');equipmentForm(0);pop.innerHTML").includes('value="1" selected>지하창고</option>'))
 console.log('PASS new equipment follows the selected location and edits preserve stored location')
 ui(`switchStock('loans','late');assert.match(app.innerHTML,/미반납 1개/);assert.match(app.innerHTML,/반납 등록/)
 user.manager=false;render();assert.doesNotMatch(app.innerHTML,/반납 확인 완료|재고 현황|점검 기록/)
 switchStock('all');assert.match(app.innerHTML,/대여 신청/);assert.doesNotMatch(app.innerHTML,/장비 추가/)
 user.login=null;render();assert.doesNotMatch(app.innerHTML,/마이크/);assert.match(app.innerHTML,/이용 매뉴얼/)`)
 console.log('PASS role-based stock, custom storage, partial returns, late filters, inspection and guest manual')
}
{
 const ui=instance()
 ui(`page=7;user.inventory=[{name:'신디',qty:1,room:1,kind:'악기'},{name:'마이크',qty:3,room:3,place:'지하창고',kind:'장비'},{name:'케이블',qty:8,room:3,place:'3층사물함',kind:'장비'}]
 const sample={owner_id:'demo',team:'본부',state:'pending',due:'2026-12-30',back:0,request_id:11,purpose:'공연',history:[]}
 stockData={account:user.login,rev:1,day:'2026-12-28',held:[],checks:[],rows:[{...sample,id:12,idx:1,title:'마이크',qty:2},{...sample,id:11,idx:0,title:'신디',qty:1}]}
 assert.equal(loanGroups().length,1)
 assert.equal(getLoan(11).qty,3)
 render()
 assert.equal(stockPlace,'지하창고')
 assert.match(app.innerHTML,/value="지하창고" selected>지하창고[^]*연습실[^]*3층사물함[^]*전체 공간/)
 assert.doesNotMatch(app.innerHTML,/<h3>신디|<h3>케이블/)
 assert.match(app.innerHTML,/<h3>마이크/)
 assert.match(balancePanel(),/value="지하창고" selected>지하창고[^]*연습실[^]*3층사물함[^]*전체 공간/)
 equipmentForm(-1,'장비');assert.match(pop.innerHTML,/value="1" selected>지하창고/)
 askLoan()
 assert.equal(basket.zone,'지하창고')
 assert.doesNotMatch($('gearChoices').innerHTML,/신디|케이블/)
 pickZone(3);assert.match($('gearChoices').innerHTML,/지하창고[^]*연습실[^]*3층사물함/)
 pickZone(1);basket.qty[0]=1;pickZone(0);basket.qty[1]=2;pickZone(2);basket.qty[2]=4;updateBasket()
 assert.equal(basketText(),'3종 · 총 7개')
 reviewBasket();assert.match(pop.innerHTML,/즉시 대여 등록/)
 switchStock('loans','pending','지하창고');assert.equal((app.innerHTML.match(/신청 검토/g)||[]).length,1)
 loanDetail(11);assert.match(pop.innerHTML,/신디 · 1개[^]*마이크 · 2개/)
 stockData.rows[0].state='done';stockData.rows[0].back=2;stockData.rows[1].state='out'
 assert.equal(getLoan(11).state,'out');assert.equal(getLoan(11).back,2)
 processLoan(11,'loan_return');assert.match(pop.innerHTML,/q11/);assert.doesNotMatch(pop.innerHTML,/q12/)
 user.manager=false;reviewBasket();assert.doesNotMatch(pop.innerHTML,/즉시 대여 등록/)`)
 validate(ui('pop.innerHTML'))
 console.log('PASS mixed-location basket, one approval and itemized outstanding returns')
}
{
 const ui=instance()
 ui(`page=7;user.inventory=[{name:'신디',qty:2,room:1,kind:'악기'}]
 const testLoan={id:30,idx:0,owner_id:'demo',team:'본부',state:'out',due:'2026-12-30',qty:2,back:0,request_id:30,purpose:'공연',history:[],title:'신디'}
 stockData={account:user.login,rev:1,day:'2026-12-28',held:[],checks:[],rows:[testLoan]}
 switchStock('loans');assert.match(app.innerHTML,/loan-out/)
 testLoan.back=1;render();assert.match(app.innerHTML,/loan-partial/)
 testLoan.awaiting=1;testLoan.return_token='test';render();assert.match(app.innerHTML,/loan-verifying/);assert.match(app.innerHTML,/반납 확인 대기 1건/);assert.match(app.innerHTML,/verifyReturn/)
 verifyReturn(30);assert.match(pop.innerHTML,/반납 확인 완료/)
 user.manager=false;render();assert.doesNotMatch(app.innerHTML,/verifyReturn/)
 testLoan.awaiting=0;testLoan.back=2;testLoan.state='done';render();assert.match(app.innerHTML,/loan-done/)`)
 validate(ui('pop.innerHTML'))
 console.log('PASS loan state colors and manager return review')
}
{
 const ui=instance()
 ui(`page=7
 user.inventory=[{name:'유선 마이크',qty:12,damaged:1,room:1,kind:'장비'},{name:'스피커',qty:2,room:0,kind:'장비'},{name:'스피커',qty:4,room:3,place:'지하창고',kind:'장비'},{name:'케이블',qty:36,room:3,place:'3층사물함',kind:'장비'}]
 const lines=[['2026-12-30',2,1,0],['2026-12-30',2,0,0],['2026-12-31',1,0,0],['2026-12-26',2,0,1]].map(([due,qty,back,awaiting],id)=>({idx:0,id,qty,back,awaiting,due,state:'out'}))
 stockData={day:'2026-12-28',account:user.login,held:lines.map(l=>({idx:0,qty:l.qty-l.back})),rows:lines,checks:[]}
 switchStock('balance')
 assert(app.innerHTML.includes("12.30 반납 예정 <b>+3개"))
 const x=balanceItem(stockInfo(0)),row=balanceLine(x,false)
 assert.equal(x.free,5);assert.equal(x.counts.late,1);assert.equal(x.counts.review,1);assert.equal(x.counts.fault,1)
 assert.equal(x.schedule[0].total,8);assert.equal(x.schedule[1].total,9)
 assert.equal(row.split('class="unit u-').length-1,12)
 assert.equal(row.split('unit u-next').length-1,3)
 assert.doesNotMatch(row,/수정|점검 기록|사진|대여 신청/)
 assert.match(app.innerHTML,/연습실 · 보컬방/)
 stockPlace='지하창고';assert.doesNotMatch(balanceRows(),/마이크/)
 stockPlace='';balanceQuery='케이블';assert.doesNotMatch(balanceRows(),/마이크/)
 balanceQuery='';balanceSort='low';assert(balanceRows().indexOf('스피커')<balanceRows().indexOf('마이크'))
 switchStock('all');assert.match(app.innerHTML,/점검 기록/)
 user.manager=false;switchStock('balance');assert.doesNotMatch(app.innerHTML,/재고 현황|점검 기록/)`)
 console.log('PASS stock units, same-day totals, projections, exclusions, filters and permissions')
}
{
 const ui=instance()
 ui(`const cache=new Map();globalThis.localStorage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)}
 page=7; user.inventory=[{name:'케이블',room:1,qty:4},{name:'마이크',room:0,qty:2},{name:'스피커',room:3,place:'지하창고',qty:8,damaged:1}]
 stockData={account:user.login,day:'2026-12-28',held:[{idx:2,qty:1,due:'2026-12-30'}],rows:[{id:1,idx:2,qty:1,back:0,state:'out',due:'2026-12-30',owner_id:'demo',team:'본부',title:'스피커',history:[]}],checks:[]}
 switchStock('all')
 const sortFixture=user.inventory.map((_,i)=>stockInfo(i))
 assert.equal(sortedEquipment(sortFixture,'low')[0].i,1)
 assert.equal(sortedEquipment(sortFixture,'qty')[0].i,2)
 assert.equal(gearSortOptions.map(o=>o[0]).join(','),'default,name,reverse,low,high,qty,out')
 assert.doesNotMatch(sortControl(),/순서 편집|직접 지정|반납 예정|고장 수량|보관 장소/)
 cache.set(sortKey(),JSON.stringify({stock:'manual',balance:'soon'}))
 sortAccount=null;loadSort();assert.equal(stockSort,'default');assert.equal(balanceSort,'default')
 chooseSort('qty')
 user.login='new';loadSort();assert.equal(stockSort,'default');user.login='demo';loadSort();assert.equal(stockSort,'qty')
 assert.equal(getLoan(1).idx,2)
 loanSort='due';assert.equal(sortedLoans([{id:1,state:'out',due:'2026-12-28'},{id:2,state:'out',due:'2026-12-31'}])[0].id,1)
 page=0
 const sample=stockData.rows[0]
 stockData.rows.push({...sample,id:2,request_id:1,title:'케이블'},{...sample,id:3,title:'기타',state:'pending',owner_id:'other',due:'2026-12-29'},{...sample,id:4,title:'완료건',state:'done'})
 assert.match(home(),/장비 대여 현황 2건/)
 assert.match(homeLoans(),/스피커 외 1종 · 2개/)
 assert(homeLoans().indexOf('승인 대기')<homeLoans().indexOf('대여 중'))
 assert.doesNotMatch(homeLoans(),/완료건/)
 user.manager=false;assert.doesNotMatch(homeLoans(),/승인 대기/)
 assert(homeLoans().includes('loanDetail(1)'))
 user.login='';assert.doesNotMatch(homeLoans(),/스피커/)
 assert.match(homeLoans(),/로그인하고 대여 확인/)`)
 validate(ui("user.login='demo';user.manager=true;homeLoans()"))
 console.log('PASS simplified sorting and role-aware grouped home loans')
}
{
 const ui=instance()
 ui(`page=7;user.inventoryRev=8
 user.inventory=[{name:'옛 악기',room:1,gear:0,qty:4,archived:true},{name:'현 악기',room:1,gear:1,qty:5,damaged:1,kind:'악기'}]
 stockData={account:user.login,day:'2026-12-29',held:[],rows:[],checks:[]}
 switchStock('all')
 assert.match(app.innerHTML,/>장비 대여</)
 assert.doesNotMatch(app.innerHTML,/장비 직접 대여|>장비 선택<|>장소 이동<|>삭제<|stockAction[(]/)
 equipmentForm(1)
 assert.match(pop.innerHTML,/>장소 이동</)
 assert.match(pop.innerHTML,/>삭제</)
 assert(pop.innerHTML.includes("stockAction(1,'stock_move')"))
 assert(pop.innerHTML.includes("stockAction(1,'stock_archive')"))
 equipmentForm(-1,'장비')
 assert.doesNotMatch(pop.innerHTML,/stockAction[(]/)
 assert.match(app.innerHTML,/삭제 목록/)
 assert.doesNotMatch(app.innerHTML,/옛 악기/)
 assert.equal(activeStock()[0].i,1)
 assert.match(checks(['옛 악기','현 악기'],'eq'),/현 악기/)
 assert.doesNotMatch(checks(['옛 악기','현 악기'],'eq'),/옛 악기/)
 assert.doesNotMatch(balanceRows(),/옛 악기/)
 stockAction(1,'stock_move')
 assert.match(pop.innerHTML,/이동 수량/)
 assert.match(pop.innerHTML,/지하창고/)
 assert.doesNotMatch(pop.innerHTML,/<option>연습실 · 악기방/)
 stockAction(1,'stock_archive')
 assert.match(pop.innerHTML,/삭제 사유/)
 archivedItems()
 assert.match(pop.innerHTML,/옛 악기/)
 assert.match(pop.innerHTML,/복구/)`)
 for(const cmd of ["stockAction(1,'stock_move')","stockAction(1,'stock_archive')","archivedItems()","stockAction(0,'stock_restore')"])validate(ui(cmd+';pop.innerHTML'))
 ui(`user.manager=false;render();assert.doesNotMatch(app.innerHTML,/장소 이동|삭제 목록|변경 이력|>장비 선택</)`)
 console.log('PASS inventory movement, archive, restore, roles and stable indices')
}
{
 const ui=instance()
 ui(`page=7
 user.inventory=[{name:'스피커',qty:3,room:1,kind:'장비',inspected:'2026-11-29'},{name:'기타',qty:5,room:1,kind:'악기',damaged:2,inspected:'2026-11-30'},{name:'드럼',qty:1,room:1,kind:'악기'}]
 const baseLoan={idx:0,qty:1,back:0,awaiting:0,state:'out',due:'2026-12-29',owner_id:'demo',team:'본부',title:'스피커',history:[]}
 stockData={account:user.login,day:baseLoan.due,checks:[],held:[{idx:0,qty:3},{idx:1,qty:1}],rows:[
 {...baseLoan,id:11,request_id:11},{...baseLoan,id:12,request_id:11,idx:1,title:'기타'},
 {...baseLoan,id:13,awaiting:1},{...baseLoan,id:14,due:'2026-12-28',owner_id:'other'},{...baseLoan,id:15,state:'pending'}]}
 switchStock('all')
 for(const t of ['대여 승인 대기','오늘 반납 예정','반납 확인 대기','반납 지연'])assert(app.innerHTML.includes(t+' 1건'))
 openAlert('loans','today')
 assert.equal(app.innerHTML.split('<article').length-1,1)
 assert.match(app.innerHTML,/스피커 외 1종/)
 switchStock('balance')
 for(const t of ['대여 중 3건','재고 소진 1종','고장 장비 2개','점검 필요 2종','전체 보유 9개'])assert(app.innerHTML.includes(t))
 openAlert('balance','inspect')
 assert.match(balanceRows(),/스피커/);assert.doesNotMatch(balanceRows(),/기타/)
 openAlert('balance','bad')
 assert.match(balanceRows(),/기타/);assert.doesNotMatch(balanceRows(),/드럼/)
 openAlert('balance','empty');assert.equal(balanceRows().split('<details').length-1,1)
 user.manager=false;switchStock('all')
 assert.match(app.innerHTML,/내 반납 지연 0건/)
 assert.match(app.innerHTML,/내 대여 중 2건/)`)
 validate(ui('app.innerHTML'))
 console.log('PASS role-specific loan alerts, grouped deadlines, stock and inspection filters')
}
