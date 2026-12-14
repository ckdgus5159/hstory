const paths={camera:'M3 7h4l2-3h6l2 3h4v13H3Z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',logo:'M2 11v3m5-8v13M12 2v20m5-16v12m5-9v5',home:'M3 10l9-7 9 7v11h-6v-7H9v7H3Z',cal:'M3 5h18v16H3zM7 3v5m10-5v5M3 11h18',list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',book:'M12 6Q6 3 2 5v15q5-2 10 0 5-2 10 0V5q-5-2-10 1v14',qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4m-7-1v1m7-7h0',user:'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21v-2q0-5 8-5t8 5v2',mic:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 10a7 7 0 0 0 14 0M12 17v4m-4 0h8',note:'M9 17V6l12-3v12M9 9l12-3M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0m12-2a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',hall:'M3 3h18v18H3zM7 3q0 8-4 9 4 2 4 9M17 3q0 8 4 9-4 2-4 9M3 17h18',plus:'M5 12h14M12 5v14',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',x:'M6 6l12 12M18 6L6 18',admin:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'}
const icon=(k,n=20)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k=='logo'?3:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
const rooms=['보컬방','악기방','메인홀'],states=['승인 대기','예약 완료','이용 중','반납 완료','거절','취소'],pages=['홈','예약','대여 현황','매뉴얼','입·퇴실','관리자','내 정보']
let data=[], gear=[], teams=[], tasks=[], allowed=[], manuals=[], logs=[], user={}, now, today, start, day=0, external=false, admin=0
const door = location.hash.match(/^#(enter|exit)=([a-f0-9]{48})$/)
const doorLabel = door?.[1]==='enter'?'입실':'퇴실'
let completed = ''
let doorCodes
let page=door||location.hash==='#entry'?4:0
window.addEventListener('hashchange',()=>location.reload())
const app=document.getElementById('app'),pop=document.getElementById('pop')
const $=id=>document.getElementById(id),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),tm=h=>(h>=24?'익일 ':'')+String(Math.floor(h)%24).padStart(2,'0')+(h%1?':30':':00'),date=d=>{let x=new Date(today+d*86400000);return (x.getUTCMonth()+1)+'월 '+x.getUTCDate()+'일 ('+'일월화수목금토'[x.getUTCDay()]+')'},btn=(t,f,c='')=>`<button type="button" class="${c}" onclick="${f}">${t}</button>`,pill=(s,c='')=>`<span class="pill ${c}">${s}</span>`,status=x=>pill(states[x.s],['orange','','green','gray','gray','gray'][x.s]),name=x=>x.r.length?x.r.map(i=>rooms[i]).join(' · '):x.g.map(i=>gear[i]).join(' · ')+' 외부 대여',time=x=>tm(x.a)+' – '+(x.end!=x.d?date(x.end)+' ':'')+tm(x.b),line=(t,u,c='',pre='')=>`<div class="line">${pre}<div class="grow"><b>${t}</b><div class="muted">${u}</div></div>${c}</div>`,box=(t,c,b='')=>`<section><div class="row"><h2>${t}</h2>${b}</div>${c||'<p class="notice">내역이 없습니다.</p>'}</section>`,ico=i=>'<span class="ico">'+icon(['mic','note','hall'][i])+'</span>',options=(l,j)=>l.map((t,i)=>`<option value="${i}" ${i==j?'selected':''}>${t}</option>`).join(''),modal=(t,c)=>{pop.innerHTML='<div class="row"><h2>'+t+'</h2>'+btn(icon('x')+'닫기','pop.close()')+'</div>'+c;pop.showModal()},go=(i,e=false)=>{navigate(i,e)},form=(body,fn,title)=>`<form onsubmit="event.preventDefault();${fn}">${body}<div class=error id=err></div><button class=blue>${title}</button></form>`
const reservable=rooms.slice(0,2)
let weekRoom=0,weekOffset=0
function weekRows(d){
 return data.filter(x=>x.d===d&&x.r.includes(weekRoom)&&x.s<3).sort((a,b)=>a.a-b.a)
}
function weekDetail(d){
 const list=weekRows(d)
 modal(rooms[weekRoom]+' · '+date(d),list.map(x=>line((teams[x.t]||'예약')+' · '+time(x),states[x.s],btn('상세','detail('+x.t+')','mini soft'))).join('')||'<p class="notice">예정된 예약이 없습니다.</p>')
}
function weekSelect(room,offset){
 weekRoom=room
 weekOffset=offset
 $('roomWeek').outerHTML=weekSchedule()
}
function weekSchedule(){
 const first=7*weekOffset-new Date(today).getUTCDay()
 const short=d=>{const t=new Date(today+d*millis);return (t.getUTCMonth()+1)+'월 '+t.getUTCDate()+'일'}
 const tabs=reservable.map((r,i)=>'<button type="button" aria-pressed="'+(weekRoom===i)+'" onclick="weekSelect('+i+','+weekOffset+')">'+r+'</button>').join('')
 const axis=Array.from({length:18},(_,i)=>'<span style="top:'+i*100/17+'%">'+String((9+i)%24).padStart(2,'0')+'</span>').join('')
 const entries=[]
 const cols=Array.from({length:7},(_,i)=>{
  const d=first+i,dom=new Date(today+d*millis).getUTCDate()
  const elapsed=d<0?100:d===0?Math.min(100,Math.max(0,(now-9)*100/17)):0
  const blocks=weekRows(d).map(x=>{
   const start=Math.max(9,x.a),end=Math.min(26,x.b)
   if(end<=start)return ''
   const team=teams[x.t]||'예약',label=team+' · '+time(x)+' · '+states[x.s]
   const from=tm(start).replace('익일 ',''),to=tm(end).replace('익일 ','')
   const duration=end-start
   entries.push('<button type="button" class="wkEntry wk'+x.s+'" onclick="detail('+x.t+')"><span>'+dom+'일 ('+'일월화수목금토'[i]+')</span><b>'+team+'</b><span>'+time(x)+'</span></button>')
   const compact=duration<1?'tiny':duration<2?'short':'full'
   return '<button type="button" class="wkBlock wk'+x.s+' '+compact+'" style="top:'+((start-9)*100/17)+'%;height:'+((end-start)*100/17)+'%" aria-label="'+date(d)+' '+label+'" title="'+label+'" onclick="detail('+x.t+')"><b>'+team+'</b><span>'+from+'</span><span>'+to+'</span></button>'
  }).join('')
  const needle=d===0&&now>=9&&now<26?'<i class="wkNow" style="top:'+((now-9)*100/17)+'%"></i>':''
  const header='<button type="button" class="wkDate" aria-label="'+date(d)+' 예약 보기" onclick="weekDetail('+d+')" '+(d<0?'disabled':d===0?'aria-current="date"':'')+'>'+'일월화수목금토'[i]+'<b>'+dom+'</b></button>'
  return '<div class="wkCol '+(d===0?'wkToday':d<0?'wkPast':'')+'">'+header+'<div class="wkTrack"><div class="wkElapsed" style="height:'+elapsed+'%"></div>'+blocks+needle+'</div></div>'
 }).join('')
 return '<section id="roomWeek"><div class="row"><h2>공간별 예약 현황</h2><span class="wkClock">● 현재 시간 '+user.now.slice(11,16)+'</span></div>'+
 '<div class="row wkRange"><b>'+short(first)+' – '+short(first+6)+'</b>'+btn(weekOffset?'‹ 이번 주':'다음 주 ›','weekSelect('+weekRoom+','+(1-weekOffset)+')','soft mini')+'</div>'+
 '<div class="wkRooms" role="group" aria-label="공간 선택">'+tabs+'</div>'+
 '<div class="wkKey"><span>빈 시간</span><span class="wk1">예약 완료</span><span class="wk0">승인 대기</span><span class="wk2">이용 중</span></div>'+
 '<div class="wkTable"><div class="wkAxis">'+axis+'</div>'+cols+'</div>'+
 '<p class="wkNote">09:00 – 익일 02:00 · 사선은 지난 시간입니다.<br>날짜나 예약을 누르면 소속과 이용 시간을 볼 수 있습니다.</p>'+
 (entries.length?'<div class="wkSummary"><h3>'+rooms[weekRoom]+' 예약 내역</h3>'+entries.join('')+'</div>':'')+'</section>'
}

function schedule(){return box('공간별 예약 현황',`<div class=timeline><div></div><div class=scale>${Array.from({length:8},(_,i)=>'<div>'+((start+i)%24)+'시</div>').join('')}</div>${reservable.map((r,i)=>{
let events=data.filter(x=>x.d==day&&x.r.includes(i)&&x.s<3),cur=events.find(x=>!day&&x.a<=now&&now<x.b&&x.s<3)
return '<div class=room>'+ico(i)+'<div><b>'+r+'</b><small>'+(cur?states[cur.s]:'예약 가능')+'</small></div></div><div class=track>'+events.filter(x=>x.a<start+8&&x.b>start).map(x=>`<button class="event ${['orange','soft','green','gray'][x.s]}" style="left:${Math.max(0,x.a-start)*12.5}%;width:calc(${(Math.min(start+8,x.b)-Math.max(start,x.a))*12.5}% - 3px)" title="${teams[x.t]} · ${time(x)} · ${states[x.s]}" onclick="detail(${data.indexOf(x)})">${teams[x.t]||states[x.s]} · ${time(x)}</button>`).join('')+(!day&&now>=start&&now<start+8?`<div class=now style="left:${(now-start)*12.5}%"><b>${i?'':user.now.slice(11,16)}</b></div>`.replace('<b></b>',''):'')+'</div>'}).join('')}</div><div class="row" style="margin-top:12px"><small>09:00 – 익일 02:00</small><div class=tools>${btn(icon('left',16),'start=Math.max(9,start-4);render()','white mini')}${btn('현재 시간','start=Math.min(18,Math.max(9,Math.floor(now)-2));day=0;render()','mini')}${btn(icon('right',16),'start=Math.min(18,start+4);render()','white mini')}</div></div>`, '<div class=tools>'+btn('‹','day=Math.max(0,day-1);render()','mini')+'<b class=date>'+(day?'':'오늘 · ')+date(day)+'</b>'+btn('›','day=Math.min(14,day+1);render()','mini')+'</div>')}
function people(i){let x=data[i];modal('이용 인원 변경',line(name(x),time(x))+form(x.p.map((p,j)=>'<label><input type=checkbox name=person checked value="'+j+'"> '+p+'</label>').join('')+'<label>합류자 추가</label><input id=joiner placeholder="이름을 쉼표로 구분"><label>변경 처리자</label><input id=writer required pattern=".*\\S.*"><small>퇴실한 사람은 체크를 해제하세요.</small>','savePeople('+i+',this)','변경 저장'))}
function times(id,v){return '<select id='+id+'>'+Array.from({length:34},(_,j)=>(id==='begin'?9:9.5)+j/2).map(h=>'<option value='+h+(v==h?' selected':'')+'>'+tm(h)+'</option>').join('')+'</select>'}
function checks(l,k){return '<div class=pick>'+l.map((s,i)=>external&&k=='eq'&&!allowed.includes(i)?'':`<label class="pill gray"><input type=checkbox name=${k} value="${i}" ${k=='roomId'&&i==1?'onchange="instruments.hidden=!this.checked"':''}> ${s}</label>`).join('')+'</div>'}
function inventoryRows(room,adminView=false){
 return (user.inventory||[]).map((item,index)=>{
  if(item.room!==room)return ''
  const linked=Number.isInteger(item.gear)
  const title=esc(item.name)
  const description=item.spec?esc(item.spec):adminView?'모델·제원 미입력':''
  const qty='<span class="qty">'+item.qty+'개</span>'
  const actions=adminView?btn('수정','equipmentForm('+index+')','white mini'):''
  const loan=adminView&&linked?'<div class="loanSetting">'+
   btn(allowed.includes(item.gear)?'외부 대여 가능 · 변경':'실내 전용 · 변경','changeLoan('+item.gear+')','mini soft')+'</div>':''
  return '<div class="inventoryRow">'+ico(room)+'<div class="grow"><b>'+title+'</b>'+
    (description?'<div class="muted">'+description+'</div>':'')+loan+'</div>'+qty+actions+'</div>'
 }).join('')||'<p class="notice">등록된 장비가 없습니다.</p>'
}
function inventoryPanel(adminView=false){
 return (adminView?'<div class="inventoryTools">'+btn(icon('plus',16)+'악기 추가',"equipmentForm(-1,'악기')",'white')+btn(icon('plus',16)+'장비 추가',"equipmentForm(-1,'장비')",'blue')+'</div>':'')+
 [1,0].map(i=>'<h3 class="areaHeading">'+rooms[i]+'</h3>'+inventoryRows(i,adminView)).join('')
}
function equipmentForm(index,kind){
 const item=index<0?{room:1,name:'',qty:1,spec:'',kind}:user.inventory[index]
 const linked=Number.isInteger(item.gear)
 const locked=linked||item.kind==='악기'
 const fields=(locked?'<p class="notice">악기방 예약 목록에 연결되는 악기입니다. 수량은 보유 수량으로 표시됩니다.</p>':'')+
 '<label>공간<select id="stockRoom" '+(locked?'disabled':'')+'>'+options(reservable,item.room)+'</select></label>'+
 '<label>'+item.kind+' 이름<input required id="stockName" maxlength="60" placeholder="예시) 스피커" value="'+esc(item.name)+'"></label>'+
 '<label>수량 (개)<input type="number" inputmode="numeric" min="1" max="9999" step="1" id="stockQty" required value="'+item.qty+'"></label>'+
 '<label>모델 또는 제원 (선택)<input id="stockSpec" maxlength="160" placeholder="예시) 500w 액티브" value="'+esc(item.spec)+'"></label>'
 modal(item.kind+(index<0?' 추가':' 수정'),form(fields,"saveEquipment("+index+",'"+item.kind+"')",'저장'))
}
function saveEquipment(index,kind){
 const payload={index,kind,rev:user.inventoryRev,room:+$('stockRoom').value,name:$('stockName').value.trim(),qty:+$('stockQty').value,spec:$('stockSpec').value.trim()}
 if(!payload.name){$('err').textContent='이름을 입력해 주세요.';return}
 act(()=>api('inventory',payload),'보유 장비를 저장했습니다.')
}
function guideEquipment(i){
 if(i===2)return '공용 이동 공간 · 입실과 퇴실 때 함께 점검'
 return (user.inventory||[]).filter(x=>x.room===i).map(x=>esc(x.name)+' '+x.qty+'개'+(x.spec?' ('+esc(x.spec)+')':'')).concat('에어컨').join(' · ')
}
function guide(){return '<h1>이용 매뉴얼</h1>'+rooms.map((t,i)=>box(t,line(guideEquipment(i),'','',ico(i))+manuals.filter(m=>m.i==i).map(m=>line(esc(m.t),esc(m.b))).join('')+'<details style="margin-top:14px"><summary>퇴실 체크리스트</summary>'+tasks.filter((t,k)=>includeTask(i,k,true,t)).join(' · ')+'</details>')).join('')}
function booking(){return '<div class=row><h1>예약 신청</h1></div><div class=pick style="margin-top:16px">'+['연습실','외부 악기 대여'].map((t,i)=>btn(t,'go(1,'+!!i+')',external==!!i?'blue':'white')).join('')+'</div>'+(external?'':schedule())+box(external?'외부 대여 신청':'연습실 신청','<div class=notice>'+esc(user.team)+'　/　관리자 승인 후 이용 가능</div>'+form('<p class=muted>09:00 – 익일 02:00 · 30분 단위 · 연습실 최대 4시간 · 진행 중인 예약 최대 3건</p><label>이용일</label><select id=dt>'+options(Array.from({length:15},(_,i)=>date(i)),day)+'</select><div class=row><div class=grow><label>시작</label>'+times('begin',suggested())+'</div><div class=grow>'+(external?'<label>반납일</label><select id=until>'+options(Array.from({length:60},(_,i)=>date(i)),day+1)+'</select>':'')+'<label>종료</label>'+times('finish',Math.min(26,suggested()+2))+'</div></div>'+(external?'':'<label>공간 선택 · 복수 선택 시 일괄 입·퇴실</label>'+checks(reservable,'roomId')+'<p class=notice>메인홀은 공용 공간입니다. 입실과 퇴실 때 예약한 방과 함께 점검해 주세요.</p>' )+'<div id=instruments '+(external?'':'hidden')+'><label>사용 악기</label>'+checks(gear,'eq')+'</div><label>이용 목적</label><input required id=purpose placeholder="예시) 공연 준비">'+(external?'<label>외부 사용 장소</label><input required id=place><label>수령 예정자</label><input id=taker required>':'<label for=extra>이용자 이름 (1명)</label><input id=extra required maxlength=60 pattern="[^,，、;；]+" placeholder="실제 이용자 중 한 명만 입력해 주세요">'),'applyBooking(this)','승인 요청'))}
const endpoint='https://asbsiylomrpjvaixywph.supabase.co/rest/v1/rpc/hs_api'
const publishable='sb_publishable_Ea8RhrPupxfCCOJ20DsmcQ_zjTx71BS'
async function api(op,payload={}){
 const response=await fetch(endpoint,{method:'POST',headers:{apikey:publishable,'Content-Type':'application/json'},
  body:JSON.stringify({op,payload,ticket:door?'':sessionStorage.hs||''})})
 const result=await response.json()
 if(!response.ok || result?.error)throw Error(result.error||result.message||'저장에 실패했습니다.')
 return result
}
let busy=false, timer
function toast(s){
 clearTimeout(timer)
 $('msg').textContent=s
 timer=setTimeout(()=>$('msg').textContent='',5000)
}
const millis=86400000
function serial(d,h){return new Date(today+(d+h/24)*millis).toISOString().slice(0,19)}
function hours(t){return (Date.parse(t+'Z')-today)/3600000}
function suggested(){return day?9:Math.min(25.5,Math.max(9,Math.floor(now*2+1)/2))}
async function refresh(){
 if(door && completed){renderDoor();return}
 const result=door ? await api('door_list',{direction:door[1],code:door[2]}) : await api('list')
 user=result
 today=Date.parse(user.today+'T00:00:00Z')
 now=hours(user.now)
 start??=Math.min(18,Math.max(9,Math.floor(now)-2))
 gear=user.gear.map(esc)
 tasks=user.tasks.map(esc)
 allowed=user.allowed
 manuals=user.guides
 teams=user.rows.map(x=>esc(x.team||''))
 data=user.rows.map((x,t)=>{
  const from=hours(x.begins), to=hours(x.ends)
  const d=Math.floor((from-2)/24), end=Math.ceil((to-2)/24)-1
  return {...x,t,d,end,a:from-24*d,b:to-24*end,p:(x.p||[]).map(esc),m:esc(x.m||'')}
 })
 if(door){renderDoor();return}
 if(!user.manager){logs=[];beforeIds=[null];logFilter='all'}
 if(!user.login){sessionStorage.removeItem('hs');logs=[]}
 doorCodes=user.manager&&page===5&&admin===6 ? await api('door_codes') : null
 if(user.manager&&page===5&&admin===1)logs=await requestRecords()
 render()
}
async function act(fn,success=''){
 if(busy)return
 busy=true
 const button=document.activeElement
 if(button?.tagName==='BUTTON')button.disabled=true
 try{
  await fn()
  pop.close()
  await refresh()
  if(success)toast(success)
 }catch(e){
  const error=pop.open?pop.querySelector('.error'):app.querySelector('.error')
  const message=/fetch|network|JSON|decode|image data/i.test(e.message)?'연결을 확인하고 새로고침하세요. 사진 전송이 계속 실패하면 관리자에게 연락하세요.':e.message
  if(error)error.textContent=message
  else toast(message)
 }finally{busy=false;if(button)button.disabled=false}
}
function navigate(i,e=false){
 if(busy)return
 pop.close()
 page=i;external=e
 if(page!==4&&location.hash)history.replaceState(null,'',location.pathname)
 render()
 scrollTo(0,0)
 if([0,2,4,5].includes(i))act(async()=>{})
}
function render(){
 $('head').innerHTML='<button class="brand" onclick="go(0)">'+icon('logo',28)+'H.story</button><nav>'+
 pages.slice(0,4).map((t,i)=>btn('<span class=mobile>'+icon(['home','cal','list','book'][i])+'</span>'+t,'go('+i+')',page===i?'on':'')).join('')+'</nav><div class=tools>'+
 btn(icon('qr',18)+'입·퇴실','go(4)','soft')+(user.manager?btn('관리','go(5)'):'')+btn(user.login?'내 정보':'로그인',user.login?'go(6)':'login()','white')+'</div>'
 app.innerHTML=(!user.login&&[1,2,4,5,6].includes(page)?'<div class=narrow>'+box(pages[page],'<p class=notice>발급받은 계정으로 로그인해 주세요.</p>'+btn('로그인','login()','blue wide'))+'</div>':[home,booking,historyPage,guide,qr,manage,profile][page]())+
 '<footer>H.story　·　한국 시간 '+user.now.slice(11,16)+' 기준 '+btn('새로고침','act(async()=>{})','link')+'</footer>'
}
function home(){
 const current=data.find(x=>x.mine&&x.r.length&&x.s===2)||data.find(x=>x.mine&&x.s<2&&hours(x.ends)>now)
 const hero='<section class=hero><div>'+pill(date(0))+'<h2>'+(current?name(current):'오늘의 연습실')+'</h2><p>'+
 (current?states[current.s]+' · '+date(current.d)+' '+time(current):'보컬방 · 악기방 　09:00 – 익일 02:00')+'</p>'+
 (current?btn('내 예약 보기','detail('+current.t+')','blue'):btn('연습실 예약','go(1)','blue'))+btn('악기 대여','go(1,true)','white')+
 '</div><img src="studio.webp" alt="햇빛이 비치는 합주실과 기타, 드럼"></section>'
 return hero+weekSchedule()+'<div class=split>'+box('내 예약',user.login?rows(x=>x.mine&&x.s<3):btn('로그인하고 예약 확인','login()','soft'),btn('전체 보기','go(2)','link'))+
 box('보유 장비',inventoryPanel())+'</div>'
}
function rows(test,mode){
 return data.filter(test).map(x=>{
  const i=x.t
  let actions=btn('상세','detail('+i+')','mini white')
  if(mode==='qr'){
   if(x.s===2)actions=(x.r.length?btn('인원 변경','people('+i+')','mini white'):'')+btn(x.r.length?'퇴실':'반납','check('+i+')','blue mini')
   else if(hours(x.begins)<=now+1/6)actions=btn(x.r.length?'입실':'수령','check('+i+')','blue mini')
  }
  if(mode==='admin'&&x.s===0)actions+=btn('거절','change('+i+',4)','white mini')+btn('승인','change('+i+',1)','blue mini')
  return line(name(x)+' · '+teams[i],date(x.d)+' '+time(x),status(x)+actions)
 }).join('')
}
function detail(i){
 const x=data[i]
 const can=x.mine||user.manager
 modal(name(x),line(teams[i]||'공간 현황',date(x.d)+' · '+time(x),status(x))+
 (x.m?line('이용 목적',x.m):'')+(x.g.length?line('사용 악기',x.g.map(j=>gear[j]).join(', ')):'')+
 (x.p.length?line(x.p.length===1?'이용자 이름':'참여자',x.p.join(', ')):'')+(can&&x.s<2?btn('예약 취소','change('+i+',5)','white wide'):'')+
 (can&&[1,2].includes(x.s)?btn('입·퇴실 / 반납','go(4)','blue wide'):'')+'<div class=error></div>')
}
async function change(i,s){
 if(await askUser(name(data[i])+' 예약을 '+({1:'승인',4:'거절',5:'취소'})[s]+'하시겠어요?'))
 act(()=>api(({1:'approve',4:'reject',5:'cancel'})[s],{id:data[i].id}),'처리했습니다.')
}
function historyPage(){
 return '<h1>대여 현황</h1>'+box('현재 이용 중',rows(x=>x.s===2),btn('입·퇴실','go(4)','link'))+box('신청 및 예약',rows(x=>x.s<2))+box('지난 기록',rows(x=>x.s>2))
}
function login(){
 modal('H.story 로그인',form('<label>아이디<input name=login required autocomplete=username></label><label>비밀번호<input name=password required type=password autocomplete=current-password></label>','signIn(this)','로그인'))
}
function signIn(f){
 act(async()=>{sessionStorage.hs=(await api('login',Object.fromEntries(new FormData(f)))).ticket},'로그인했습니다.')
}
function profile(){
 return '<div class=narrow>'+box('내 정보',line(esc(user.login),esc(user.team),pill(roleNames[user.role]))+
 btn('로그아웃','logout()','white')+form('<label>현재 비밀번호<input type=password name=old required></label><label>새 비밀번호<input name=password type=password minlength=10 required></label>','updatePassword(this)','비밀번호 변경 후 로그아웃'))+'</div>'
}
function logout(){act(async()=>{await api('logout');sessionStorage.removeItem('hs');page=0;logs=[]})}
function updatePassword(f){act(async()=>{await api('password',Object.fromEntries(new FormData(f)));page=0},'변경했습니다. 다시 로그인하세요.')}
function names(input){return (input||'').split(',').map(x=>x.trim()).filter(Boolean)}
function applyBooking(f){
 const get=k=>new FormData(f).getAll(k).map(Number)
 if(!external&&!$('extra').value.trim()){ $('extra').focus();return toast('이용자 이름을 입력하세요.') }
 const d=+$('dt').value,r=get('roomId'),g=external||r.includes(1)?get('eq'):[]
 const payload={r,g,begins:serial(d,+$('begin').value),ends:serial(external?+$('until').value:d,+$('finish').value),m:$('purpose').value,
 p:external?[]:[$('extra').value.trim()],place:$('place')?.value,taker:$('taker')?.value}
 act(async()=>{await api('book',payload);page=2},'승인을 요청했습니다.')
}
function savePeople(i,f){
 const p=new FormData(f).getAll('person').map(j=>user.rows[i].p[j]).concat(names($('joiner').value))
 act(()=>api('people',{id:data[i].id,p:[...new Set(p)],actor:$('writer').value}),'인원 변경 완료')
}
function renderDoor(){
 $('head').innerHTML='<div class="brand">'+icon('logo',28)+'H.story</div><a href="/">홈으로</a>'
 if(completed){
  app.innerHTML='<div class="narrow">'+box(doorLabel+' 완료',line(completed,doorLabel+' 체크리스트를 제출했습니다.',pill('저장 완료','green'))+
   btn('다른 예약 선택','location.reload()','wide soft'))+'</div>'
  return
 }
 const hint=door[1]==='enter'?'시작 10분 전부터 이용할 수 있는 승인 예약입니다.':'입실을 마친 예약입니다. 퇴실할 공간과 시간을 확인하세요.'
 const cards=data.map(x=>line(name(x),date(x.d)+' · '+time(x),
  btn(doorLabel+' 체크리스트','check('+x.t+')','blue'))).join('')
 const empty='<p class="notice">지금 '+doorLabel+'할 수 있는 예약이 없습니다.</p>'
 app.innerHTML='<div class="narrow"><h1>'+doorLabel+' 체크리스트</h1><p class="muted">'+hint+'</p>'+
  box('예약 선택',cards||empty,btn('새로고침','boot()','link'))+'</div>'
}

function qrPoster(action,title){
 const token=doorCodes?.[action]
 if(!/^[a-f0-9]{48}$/.test(token||''))return '<div class="doorCard '+action+'"><h3>'+title+' QR</h3><p>코드를 불러오지 못했습니다.</p>'+btn('다시 시도','go(5)','white mini')+'</div>'
 const url=location.origin+'/#'+action+'='+token
 const qr=new StudioQR(8,0)
 qr.addData(url)
 qr.make()
 const canvas=document.createElement('canvas')
 const size=qr.modules.length
 const unit=16
 canvas.width=(size+8)*unit
 canvas.height=canvas.width+156
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#fff'
 ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.fillStyle='#102844'
 ctx.textAlign='center'
 ctx.font='bold 62px sans-serif'
 ctx.fillStyle=action==='enter'?'#0864bd':'#09735e'
 ctx.fillText('H.story  '+title+' QR',canvas.width/2,90)
 ctx.fillStyle='#102844'
 qr.modules.forEach((row,y)=>row.forEach((on,x)=>{
  if(on)ctx.fillRect((x+4)*unit,106+(y+4)*unit,unit,unit)
 }))
 ctx.font='32px sans-serif'
 ctx.fillText('스캔 후 로그인 없이 체크리스트 작성',canvas.width/2,canvas.height-26)
 const png=canvas.toDataURL()
 return `<div class="doorCard ${action}">
  <h3>${title} QR</h3>
  <button type="button" class="doorZoom" aria-label="${title} QR 크게 보기" onclick="expandDoor(this)">
   <img alt="${title} QR" src="${png}"><span>크게 보기</span>
  </button>
  <a class="doorDownload" href="${png}" download="Hstory-${action}.png">${title} QR 저장</a>
 </div>`
}
function expandDoor(button){
 const card=button.closest('.doorCard')
 const title=card.querySelector('h3').textContent
 modal(title,'<div class="doorLarge '+(card.classList.contains('enter')?'enter':'exit')+'"></div>')
 const holder=pop.querySelector('.doorLarge')
 holder.append(card.querySelector('img').cloneNode(),card.querySelector('a').cloneNode(true))
 pop.scrollTop=0
}
function doorPanel(){
 if(!doorCodes)return '<p class="muted">입실·퇴실 QR을 불러오는 중입니다.</p>'+btn('다시 불러오기','go(5)','white mini')
 return '<div class="doorPair">'+qrPoster('enter','입실')+qrPoster('exit','퇴실')+'</div>'+
 '<p class="notice">입실할 때는 파란색 입실 QR을, 퇴실할 때는 초록색 퇴실 QR을 사용하세요. 로그인 없이 제출할 수 있으니 두 코드는 현장에서만 공유해 주세요.</p>'
}

function qr(){
 const available=x=>(x.mine||user.manager)&&(x.s===2||x.s===1&&x.d===0&&hours(x.ends)>now)
 return '<div class=narrow><h1>입·퇴실</h1><p class=muted>시작 10분 전부터 입실할 수 있습니다.</p>'+box('오늘의 연습',rows(x=>available(x)&&x.r.length,'qr'))+box('외부 악기 수령 · 반납',rows(x=>available(x)&&!x.r.length,'qr'))+btn('매뉴얼 보기','go(3)','wide white')+'</div>'
}
function photoField(out){
 return `<div class="upload" ${out?'':'hidden'}>
  <label class="picker">${icon('camera')}<span>사진 촬영 또는 선택</span>
    <input type="file" accept="image/*" ${out?'required':'disabled'} onchange="previewPhoto(this)">
  </label>
  <img alt="선택한 사진 미리보기" hidden>
  <div class="photoActions" hidden><span role="status"></span>
   <button class="white mini" type="button" onclick="clearPhoto(this.closest('.upload'))">사진 삭제</button>
  </div>
 </div>`
}
function clearPhoto(box){
 const input=box.querySelector('input'),img=box.querySelector('img')
 input.value=''
 input.setCustomValidity('')
 img.hidden=true
 img.removeAttribute('src')
 box.querySelector('.photoActions').hidden=true
 box.querySelector('.picker span').textContent='사진 촬영 또는 선택'
}
function toggleIssue(check){
 const box=check.closest('.task').querySelector('.upload')
 box.hidden=!check.checked
 const input=box.querySelector('input')
 input.disabled=box.hidden
 input.required=check.checked
 if(box.hidden)clearPhoto(box)
}
function previewPhoto(input){
 const box=input.closest('.upload'),img=box.querySelector('img'),file=input.files[0]
 if(!file)return clearPhoto(box)
 const url=URL.createObjectURL(file),probe=new Image()
 input.setCustomValidity('사진을 불러오는 중입니다.')
 img.hidden=true
 box.querySelector('.photoActions').hidden=false
 const status=box.querySelector('[role=status]')
 status.textContent='사진을 확인하고 있습니다.'
 probe.onload=probe.onerror=()=>{
  URL.revokeObjectURL(url)
  if(input.files[0]!==file||!input.isConnected)return
  if(!probe.naturalWidth){
   clearPhoto(box)
   input.setCustomValidity('열 수 없는 사진입니다. 다른 사진을 선택하세요.')
   input.reportValidity()
   return
  }
  probe.alt=img.alt
  img.replaceWith(probe)
  input.setCustomValidity('')
  box.querySelector('.picker span').textContent='사진 다시 선택'
  status.textContent='제출 전에 사진을 확인하세요.'
 }
 probe.src=url
}
function taskRow(room,title,k,out){
 const photo=!out||k===0
 return `<div class="task" data-key="${room}_${k}" data-room="${room}" data-skip="${k===1||k===2}">
  <label><input type="checkbox" ${out?'required':'onchange="toggleIssue(this)"'}> ${title}</label>
  ${photo?photoField(out):''}</div>`
}
function askUser(message){
 const dialog=document.createElement('dialog')
 dialog.className='confirmBox'
 dialog.innerHTML='<h2>확인</h2><p></p><form method="dialog"><button class="white" value="cancel">돌아가기</button><button class="blue" value="yes">확인</button></form>'
 dialog.querySelector('p').textContent=message
 document.body.append(dialog)
 return new Promise(resolve=>{
  dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==='yes')}
  dialog.showModal()
 })
}

function includeTask(room,k,out,title){
 if(!out)return true
 if(room===2)return k!==1&&!/에어컨/.test(title)
 return !(room>=0&&[4,5].includes(k)&&/화장실/.test(title))
}
function checkAreas(x,list,out){
 const areas=x.r.length?[...new Set([...x.r,2])]:[-1]
 return areas.map(room=>{
  const hall=room===2
  const rows=list.map((t,k)=>{
   if(!includeTask(room,k,out,t))return ''
   if(hall&&!out&&k===0)t='장비가 켜져 있음'
   return taskRow(room,t,k,out)
  }).join('')
  return '<h3 class="areaHeading">'+(hall?'메인홀 · 공용 공간':rooms[room]||name(x))+'</h3>'+rows+
   (hall&&!out?'<label><input type="checkbox" id="hallChecked" required> 메인홀 상태를 확인했습니다.</label>':'')
 }).join('')
}
function check(i){
let x=data[i],out=x.s==2,next=door?(x.following||[]):data.filter(y=>y.s==1&&y.begins===x.ends&&x.r.some(j=>y.r.includes(j))),list=x.r.length?out?tasks:['에어컨 또는 장비가 켜져 있음','이전 정리 상태 불량','장비 사용이 어려움']:[out?'악기 반납 상태 확인':'악기 상태 이상']
window.nextBookings=next
const identity=door?affiliationFields('', 'affiliation'):''
const confirmation=door?'<label><input type="checkbox" required id="confirmed"> 모든 공간의 점검 내용을 확인했습니다.</label>':''
modal(door?doorLabel+' 체크리스트':out?'일괄 반납':'입실 · 수령 확인',line(name(x),(door?date(x.d):teams[x.t])+' · '+time(x))+form(identity+'<label for="actor">이름</label><input id=actor maxlength=60 required pattern=".*\\S.*" placeholder="체크리스트 작성자 이름">'+(out&&next.length?'<label><input type=checkbox id=pass onchange="togglePass('+i+')"> 다음 예약자에게 인계합니다</label><select hidden id=team onchange="togglePass('+i+')"><option value="">다음 예약 소속 선택</option>'+next.map(y=>'<option value="'+y.id+'">'+(door?esc(y.team):teams[y.t])+' · '+name(y)+'</option>').join('')+'</select><div id=feedback class=muted></div>':'')+(out?'':'<p class=notice>이상이 있는 항목만 체크하고 사진을 첨부하세요. 담당자에게도 직접 연락해 주세요.</p>')+checkAreas(x,list,out)+confirmation+(out?'<p class=notice>체크 후 사진을 첨부하세요. 제출이 완료될 때까지 창을 닫지 마세요.</p>':''),'finishCheck('+i+',this)',door?doorLabel+' 제출':out?'증빙 확인 후 일괄 반납':'확인 후 시작'))
}
function togglePass(i){let on=$('pass').checked;$('team').hidden=!on;let n=nextBookings.find(y=>String(y.id)==$('team').value);$('feedback').textContent=!on?'':n?'인계하는 방의 에어컨·조명만 면제됩니다. 메인홀은 점검해 주세요.':'다음 예약의 소속을 정확히 선택해 주세요.'
document.querySelectorAll('.task').forEach(t=>{t.hidden=!!(on&&n&&n.r.includes(+t.dataset.room)&&t.dataset.skip=='true');t.querySelectorAll('input').forEach(v=>v.disabled=t.hidden)})}

async function compress(file){
 const image=await createImageBitmap(file)
 const canvas=document.createElement('canvas')
 const scale=Math.min(1,1000/Math.max(image.width,image.height))
 canvas.width=image.width*scale;canvas.height=image.height*scale
 canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
 image.close()
 return canvas.toDataURL('image/jpeg',0.72).split(',')[1]
}
function finishCheck(i,f){
 const x=data[i]
 act(async()=>{
  const info={id:x.id,actor:$('actor').value.trim(),photos:{},checks:[]}
  if(x.r.length&&x.s===1)info.hallChecked=$('hallChecked').checked
  if(door && !info.actor)throw Error('이름을 입력하세요.')
  if($('pass')?.checked){
   if(!$('team').value)throw Error('인계 소속을 선택하세요.')
   info.pass=+$('team').value
  }
  for(const task of f.querySelectorAll('.task')){
   if(task.hidden||!task.querySelector('input').checked)continue
   const key=task.dataset.key
   info.checks.push(key)
   const file=task.querySelector('[type=file]')?.files[0]
   if(file)info.photos[key]=await compress(file)
  }
  if(!f.isConnected||!pop.open)return
  if(door){
   const fields=f.elements
   info.affiliation=(fields.namedItem('affiliation').value==='other'?fields.customTeam.value:fields.namedItem('affiliation').value).trim()
   if(!info.affiliation)throw Error('소속을 입력하세요.')
   info.confirmed=$('confirmed').checked
   info.tasks=user.tasks
   info.code=door[2]
   await api('door_'+door[1],info)
   completed=name(x)+' · '+time(x)
  }else await api(x.s===2?'exit':'enter',info)
 },'저장을 완료했습니다.')
}
function manage(){
 if(!user.manager)return home()
 const sections=['예약 승인','입·퇴실 기록','악기·장비 관리','매뉴얼 편집','퇴실 항목','계정 관리','입실·퇴실 QR']
 const menu=sections.map((t,i)=>btn(t,'admin='+i+';go(5)',i===admin?'soft':'')).join('')
 const sectionsHtml=[
 rows(x=>x.s===0,'admin')+'<h3>승인된 예약</h3>'+rows(x=>x.s===1),
 admin===1?recordList():'',
 admin===2?inventoryPanel(true):'',
 manuals.map((m,i)=>line(esc(m.t),esc(m.b),btn('수정','edit(1,'+i+')'))).join('')+btn('매뉴얼 작성','edit(1)','wide soft'),
 tasks.map((t,i)=>line(t,i===0?'사진 필수':'체크 필수',btn('수정','edit(2,'+i+')'))).join('')+btn('항목 추가','edit(2)','wide soft'),
 accounts(),
 admin===6?doorPanel():''
 ]
 return '<div class="row adminTop"><h1>관리자</h1>'+btn(icon('qr',18)+'입실·퇴실 QR','admin=6;go(5)','soft')+'</div><div class=admin><aside>'+menu+'</aside>'+box(sections[admin],sectionsHtml[admin])+'</div>'
}
const filters={all:'전체',done:'사용 완료',unused:'미사용',live:'이용 중',closed:'취소·거절'}
let logFilter='all',beforeIds=[null]
async function logPage(filter,offset=0){
 if(busy)return
 const old=beforeIds,previous=logFilter
 beforeIds=offset===1?[...old,logs[29].id]:offset===-1?old.slice(0,-1):[null]
 logFilter=filter
 busy=true
 try{
  logs=await requestRecords()
  render()
  document.querySelector('.admin section')?.scrollIntoView({block:'nearest'})
 }catch(e){beforeIds=old;logFilter=previous;toast(e.message)}
 finally{busy=false}
}
function requestRecords(){
 return api('records',{filter:logFilter,before:beforeIds.at(-1)})
}
const logState=x=>x.s===3?'done':x.s===2?'live':x.s<2?'unused':'closed'
function recordBadge(x){
 const state=logState(x)
 return '<span class="recordBadge '+state+'">'+(state==='closed'?states[x.s]:filters[state])+'</span>'
}
function period(x){
 const d=x.begins.slice(0,10),last=x.ends.slice(0,10)
 return d.replaceAll('-','.')+'  '+x.begins.slice(11,16)+' – '+(last===d?'':last.replaceAll('-','.')+' ')+x.ends.slice(11,16)
}
function contact(x){
 const names=x.events.find(e=>e.action==='book')?.detail?.people||x.p
 return esc(names?.join(', ')||'')
}
function recordList(){
 const tabs=Object.entries(filters).map(([key,title])=>btn(title,"logPage('"+key+"')",key===logFilter?'blue mini':'white mini')).join('')
 const list=logs.slice(0,30).map((x,i)=>{
  const count=x.events.reduce((n,e)=>n+e.keys.length,0)
  const issues=x.events.some(e=>e.action==='enter'&&e.detail?.checks?.length)
  const info=[esc(x.team),contact(x),x.s<2?(hours(x.ends)<=now?'기간 종료':states[x.s]):''].filter(Boolean)
  return `<button class="recordCard ${logState(x)}" onclick="openRecord(${i})">
   <span class="recordMain"><span class="recordTitle">${name(x)} <small>#${x.id}</small></span>
   <span>${period(x)}</span><span>${info.join(' · ')}</span></span>
   <span class="recordMeta">${recordBadge(x)}<span>${issues?'이상 보고 · ':''}${count?'사진 '+count+'장':'사진 없음'}</span></span>${icon('right',17)}</button>`
 }).join('')
 return '<div class="recordTabs">'+tabs+'</div>'+(list||'<p class="notice">해당하는 예약 기록이 없습니다.</p>')+
 '<div class="recordTabs">'+(beforeIds.length>1?btn('이전 30건','logPage(logFilter,-1)','white mini'):'')+
 (logs.length>30?btn('다음 30건','logPage(logFilter,1)','white mini'):'')+'</div>'
}
function checkLabel(event,key){
 const [r,k]=key.split('_'),entry=event.action==='enter'
 const label=r==='-1'?(entry?'악기 상태 이상':'악기 반납 상태 확인'):
 entry?[r==='2'&&event.detail.hallChecked?'장비가 켜져 있음':'에어컨 또는 장비가 켜져 있음','이전 정리 상태 불량','장비 사용이 어려움'][k]:
 event.detail.labels?.[k]||user.tasks[k]
 return (rooms[r]?rooms[r]+' · ':'')+esc(label||'점검 항목')
}
function openRecord(index){
 if(!user.manager)return
 const x=logs[index],room=x.r.length
 const names={book:'예약 신청',approve:'예약 승인',reject:'거절',cancel:'취소',people:'인원 변경',enter:room?'입실':'수령',exit:room?'퇴실':'반납'}
 const events=x.events.map((e,i)=>{
  const info=e.detail||{},checks=info.checks||[]
  const actor=[e.actor||e.login,info.affiliation,info.guest?'현장 QR':''].filter(Boolean).map(esc).join(' · ')
  const photos=e.keys.map((key,j)=>`<figure><button type="button" class="evidence" data-event="${i}" data-file="${j}">사진 불러오는 중…</button><figcaption>${checkLabel(e,key)}</figcaption></figure>`).join('')
  const report=e.action==='enter'?(checks.length?'<strong class="issue">이상 보고</strong>':'이상 없음'):e.action==='exit'?'점검 완료':''
  return `<article class="eventReport"><b>${names[e.action]||esc(e.action)}</b>
    <time>${new Date(e.logged).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</time>
    <div class="muted">${actor}</div>
    ${e.action==='people'?esc((info.people||[]).join(', ')):''}
    ${info.handover?'인계 소속 · '+esc(info.handover)+'<br>':''}${report}${info.hallChecked?'<div class=muted>메인홀 점검 완료</div>':''}
    ${checks.length?'<ul>'+checks.map(k=>'<li>'+checkLabel(e,k)+'</li>').join('')+'</ul>':''}
    ${photos?'<div class="proofGrid">'+photos+'</div>':''}</article>`
 }).join('')
 modal('예약 상세 #'+x.id,'<div class="recordView">'+line(name(x),period(x),recordBadge(x))+
  line(esc(x.team),[contact(x),esc(x.m)].filter(Boolean).join(' · '))+
  (events||'<p>등록된 기록이 없습니다.</p>')+'</div>')
 pop.scrollTop=0
 pop.querySelectorAll('.evidence').forEach(el=>loadProof(el,x.events[+el.dataset.event]))
}
async function loadProof(el,event){
 const key=event.keys[+el.dataset.file]
 el.disabled=true
 try{
  const src=await api('photo',{id:event.id,key})
  if(!src)throw Error()
  const image=new Image()
  image.alt=checkLabel(event,key)
  image.src='data:image/jpeg;base64,'+src
  await image.decode()
  if(!el.isConnected)return
  el.replaceChildren(image)
  el.title='사진 크게 보기'
  el.onclick=()=>{
   const viewer=document.createElement('dialog')
   viewer.className='fullProof'
   viewer.innerHTML='<div class="row"><b>'+checkLabel(event,key)+'</b>'+btn('닫기',"this.closest(&quot;dialog&quot;).close()",'white mini')+'</div>'
   viewer.append(image.cloneNode())
   viewer.onclose=()=>viewer.remove()
   document.body.append(viewer)
   viewer.showModal()
  }
 }catch{
  el.textContent='사진 다시 불러오기'
  el.onclick=()=>loadProof(el,event)
 }finally{el.disabled=false}
}
function config(patch){
 act(()=>api('config',{gear:user.gear,allowed,tasks:user.tasks,guides:manuals,...patch}),'저장했습니다.')
}
async function changeLoan(i){
 const on=!allowed.includes(i)
 if(!await askUser(user.gear[i]+' 대여 범위를 '+(on?'외부 대여 가능':'실내 전용')+'으로 변경할까요?'))return
 config({allowed:on?[...allowed,i]:allowed.filter(j=>j!==i)})}
function edit(k,i=-1){
 const m=manuals[i]
 modal(['악기','매뉴얼','퇴실 항목'][k],form('<label>이름 또는 제목<input id=itemTitle maxlength=60 required value="'+(k===2?tasks[i]||'':k===1?esc(m?.t||''):'')+'"></label>'+
 (k===1?'<label>공간<select id=where>'+options(rooms,m?.i)+'</select></label><label>내용<textarea required id=bodyText>'+esc(m?.b||'')+'</textarea></label>':''),'storeItem('+k+','+i+')','저장'))
}
function storeItem(k,i){
 const field=['gear','guides','tasks'][k],items=[...user[field]],title=$('itemTitle').value.trim()
 if(!title)return
 items[i<0?items.length:i]=k===1?{t:title,b:$('bodyText').value,i:+$('where').value}:title
 config({[field]:items})
}
const roleNames = {developer:'개발자', manager:'관리자', representative:'예약 담당자'}

function accounts(){
 const developer = user.role === 'developer'
 const actions = btn('예약 담당자 추가','member()','white') +
  (developer ? btn(icon('plus',16)+'관리자 추가','member(-1,true)','blue') : '')
 const rows = user.members.map((m,i)=>{
  const editable = m.role === 'representative' || (developer && m.role === 'manager')
  const controls = editable ? btn('수정','member('+i+')','mini white') : ''
  const badge = pill(roleNames[m.role],m.role==='representative'?'gray':'')
  return line(esc(m.login),esc(m.team)+(m.enabled?'':' · 사용 중지'),badge+controls)
 })
 return '<div class="pick" style="margin:16px 0">'+actions+'</div>'+rows.join('')
}

const affiliations = ['하음성', '조선대', '전남대', '본부', '북구', '광산']

function affiliationFields(team = '', fieldName = 'team'){
 const custom = !!team && !affiliations.includes(team)
 const options = affiliations.map(name =>
  '<option'+(name===team?' selected':'')+'>'+name+'</option>'
 ).join('')
 return '<label>소속<select required name="'+fieldName+'" onchange="toggleAffiliation(this)">'+
  '<option value="" disabled'+(!team?' selected':'')+'>소속을 선택하세요</option>'+
  options+'<option value="other"'+(custom?' selected':'')+'>기타</option></select></label>'+
  '<div'+(custom?'':' hidden')+'><label>소속 직접 입력'+
  '<input name="customTeam" maxlength="40" pattern=".*\\S.*" placeholder="소속명을 입력하세요" '+
  (custom?'required':'disabled')+' value="'+esc(custom?team:'')+'"></label></div>'
}

function toggleAffiliation(select){
 const input = select.form.elements.customTeam
 const custom = select.value==='other'
 input.closest('div').hidden = !custom
 input.disabled = !custom
 input.required = custom
 if(custom)input.focus()
}

function member(i=-1, addManager=false){
 const m = user.members[i]
 const role = m?.role || (addManager ? 'manager' : 'representative')
 const title = m ? '계정 수정' : roleNames[role]+' 추가'
 const selector = user.role==='developer' ?
  '<label>권한<select name="role">'+
  ['representative','manager'].map(key=>'<option value="'+key+'" '+(key===role?'selected':'')+'>'+roleNames[key]+'</option>').join('')+
  '</select></label><p class="muted">관리자는 예약 승인, 증빙 사진 열람, 예약 담당자 계정 관리가 가능합니다.</p>' : ''
 const fields = '<input type="hidden" name="mode" value="'+(m?'edit':'create')+'">'+
  '<label>아이디<input name="login" required minlength="3" maxlength="30" autocomplete="off" placeholder="영문 소문자, 숫자, 밑줄, 하이픈" '+
  (m?'readonly value="'+esc(m.login)+'"':'')+'></label>'+
  affiliationFields(m?.team)+selector+
  '<label>'+(m?'새 비밀번호':'비밀번호')+'<input type="password" minlength="10" autocomplete="new-password" name="password" '+
  (m?'placeholder="변경할 때만 입력"':'placeholder="10자 이상, 72바이트 이내" required')+'></label>'+
  '<label><input type="checkbox" name="enabled" '+(!m||m.enabled?'checked':'')+'> 사용 허용</label>'+
  (m?'<p class="muted">저장하면 해당 계정의 기존 로그인 세션이 종료됩니다.</p>':'')
 modal(title,form(fields,'saveMember(this)','저장'))
}
async function saveMember(f){
 const payload = Object.fromEntries(new FormData(f))
 if(payload.team==='other') payload.team = payload.customTeam.trim()
 delete payload.customTeam
 payload.enabled = !!payload.enabled
 const existing = user.members.find(m=>m.login===payload.login)
 if(payload.role==='manager' && existing?.role!=='manager' &&
    !await askUser(payload.login+' 계정에 관리자 권한을 부여할까요?'))return
 act(()=>api('member',payload),'계정을 저장했습니다.')
}
async function boot(){
 app.innerHTML='<p class=notice>연습실 일정을 불러오고 있습니다.</p>'
 try{await refresh()}catch(e){
 app.innerHTML=box('H.story','<p>일정을 불러올 수 없습니다. '+esc(e.message)+'</p>'+btn('다시 연결','boot()','soft'))
 }
}
boot()
setInterval(()=>{if(!completed&&user.now&&!busy&&!pop.open&&[0,2,4].includes(page)&&!document.hidden)act(async()=>{})},60000)
