const paths={crate:'M12 2 2 7v10l10 5 10-5V7L12 2ZM2 7l10 5 10-5M12 12v10M7 4.5l10 5',camera:'M3 7h4l2-3h6l2 3h4v13H3Z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',home:'M3 10l9-7 9 7v11h-6v-7H9v7H3Z',cal:'M3 5h18v16H3zM7 3v5m10-5v5M3 11h18',list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',book:'M12 6Q6 3 2 5v15q5-2 10 0 5-2 10 0V5q-5-2-10 1v14',qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4m-7-1v1m7-7h0',user:'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21v-2q0-5 8-5t8 5v2',mic:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 10a7 7 0 0 0 14 0M12 17v4m-4 0h8',note:'M9 17V6l12-3v12M9 9l12-3M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0m12-2a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',hall:'M3 3h18v18H3zM7 3q0 8-4 9 4 2 4 9M17 3q0 8 4 9-4 2-4 9M3 17h18',plus:'M5 12h14M12 5v14',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',x:'M6 6l12 12M18 6L6 18',admin:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'}
const icon=(k,n=20)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k=='logo'?3:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
const rooms=['보컬방','악기방','메인홀'],states=['승인 대기','예약 완료','이용 중','사용 완료','거절','취소'],pages=['홈','예약','예약 현황','매뉴얼','입·퇴실','관리자','내 정보','장비 현황']
let data=[], gear=[], teams=[], tasks=[], allowed=[], manuals=[], logs=[], user={}, now, today, start, day=0, admin=7
const door = location.hash.match(/^#(enter|exit)=([a-f0-9]{48})$/)
const doorLabel = door?.[1]==='enter'?'입실':'퇴실'
let completed = ''
let doorCodes
let page=door||location.hash==='#entry'?4:0
window.addEventListener('hashchange',()=>location.reload())
const app=document.getElementById('app'),pop=document.getElementById('pop')
const $=id=>document.getElementById(id),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),tm=h=>(h>=24?'익일 ':'')+String(Math.floor(h)%24).padStart(2,'0')+(h%1?':30':':00'),date=d=>{let x=new Date(today+d*86400000);return (x.getUTCMonth()+1)+'월 '+x.getUTCDate()+'일 ('+'일월화수목금토'[x.getUTCDay()]+')'},btn=(t,f,c='')=>`<button type="button" class="${c}" onclick="${f}">${t}</button>`,pill=(s,c='')=>`<span class="pill ${c}">${s}</span>`,status=x=>pill(stateText(x),late(x)?'orange':expired(x)||x.blocked?'gray':['orange','','green','gray','gray','gray'][x.s]),name=x=>x.r.length?x.r.map(i=>rooms[i]).join(' · '):x.g.map(i=>gear[i]).join(' · '),time=x=>tm(x.a)+' – '+(x.end!=x.d?date(x.end)+' ':'')+tm(x.b),line=(t,u,c='',pre='')=>`<div class="line">${pre}<div class="grow"><b>${t}</b><div class="muted">${u}</div></div>${c}</div>`,box=(t,c,b='')=>`<section><div class="row"><h2>${t}</h2>${b}</div>${c||'<p class="notice">내역이 없습니다.</p>'}</section>`,ico=i=>'<span class="ico">'+icon(['mic','note','hall'][i])+'</span>',options=(l,j)=>l.map((t,i)=>`<option value="${i}" ${i==j?'selected':''}>${t}</option>`).join(''),go=i=>{if(i===1){mode='book';day=0}navigate(i)},form=(body,fn,title)=>`<form onsubmit="event.preventDefault();${fn}">${body}<div class=error role="alert" id=err></div><button type="submit" class=blue>${title}</button></form>`
const reservable=rooms.slice(0,2)
function modal(title,content){
 pop.classList?.remove('destructive')
 if(!pop.open)visit(true)
 pop.innerHTML='<div class="row dialogHead"><h2 id="dialogTitle">'+title+'</h2>'+
  '<button type="button" class="dismiss" aria-label="닫기" onclick="pop.close()">'+icon('x',20)+'</button></div>'+content
 if(!pop.open)pop.showModal()
 pop.scrollTop=0
 pop.querySelector?.('.dismiss')?.focus?.({preventScroll:true})
}
function feedback(target,message){
 if(!target)return toast(message)
 target.textContent=message
 target.scrollIntoView?.({block:'nearest'})
}
function actionBar(content){return '<div class="actionBar">'+content+'</div>'}
const artSlots={
 book:['예약 신청','calendar'], direct:['관리자 직접 예약','calendar'], block:['예약 차단','cleaning'],
 history:['예약 현황','drums'],guide:['이용 매뉴얼','guide'],scan:['입·퇴실 · QR 안내','scan'],
 enter:['입실 체크리스트','arrival'],exit:['퇴실 체크리스트','departure'],done:['입·퇴실 제출 완료','thanks']
}
const artGroups={
 "예약 관리": {
  "wait": "기다림",
  "approve": "승인",
  "cancel": "취소",
  "reschedule": "일정 변경"
 },
 "시설 관리": {
  "inspect": "점검",
  "lights": "조명 단속",
  "repair": "장비 수리",
  "alert": "이상 신고",
  "barrier": "이용 제한"
 },
 "안내와 소통": {
  "announce": "공지",
  "bell": "알림",
  "help": "문의",
  "note": "메모"
 },
 "계정과 운영": {
  "key": "로그인",
  "shield": "계정 보호",
  "stats": "이용 통계",
  "admin": "관리자"
 },
 "현장 활동": {
  "camera": "사진 촬영",
  "handoff": "인계",
  "tidy": "정리 정돈",
  "cheer": "응원"
 },
 "기존 마스코트": {
  "calendar": "예약",
  "guide": "매뉴얼",
  "scan": "QR 인증",
  "arrival": "입실",
  "departure": "퇴실",
  "thanks": "제출 완료",
  "cleaning": "청소",
  "guitar": "기타",
  "drums": "드럼",
  "vocal": "보컬"
 }
}
const presets=Object.assign({},...Object.values(artGroups))
// Missing key = built-in art, empty string = explicitly hidden.
let menuArt={},artReady=false
async function artRequest(change={}){
 const res=await fetch(endpoint.replace(/hs_api$/,'hs_menu_images'),{method:'POST',
  headers:{apikey:publishable,'Content-Type':'application/json'},body:JSON.stringify(change),signal:AbortSignal.timeout(change.p_slot?20000:5000)})
 const result=await res.json()
 if(!res.ok)throw Error(result.message||'메뉴 이미지를 불러오지 못했습니다.')
 menuArt=result||{}
 artReady=true
}
function artImage(key,value=menuArt[key]){
 if(value==='')return ''
 const asset=Object.hasOwn(presets,value)?value:artSlots[key][1]
 const src=(Object.hasOwn(artGroups['기존 마스코트'],asset)?'':'presets/')+asset+'.webp'+(['wait','bell','shield','lights'].includes(asset)?'?v=27':asset==='cleaning'?'?v=23':'')
 return '<img class="menuArt" width="96" height="96" src="'+esc(src)+'" alt="">'
}
function pageIntro(title,subtitle,key){
 return '<div class="pageIntro"><div><h1>'+title+'</h1><p>'+subtitle+'</p></div>'+artImage(key)+'</div>'
}
function artPanel(){
 if(!artReady)return '<p class="notice">이미지를 불러오지 못했습니다. 새로고침해 주세요.</p>'
 return '<p class="muted">메뉴에 표시할 그림을 선택하세요. 저장하면 모든 사용자에게 적용됩니다.</p><div class="artList">'+
 Object.entries(artSlots).map(([key,[title]])=>{
  const value=menuArt[key]
  return '<div class="artRow"><div class="artTile">'+(artImage(key)||'없음')+'</div><div class="grow"><b>'+title+'</b><div class="muted">'+(value===''?'이미지 없음':Object.hasOwn(presets,value)?presets[value]:'기본 이미지')+'</div></div>'+
   btn('변경',"editArt('"+key+"')",'mini white')+'</div>'
 }).join('')+'</div>'
}
function editArt(key){
 if(!user.manager||!artReady)return
 const current=menuArt[key]??'default'
 const option=(id,title,content)=>'<label class="presetChoice"><input type="radio" name="preset" value="'+id+'" '+(current===id?'checked':'')+'>'+content+'<span>'+title+'</span></label>'
 const choices=Object.entries(artGroups).map(([name,items])=>
  '<h3>'+name+'</h3><div class="presetGrid">'+Object.entries(items).map(([id,title])=>option(id,title,artImage(key,id))).join('')+'</div>').join('')
 modal(artSlots[key][0]+' 이미지',form(
  '<div class="presetPicker"><div class="presetGrid artModes">'+option('default','기본 이미지',artImage(key,null))+option('','이미지 없음',icon('x',24))+'</div>'+choices+'</div>',
  "saveArt(this,'"+key+"')",'저장'))
}
function saveArt(f,key){
 if(!user.manager)return
 const id=f.elements.preset.value
 if(id!==''&&id!=='default'&&!Object.hasOwn(presets,id))return
 act(()=>artRequest({p_slot:key,p_image:id==='default'?null:id,p_ticket:sessionStorage.hs||''}),'메뉴 이미지를 저장했습니다.')
}
let weekRoom=1,weekOffset=0
function weekRows(d){
 return data.filter(x=>x.d===d&&x.r.includes(weekRoom)&&x.s<3&&!expired(x)).sort((a,b)=>a.a-b.a)
}
function weekDetail(d){
 const list=weekRows(d)
 modal(rooms[weekRoom]+' · '+date(d),list.map(x=>line((teams[x.t]||'예약')+' · '+time(x),stateText(x),btn('상세','detail('+x.t+')','mini soft'))).join('')||'<p class="notice">예정된 예약이 없습니다.</p>')
}
function weekSelect(room,offset){
 weekRoom=room
 weekOffset=offset;visit()
 $('roomWeek').outerHTML=weekSchedule()
 document.querySelectorAll?.('.roomCard').forEach(card=>card.setAttribute('aria-pressed',String(+card.dataset.room===weekRoom)))
}
function weekSchedule(){
 const first=7*weekOffset-new Date(today).getUTCDay()
 const short=d=>{const t=new Date(today+d*millis);return (t.getUTCMonth()+1)+'월 '+t.getUTCDate()+'일'}
 const tabs=[1,0].map(i=>'<button type="button" aria-pressed="'+(weekRoom===i)+'" onclick="weekSelect('+i+','+weekOffset+')">'+rooms[i]+'</button>').join('')
 const axis=[0,3,6,9,12,15,17].map(i=>'<span style="top:'+i*100/17+'%">'+String((9+i)%24).padStart(2,'0')+'</span>').join('')
 const entries=[]
 const visibleStates=new Set()
 const cols=Array.from({length:7},(_,i)=>{
  const d=first+i,dom=new Date(today+d*millis).getUTCDate()
  const elapsed=d<0?100:d===0?Math.min(100,Math.max(0,(now-9)*100/17)):0
  const blocks=weekRows(d).map(x=>{
   const start=Math.max(9,x.a),end=Math.min(26,x.b)
   if(end<=start)return ''
   visibleStates.add(x.blocked?'blocked':x.s)
   const team=teams[x.t]||'예약',label=team+' · '+time(x)+' · '+states[x.s]
   const from=tm(start).replace('익일 ',''),to=tm(end).replace('익일 ','')
   const duration=end-start
   entries.push('<button type="button" class="wkEntry wk'+(x.blocked?'BlockOff':x.s)+'" onclick="detail('+x.t+')"><span>'+dom+'일 ('+'일월화수목금토'[i]+')</span><b>'+team+'</b><span>'+time(x)+'</span></button>')
   const compact=duration<1?'tiny':duration<2?'short':'full'
   return '<button type="button" class="wkBlock wk'+(x.blocked?'BlockOff':x.s)+' '+compact+'" style="top:'+((start-9)*100/17)+'%;height:'+((end-start)*100/17)+'%" aria-label="'+date(d)+' '+label+'" title="'+label+'" onclick="detail('+x.t+')"><b>'+team+'</b><span>'+from+'</span><span>'+to+'</span></button>'
  }).join('')
  const needle=d===0&&now>=9&&now<26?'<i class="wkNow" style="top:'+((now-9)*100/17)+'%"></i>':''
  const header='<button type="button" class="wkDate" aria-label="'+date(d)+' 예약 보기" onclick="weekDetail('+d+')" '+(d<0?'disabled':d===0?'aria-current="date"':'')+'>'+'일월화수목금토'[i]+'<b>'+dom+'</b></button>'
  return '<div class="wkCol '+(d===0?'wkToday':d<0?'wkPast':'')+'">'+header+'<div class="wkTrack"><div class="wkElapsed" style="height:'+elapsed+'%"></div>'+blocks+needle+'</div></div>'
 }).join('')
 const rangeLabel=short(first)+' – '+short(first+6)
 return `<div id="roomWeek">
  <section class="weekPanel" aria-label="주간 예약 현황">
   <div class="row weekHeading"><h2><img src="guitar.webp" width="38" height="38" alt="">공간별 예약 현황</h2><span class="wkClock">현재 시간 ${user.now.slice(11,16)}</span></div>
   <div class="row weekControls"><div class="wkRooms" role="group" aria-label="공간 선택">${tabs}</div>
    <span class="weekRange">${rangeLabel}</span>
    ${btn(weekOffset?icon('left',16)+'이번 주':'다음 주'+icon('right',16),'weekSelect('+weekRoom+','+(1-weekOffset)+')','switchWeek')}</div>
   <div class="wkTable" aria-label="${rangeLabel}"><div class="wkAxis">${axis}</div>${cols}</div>
   <div class="wkKey"><span class="wk1">예약 완료</span><span class="wk0">승인 대기</span><span>빈 시간</span><span class="pastKey">지난 시간</span>${visibleStates.has(2)?'<span class="wk2">이용 중</span>':''}${visibleStates.has('blocked')?'<span class="blockedKey">차단</span>':''}</div>
  </section>
  ${btn('연습실 예약하기','go(1)','blue wide bookRoom')}
  ${entries.length?box(rooms[weekRoom]+' 예약 내역',entries.join(''),'<small class="muted">'+rangeLabel+'</small>'):''}
 </div>`
}

function people(i){let x=data[i];modal('이용 인원 변경',line(name(x),time(x))+form(x.p.map((p,j)=>'<label><input type=checkbox name=person checked value="'+j+'"> '+p+'</label>').join('')+'<label>합류자 추가</label><input id=joiner placeholder="이름을 쉼표로 구분"><label>변경 처리자</label><input id=writer required pattern=".*\\S.*"><small>퇴실한 사람은 체크를 해제하세요.</small>','savePeople('+i+',this)','변경 저장'))}
function checks(l,k){return '<div class=pick>'+l.map((s,i)=>k==='eq'&&!user.inventory.some(x=>!x.archived&&x.room===1&&x.gear===i)?'':`<label class="pill gray"><input type=checkbox name=${k} value="${i}" ${k=='roomId'&&i==1?'onchange="instruments.hidden=!this.checked"':''}> ${s}</label>`).join('')+'</div>'}
function equipmentForm(index,kind){
 const external=places.indexOf(stockPlace)>0
 const item=index<0?{room:external?3:1,place:external?stockPlace:'',name:'',qty:1,spec:'',kind}:user.inventory[index]
 const locked=index>=0
 const actions=locked&&user.manager?'<div class="equipmentActions">'+
  btn('장소 이동',"stockAction("+index+",'stock_move')",'soft mini')+
  btn('삭제',"stockAction("+index+",'stock_archive')",'white mini stockDelete')+'</div>':''
 const fields=
 '<label>보관 장소<select id="stockZone" onchange="togglePlace(this)" '+(locked?'disabled':'')+'>'+orderedPlaces.map(t=>'<option value="'+places.indexOf(t)+'" '+(placeOf(item)===t?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'+
 '<label id="placeLabel" '+(item.room===3?'hidden':'')+'>연습실 내부 위치<select id="stockRoom" '+(locked?'disabled':'')+'>'+options(rooms,item.room===3?1:item.room)+'</select></label>'+
 '<label>'+item.kind+' 이름<input required id="stockName" maxlength="60" placeholder="예시) 스피커" value="'+esc(item.name)+'"></label>'+
 '<label>수량 (개)<input type="number" inputmode="numeric" min="1" max="9999" step="1" id="stockQty" required value="'+item.qty+'"></label>'+
 '<label>모델 또는 제원 (선택)<input id="stockSpec" maxlength="160" placeholder="예시) 500w 액티브" value="'+esc(item.spec||'')+'"></label>'
 modal(item.kind+(index<0?' 추가':' 수정'),actions+form(fields+stockFields(item),"saveEquipment("+index+",'"+item.kind+"')",'저장'))
}
function togglePlace(el){
 $('placeLabel').hidden=el.value!=='0'
}
function saveEquipment(index,kind){
 const zone=+$('stockZone').value
 const payload={index,kind,place:zone?places[zone]:'',rev:user.inventoryRev,room:zone?3:+$('stockRoom').value,name:$('stockName').value.trim(),qty:+$('stockQty').value,spec:$('stockSpec').value.trim()}
 if(!payload.name){$('err').textContent='이름을 입력해 주세요.';return}
 const file=pop.querySelector('[type=file]').files[0]
 Object.assign(payload,{damaged:+$('damaged').value,repair:$('repair').value,inspected:$('inspected').value})
 act(async()=>{payload.jpeg=file?await compress(file):$('removeStock')?.checked?'':undefined;await api('inventory',payload)},'보유 장비를 저장했습니다.')
}
function guideEquipment(i){
 if(i===2)return '공용 이동 공간 · 입실과 퇴실 때 함께 점검'
 return (user.inventory||[]).filter(x=>!x.archived&&x.room===i).map(x=>esc(x.name)+' '+x.qty+'개'+(x.spec?' ('+esc(x.spec)+')':'')).concat('에어컨').join(' · ')
}
function guide(){return pageIntro('이용 매뉴얼','공간별 장비와 퇴실 점검 항목을 확인하세요.','guide')+rooms.map((t,i)=>box(t,line(guideEquipment(i),'','',ico(i))+manuals.filter(m=>m.i==i).map(m=>line(esc(m.t),esc(m.b))).join('')+'<details style="margin-top:14px"><summary>퇴실 체크리스트</summary>'+tasks.filter((t,k)=>includeTask(i,k,true,t)).join(' · ')+'</details>')).join('')}
let range=[],mode='book'
const expired=x=>x.s<2&&hours(x.ends)<=now
const late=x=>x.s===2&&hours(x.ends)<=now
const stateText=x=>x.blocked&&x.s===1?'예약 차단':expired(x)?'미사용':late(x)?'퇴실 누락':states[x.s]
const duration=m=>[m>=60?Math.floor(m/60)+'시간':'',m%60?m%60+'분':''].filter(Boolean).join(' ')||'1분 미만'
function availability(){
 return '<div class="roomCards">'+[1,0].map(i=>{
  const list=data.filter(x=>x.r.includes(i)&&x.s<3&&x.d===0&&x.b>now).sort((a,b)=>a.a-b.a)
  const x=list[0],end=x?.a??26
  const active=x&&(x.a<=now||x.s===2)
  const overdue=data.some(y=>late(y)&&y.r.includes(i))
  const heading=overdue?'퇴실 확인 필요':active?stateText(x):now<9?'운영 시작':!x?'마감까지':x.blocked?'예약 차단까지':'다음 예약까지'
  const label=overdue?'관리자 확인 중':active?tm(x.b)+'까지':now<9?'09:00':duration(Math.floor((end-now)*60))+' 이용 가능'
  const detail=x?tm(x.a)+' · '+(x.blocked?'예약 차단':teams[x.t]||'예약')+(x.s===0?' (승인 대기)':''):'익일 02:00 마감'
  return `<button type="button" class="roomCard ${i?'band':'vocal'}" data-room="${i}" aria-pressed="${weekRoom===i}" onclick="weekSelect(${i},0)">
   <span class="roomArt"><strong>${rooms[i]}</strong><span lang="en">${i?'BAND':'VOCAL'}</span>
    <img src="${i?'drums':'vocal'}.webp" alt="" width="94" height="94"></span>
   <span class="roomInfo"><small>${heading}</small><b>${label}</b><small>${detail}</small></span>
  </button>`
 }).join('')+'</div>'
}
function plan(m){mode=m;range=[];day=0;navigate(1)}
function booking(){
 const block=mode==='block',direct=mode==='direct'
 range=[]
 return '<div class="narrow bookingPage">'+pageIntro(({block:'예약 차단',direct:'관리자 직접 예약',book:'예약 신청'})[mode],block?'장비 고장이나 시설 점검 등으로 예약을 받을 수 없는 공간과 시간을 지정하세요.':'오전 9시부터 다음 날 새벽 2시까지',mode)+box('공간과 날짜',form(
 '<div class=roomChoice onchange="resetRange()">'+reservable.map((r,i)=>'<label><input type=checkbox name=roomId value="'+i+'" '+(weekRoom===i?'checked':'')+'>'+r+'</label>').join('')+'</div>'+
 '<label>이용일<select id=dt onchange="day=+this.value;resetRange()">'+options(Array.from({length:15},(_,i)=>date(i)),day)+'</select></label>'+
 '<div class="row timeHeading"><h3>이용 시간</h3>'+btn('다시 선택','resetRange()','link mini')+'</div><p class=muted>첫 칸과 마지막 칸을 선택하세요. 한 칸은 30분입니다.'+(block?'':' 최대 8칸(4시간)')+'</p><div id=slots></div>'+
 '<div id=selection role=status aria-live=polite></div>'+
 (block?'<label>차단 사유<input required id=purpose maxlength=600></label>':
 (direct?affiliationFields('','affiliation'):'<p class=notice>'+esc(teamLabel(user.team))+' · 승인 후 이용 가능 · 진행 중 최대 3건</p>')+
 '<div id=instruments><label>사용 악기</label>'+checks(gear,'eq')+'</div><label>이용 목적<input required id=purpose maxlength=600 placeholder="공연 준비"></label><label>실제 이용자 이름 (1명)<input id=extra required maxlength=60 pattern="[^,，、;；]+"></label><p class=muted>메인홀은 입·퇴실 시 함께 점검합니다.</p>'),
 'applyBooking(this)',block?'차단 등록':direct?'즉시 예약 확정':'승인 요청'))+'</div>'
}
function chosen(){return [...document.querySelectorAll('[name=roomId]:checked')].map(el=>+el.value)}
function resetRange(){
 range=[]
 if($('instruments')){
  $('instruments').hidden=!chosen().includes(1)
  document.querySelectorAll('[name=eq]').forEach(el=>{
   const item=user.inventory.find(j=>j.gear===+el.value)
   if(item?.damaged>=item?.qty){el.disabled=true;el.parentElement.title='고장';el.parentElement.style.opacity='.4'}
  })
 }
 paintSlots()
}
function obstacle(i,r){
 const a=9+i/2
 if(!r.length)return '공간 선택'
 if(!day&&a<now)return '지난 시간'
 const conflict=data.find(x=>x.s<3&&x.d===day&&x.a<a+0.5&&x.b>a&&r.some(v=>x.r.includes(v)))
 return conflict?stateText(conflict):''
}
function selectSlot(i){
 const r=chosen()
 if(obstacle(i,r))return
 if(range.length!==2||range[0]===range[1]&&range[0]!==i){
  const a=Math.min(range[0]??i,i),b=Math.max(range[0]??i,i)
  if(mode!=='block'&&b-a>=8)return toast('최대 8칸(4시간)까지 선택할 수 있습니다.')
  for(let k=a;k<=b;k++)if(obstacle(k,r))return toast('빈 시간이 연속된 구간만 선택하세요.')
  range=[a,b]
 }else if(i===range[0]&&i===range[1])range=[]
 else if(i===range[1]+1){
  if(mode!=='block'&&i-range[0]>=8)return toast('최대 4시간입니다.')
  range[1]=i
 }else range=[i,i]
 paintSlots()
}
function paintSlots(){
 const r=chosen()
 const lastSlot=document.activeElement?.dataset?.slot
 $('slots').innerHTML=[['오전',0,6],['오후',6,18],['저녁',18,30],['익일 새벽',30,34]].map(([t,a,b])=>'<h4>'+t+'</h4><div class=slotgrid>'+Array.from({length:b-a},(_,j)=>{
  const i=a+j,why=obstacle(i,r),on=i>=range[0]&&i<=range[1]
  return '<button type=button data-slot="'+i+'" aria-label="'+tm(9+i/2)+'부터 '+tm(9.5+i/2)+'까지 '+why+'" '+(why?'disabled':'')+' aria-pressed="'+on+'" onclick="selectSlot('+i+')">'+tm(9+i/2).replace('익일 ','')+(why?'<small>'+why+'</small>':'')+'</button>'
 }).join('')+'</div>').join('')
 if(lastSlot!=null)$('slots').querySelector('[data-slot="'+lastSlot+'"]')?.focus({preventScroll:true})
 $('selection').innerHTML=range.length?date(day)+' · '+tm(9+range[0]/2)+' – '+tm(9.5+range[1]/2)+'<br>'+r.map(i=>rooms[i]).join(' · ')+' / '+duration(30*(range[1]-range[0]+1)):'예약할 빈 시간을 선택하세요.'
}
function teamValue(f){const fd=new FormData(f),v=fd.get('affiliation');return v==='other'?fd.get('customTeam').trim():v}
function applyBooking(f){
 if(!range.length){$('slots').scrollIntoView({block:'center'});return toast('예약 시간을 선택하세요.')}
 const r=chosen(),m=$('purpose').value.trim()
 const payload={r,g:r.includes(1)?new FormData(f).getAll('eq').map(Number):[],begins:serial(day,9+range[0]/2),ends:serial(day,9.5+range[1]/2),m,p:$('extra')?[$('extra').value.trim()]:[]}
 if(mode==='block')payload.reason=m
 if(mode==='direct')payload.affiliation=teamValue(f)
 const op=mode
 act(async()=>{await api(op,payload);page=op==='book'?2:5;admin=0;mode='book';visit(false,true)},op==='book'?'승인을 요청했습니다.':'등록했습니다.')
}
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
 const [result]=await Promise.all([
  door ? api('door_list',{direction:door[1],code:door[2]}) : api('list'),
  (!artReady||page===5&&admin===8)?artRequest().catch(()=>{artReady=false}):null
 ])
 user=result
 today=Date.parse(user.today+'T00:00:00Z')
 now=hours(user.now)
 start??=Math.min(18,Math.max(9,Math.floor(now)-2))
 gear=user.gear.map(esc)
 tasks=user.tasks.map(esc)
 allowed=user.allowed
 manuals=user.guides
 teams=user.rows.map(x=>esc(x.blocked?'예약 차단':teamLabel(x.team)))
 data=user.rows.map((x,t)=>{
  const from=hours(x.begins), to=hours(x.ends)
  const d=Math.floor((from-2)/24), end=Math.ceil((to-2)/24)-1
  return {...x,t,d,end,a:from-24*d,b:to-24*end,p:(x.p||[]).map(esc),m:esc(x.m||'')}
 })
 if(door){renderDoor();return}
 if(!user.manager){mode='book';records=[];logs=[];beforeIds=[null];logFilter='all'}
 if(!user.login||!user.manager)balanceQuery=''
 if(!user.login||stockData?.account!==user.login||![0,7].includes(page))stockData=null
 if(user.login&&[0,7].includes(page)){
  try{
   homeLoanError=false
   const loans=await api('loan_list')
   if(loans.rev!==user.inventoryRev)throw Error('장비 정보가 변경되었습니다. 새로고침하세요.')
   const inBalance=page===7&&stockData?.account===user.login&&user.manager&&stockTab==='balance'&&app.querySelector('.balancePanel')
   stockData={...loans,account:user.login}
   if(inBalance){
    refreshBalance()
    const clock=app.querySelector('footer')
    if(clock)clock.firstChild.textContent='H.story　·　한국 시간 '+user.now.slice(11,16)+' 기준 '
    return
   }
  }catch(e){
   stockData=null
   if(page===0){homeLoanError=true;render();return}
   render()
   app.innerHTML=box('장비 현황','<p class="notice">장비 정보를 불러오지 못했습니다.</p>'+btn('다시 불러오기','go(7)','blue'))
   throw e
  }
 }
 if(!user.login){sortAccount=null;sessionStorage.removeItem('hs');logs=[]}
 doorCodes=user.manager&&page===5&&admin===6 ? await api('door_codes') : null
 if(user.manager&&page===5&&[1,7].includes(admin)){records=await allRecords();syncLogs()}
 render()
}
async function act(fn,success=''){
 if(busy)return
 busy=true
 const button=document.activeElement
 const pending=button?.tagName==='BUTTON'&&!button.disabled&&button.isConnected&&!!success
 if(pending){
  button.disabled=true
  button.setAttribute('aria-busy','true')
 }
 try{
  await fn()
  pop.close()
  await refresh()
  if(success)toast(success)
 }catch(e){
  const error=pop.open?pop.querySelector('.error'):app.querySelector('.error')
  const message=/fetch|network|JSON|decode|image data/i.test(e.message)?'연결을 확인하고 새로고침하세요. 사진 전송이 계속 실패하면 관리자에게 연락하세요.':e.message
  feedback(error,message)
 }finally{busy=false;if(pending){button.disabled=false;button.removeAttribute('aria-busy')}}
}
function navigate(i,tab='all'){
 if(busy)return
 pop.close()
 if(i===7){balanceQuery='';stockTab=tab;stockPlace=tab==='all'?defaultPlace:'';stockFilter='all'}
 page=i
 visit()
 if(i===1)day=0
 if(page!==4&&location.hash)history.replaceState(null,'',location.pathname)
 if(i!==1)render();else app.innerHTML='<p role=status class=loading>예약 시간을 확인하고 있습니다.</p>'
 scrollTo(0,0)
 if([0,1,2,4,5,7].includes(i))act(async()=>{})
}
const brandLabel='<img src="hstory.webp" width="32" height="32" alt="">H.story'
let renderedView=''
function render(){
 $('head').innerHTML='<button class="brand" onclick="go(0)">'+brandLabel+'</button><nav aria-label="주 메뉴">'+
 [0,1,2,7].map(i=>btn('<span class=mobile>'+icon(['home','cal','list'][i]||'crate')+'</span>'+pages[i],'go('+i+')',page===i?'on':'')).join('')+'</nav><div class=tools>'+
 btn(icon('qr',18)+'입·퇴실','go(4)','soft')+(user.manager?btn('관리','go(5)'):'')+btn(icon('user',21)+'<span class="accountLabel">'+(user.login?'내 정보':'로그인')+'</span>',user.login?'go(6)':'login()','accountBtn')+'</div>'
 app.innerHTML=backControl()+(!user.login&&[1,2,4,5,6,7].includes(page)?'<div class=narrow>'+box(pages[page],'<p class=notice>발급받은 계정으로 로그인해 주세요.</p>'+btn('로그인','login()','blue wide')+(page===7?btn('이용 매뉴얼','go(3)','white wide'):''))+'</div>':[home,booking,historyPage,guide,qr,manage,profile,stockPage][page]())+
 '<footer>H.story　·　한국 시간 '+user.now.slice(11,16)+' 기준 '+btn('새로고침','act(async()=>{})','link')+'</footer>'
 $('head').querySelector?.('nav .on')?.setAttribute('aria-current','page')
 const view=[page,admin,user.login,mode].join('/')
 if(view!==renderedView&&app.animate&&window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches)
  app.animate([{opacity:.5,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:165,easing:'ease-out'})
 renderedView=view
 if(page===1&&user.login)resetRange()
}
function home(){
 const occupied=data.some(x=>x.r.length&&(x.s===2||x.s<2&&hours(x.begins)<=now&&hours(x.ends)>now))
 const title=now<9?'오늘의 연습실':occupied?'공간별 이용 현황':'지금 이용 가능한 공간'
 const dateLabel=date(0).replace(' (',' ').replace(')','요일')
 return '<div class="studioHome"><div class="row roomHeading"><h1>'+title+'</h1><span>'+dateLabel+'</span></div>'+availability()+weekSchedule()+'<div class=split>'+box('내 예약',user.login?rows(x=>x.mine&&!x.blocked&&!expired(x)&&x.s<3):btn('로그인하고 예약 확인','login()','soft'),btn('전체 보기','go(2)','link'))+
 homeLoans()+'</div></div>'
}
function homeLoans(){
 const title='장비 대여 현황'
 if(!user.login)return box(title,btn('로그인하고 대여 확인','login()','soft'))
 const more=btn('전체 보기',"navigate(7,'loans')",'link')
 if(stockData?.account!==user.login)return box(title,!homeLoanError?'<p role=status class=notice>대여 내역을 불러오는 중입니다.</p>':'<p class=notice>대여 내역을 불러오지 못했습니다.</p>'+btn('다시 불러오기','go(0)','soft'),more)
 const active=loanGroups().filter(l=>(user.manager||l.owner_id===user.login)&&['pending','out'].includes(l.state))
 active.sort((a,b)=>a.due.localeCompare(b.due)||b.id-a.id)
 if(!active.length)return box(title,'<p class=notice>진행 중인 장비 대여가 없습니다.</p>',more)
 const cards=active.slice(0,3).map(l=>{
  const state=loanState(l)
  const team=user.manager?esc(teamLabel(l.team))+' · ':''
  return btn('<span><strong>'+esc(l.title)+' · '+l.qty+'개</strong><small>'+team+'반납 예정 '+esc(l.due)+'</small></span>'+pill(loanNames[state]),'loanDetail('+l.id+')','loanBlock loan-'+state)
 }).join('')
 return box(title+' '+active.length+'건','<div class="homeLoans">'+cards+'</div>',more)
}
function rows(test,mode){
 return data.filter(test).map(x=>{
  const i=x.t
  let actions=btn('상세','detail('+i+')','mini white')
  if(mode==='qr'&&user.manager){
   if(x.s===2)actions=(x.r.length?btn('인원 변경','people('+i+')','mini white'):'')+btn('퇴실','check('+i+')','blue mini')
   else if(hours(x.begins)<=now+1/6)actions=btn('입실','check('+i+')','blue mini')
  }
  if(mode==='qr'&&x.s===2)actions+=reportButton(x)+(user.manager?btn('강제 퇴실',"explain('force',"+x.id+")",'mini danger'):btn('인원 변경','people('+i+')','mini white'))
  if(mode==='admin'&&x.s===0)actions+=btn('거절','change('+i+',4)','danger mini')+btn('승인','change('+i+',1)','blue mini')
  return line(name(x)+' · '+teams[i],date(x.d)+' '+time(x),status(x)+actionBar(actions))
 }).join('')
}
function detail(i){
 const x=data[i]
 const can=x.mine||user.manager
 modal(name(x),line(teams[i]||'공간 현황',date(x.d)+' · '+time(x),status(x))+
 (x.m?line('이용 목적',x.m):'')+(x.g.length?line('사용 악기',x.g.map(j=>gear[j]).join(', ')):'')+
 (x.p.length?line(x.p.length===1?'이용자 이름':'참여자',x.p.join(', ')):'')+(x.reason?line('사유',esc(x.reason)):'')+(can&&x.s<2&&!expired(x)?btn(x.blocked?'차단 해제':'예약 취소','change('+i+',5)','danger wide'):'')+
 (can&&!expired(x)&&!x.blocked&&[1,2].includes(x.s)?btn('입·퇴실','go(4)','blue wide'):'')+'<div class=error role=alert></div>')
}
async function change(i,s){
 if(s!==1)return explain(s===4?'reject':'cancel',data[i].id)
 if(await askUser(name(data[i])+' 예약을 '+({1:'승인',4:'거절',5:'취소'})[s]+'하시겠어요?'))
 act(()=>api(({1:'approve',4:'reject',5:'cancel'})[s],{id:data[i].id}),'처리했습니다.')
}
function historyPage(){
 return '<div class="narrow historyPage">'+pageIntro('예약 현황','공간별 일정과 승인 상태를 확인하세요.','history')+box('현재 이용 중',rows(x=>x.s===2),btn('입·퇴실','go(4)','link'))+box('신청 및 예약',rows(x=>x.s<2&&!expired(x)))+box('지난 기록',rows(x=>x.s>2||expired(x)&&!x.blocked))+'</div>'
}
function login(){
 modal('H.story 로그인',form('<label>아이디<input name=login required autocomplete=username></label><label>비밀번호<input name=password required type=password autocomplete=current-password></label>','signIn(this)','로그인'))
}
function signIn(f){
 act(async()=>{sessionStorage.hs=(await api('login',Object.fromEntries(new FormData(f)))).ticket},'로그인했습니다.')
}
function profile(){
 return '<div class=narrow>'+box('내 정보',line(esc(user.login),esc(teamLabel(user.team)),pill(roleNames[user.role])),btn('로그아웃','logout()','white mini'))+box('비밀번호 변경',form('<label>현재 비밀번호<input type=password name=old required></label><label>새 비밀번호<input name=password type=password minlength=10 required></label>','updatePassword(this)','비밀번호 변경 후 로그아웃'))+'</div>'
}
function logout(){act(async()=>{await api('logout');sessionStorage.removeItem('hs');page=0;logs=[];visit(false,true)})}
function updatePassword(f){act(async()=>{await api('password',Object.fromEntries(new FormData(f)));page=0;visit(false,true)},'변경했습니다. 다시 로그인하세요.')}
function names(input){return (input||'').split(',').map(x=>x.trim()).filter(Boolean)}
function savePeople(i,f){
 const p=new FormData(f).getAll('person').map(j=>user.rows[i].p[j]).concat(names($('joiner').value))
 act(()=>api('people',{id:data[i].id,p:[...new Set(p)],actor:$('writer').value}),'인원 변경 완료')
}
function renderDoor(){
 $('head').innerHTML='<div class="brand">'+brandLabel+'</div><a href="/">홈으로</a>'
 if(completed){
  app.innerHTML='<div class="narrow">'+box(doorLabel+' 완료',artImage('done')+line(completed,doorLabel+' 체크리스트를 제출했습니다.',pill('저장 완료','green'))+
   btn('다른 예약 선택','location.reload()','wide soft'))+'</div>'
  return
 }
 const hint=door[1]==='enter'?'시작 10분 전부터 이용할 수 있는 승인 예약입니다.':'입실을 마친 예약입니다. 사용 중 문제 신고는 퇴실 처리 없이 제출됩니다.'
 const cards=data.map(x=>line(name(x),date(x.d)+' · '+time(x),
  actionBar((x.s===2?reportButton(x):'')+btn(doorLabel+' 체크리스트','check('+x.t+')','blue')))).join('')
 const empty='<p class="notice">지금 '+doorLabel+'할 수 있는 예약이 없습니다.</p>'
 app.innerHTML='<div class="narrow doorPage">'+pageIntro(doorLabel+' 체크리스트',hint,door[1])+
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
 const available=x=>!x.blocked&&(x.mine||user.manager)&&(x.s===2||x.s===1&&x.d===0&&hours(x.ends)>now)
 return '<div class=narrow>'+pageIntro('입·퇴실','예약 시작 10분 전부터 입실할 수 있어요.','scan')+'<p class=notice>'+(user.manager?'관리자는 아래에서 직접 입·퇴실을 처리할 수 있습니다.':'현장에 부착된 입실 또는 퇴실 QR을 스캔하세요. 사용 중 발견한 문제는 퇴실 QR에서 신고할 수 있어요.')+'</p>'+box('오늘의 연습',rows(x=>available(x)&&x.r.length,'qr'))+btn('매뉴얼 보기','go(3)','wide white')+'</div>'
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
 dialog.setAttribute('aria-labelledby','confirmTitle')
 dialog.innerHTML='<h2 id=confirmTitle>처리 확인</h2><p></p><form method="dialog"><button class="white" value="cancel">돌아가기</button><button class="blue" value="yes">확인</button></form>'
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
if(!door&&!user.manager)return toast('현장 QR을 이용하세요.')
let x=data[i],out=x.s==2,next=door?(x.following||[]):data.filter(y=>!y.blocked&&[1,2].includes(y.s)&&hours(y.ends)>now&&y.begins===x.ends&&x.r.some(j=>y.r.includes(j))),list=x.r.length?out?tasks:visual:[out?'악기 반납 상태 확인':'악기 상태 이상']
window.nextBookings=next
const identity=door?affiliationFields('', 'affiliation'):''
const confirmation=door?'<label><input type="checkbox" required id="confirmed"> 모든 공간의 점검 내용을 확인했습니다.</label>':''
modal(door?doorLabel+' 체크리스트':out?'퇴실 체크리스트':'입실 체크리스트',line(name(x),(door?date(x.d):teams[x.t])+' · '+time(x))+form(identity+'<label for="actor">이름</label><input id=actor maxlength=60 required pattern=".*\\S.*" placeholder="체크리스트 작성자 이름">'+(out&&next.length?'<label><input type=checkbox id=pass onchange="togglePass('+i+')"> 다음 예약자에게 인계합니다</label><select hidden id=team onchange="togglePass('+i+')"><option value="">다음 예약 소속 선택</option>'+next.map(y=>'<option value="'+y.id+'">'+(door?esc(teamLabel(y.team)):teams[y.t])+' · '+name(y)+'</option>').join('')+'</select><div id=feedback class=muted></div>':'')+(out?'':'<p class=notice>눈으로 확인한 이상만 체크하고 사진을 첨부하세요. 사용 중 발견한 문제는 퇴실 QR에서 신고하세요. 담당자에게도 직접 연락해 주세요.</p>')+checkAreas(x,list,out)+confirmation+(out?'<p class=notice>체크 후 사진을 첨부하세요. 제출이 완료될 때까지 창을 닫지 마세요.</p>':''),'finishCheck('+i+',this)',door?doorLabel+' 제출':out?'퇴실 제출':'입실 제출'))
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
 const sections=['예약 승인','입·퇴실 기록','악기·장비 관리','매뉴얼 편집','퇴실 항목','계정 관리','입실·퇴실 QR','운영 현황','메뉴 이미지 관리']
 const order=[7,0,1,2,3,4,5,6,8]
 const picker='<select aria-label="관리 메뉴" class="adminPicker" onchange="admin=+this.value;go(5)">'+order.map(i=>'<option value="'+i+'" '+(i===admin?'selected':'')+'>'+sections[i]+'</option>').join('')+'</select>'
 const menu=order.map(i=>btn(sections[i],'admin='+i+';go(5)',i===admin?'soft':'')).join('')
 const sectionsHtml=[
 adminActions()+'<h3>예약 승인 대기</h3>'+(rows(x=>x.s===0&&!expired(x),'admin')||'<p class=notice>승인을 기다리는 예약이 없습니다.</p>')+'<h3>승인된 예약건 확인 및 취소</h3>'+(rows(x=>x.s===1&&!expired(x))||'<p class=notice>예정된 일정이 없습니다.</p>'),
 admin===1?recordList():'',
 admin===2?btn('장비 현황에서 등록·대여·점검 관리','go(7)','blue wide'):'',
 manuals.map((m,i)=>line(esc(m.t),esc(m.b),btn('수정','edit(1,'+i+')'))).join('')+btn('매뉴얼 작성','edit(1)','wide soft'),
 tasks.map((t,i)=>line(t,i===0?'사진 필수':'체크 필수',btn('수정','edit(2,'+i+')'))).join('')+btn('항목 추가','edit(2)','wide soft'),
 accounts(),
 admin===6?doorPanel():'',admin===7?dashboard():'',admin===8?artPanel():''
 ]
 return '<div class="row adminTop"><h1>관리자</h1>'+btn(icon('qr',18)+'입실·퇴실 QR','admin=6;go(5)','soft')+'</div><div class=admin>'+picker+'<aside>'+menu+'</aside>'+box(sections[admin],sectionsHtml[admin])+'</div>'
}
let records=[],query={},month='',offset=0
const actions12={force:'강제 퇴실',review:'관리자 확인 완료',resolve:'조치 완료',note:'관리자 메모',report:'사용 중 문제 신고',direct:'직접 예약',cancel:'예약 취소',reject:'예약 거절'}
const visual=['에어컨 또는 장비가 켜져 있음','쓰레기·정리 상태 불량','장비 외관 파손·부품 이탈','바닥 물기·시설물 파손']
function explain(op,id,issue=null){
 const report=op==='report'
 modal(actions12[op]+' · 예약번호 '+id,form((report&&door?affiliationFields('','affiliation')+'<label>이름<input id=writer required maxlength=60></label>':'')+
 (op==='force'?'<p class=notice>퇴실 점검 없이 사용을 종료합니다. 현장 확인 후 처리하세요.</p>':'')+
 '<label>'+(report?'공간·장비와 증상':op==='note'?'메모':op==='resolve'?'조치 내용':'사유')+'<textarea required maxlength=600 id=reason rows=4 placeholder="'+(report?'악기방 신디 A의 전원은 들어오지만 소리가 나지 않습니다.':'내용을 입력하세요.')+'"></textarea></label>'+
 (report?'<label>현장 사진 (선택)</label>'+photoField(true).replace('required',''):''),
 "submitReason(this,'"+op+"',"+id+","+issue+")",report?'신고 제출':({force:'강제 퇴실 처리',reject:'예약 거절',cancel:'취소 확정',resolve:'조치 완료',note:'메모 저장'})[op]||'저장'))
 if(['force','cancel','reject'].includes(op))pop.classList?.add('destructive')
}
function submitReason(f,op,id,issue){
 const p={id,issue,reason:$('reason').value.trim()}
 if(door)Object.assign(p,{affiliation:teamValue(f),actor:$('writer').value.trim(),code:door[2]})
 const file=f.querySelector('[type=file]')?.files[0]
 act(async()=>{if(file)p.photos={issue:await compress(file)};await api(door?'door_report':op,p)},op==='report'?'신고가 접수됐습니다. 퇴실은 별도로 진행하세요.':'저장했습니다.')
}
function reportButton(x){return btn('사용 중 문제 신고',"explain('report',"+x.id+")",'mini soft')}
async function allRecords(){
 const all=[]
 for(;;){
  const batch=await api('records',{before:all.at(-1)?.id})
  all.push(...batch.slice(0,30))
  if(batch.length<=30)return all
 }
}
const dayKey=x=>serial(Math.floor((hours(x.begins)-2)/24),0).slice(0,10)
const reviewed=x=>x.events.some(e=>e.action==='review')
const issues=x=>x.events.filter(e=>e.action==='report'||e.action==='enter'&&e.detail?.checks?.length)
const unresolved=x=>issues(x).filter(e=>!x.events.some(n=>n.action==='resolve'&&n.detail.issue===e.id))
const recordLabels={pending:'예정',live:'이용 중',late:'퇴실 누락',done:'사용 완료',unused:'미사용'}
const recordOptions={
 '이용 상태':{live:recordLabels.live,late:recordLabels.late,done:recordLabels.done,unused:recordLabels.unused},
 '점검 및 신고':{unchecked:'관리자 미확인',open:'미조치 신고',issue:'이상 보고 전체'}
}
let logFilter='all',beforeIds=[null]
const logState=x=>x.s===3?'done':late(x)?'late':x.s===2?'live':expired(x)?'unused':x.s<2?'pending':'closed'
function filtered(){
 return records.filter(x=>(!query.from||dayKey(x)>=query.from)&&(!query.to||dayKey(x)<=query.to)&&(!query.team||x.team===query.team)&&(!query.room||x.r.includes(+query.room))&&
 (logFilter==='all'||logState(x)===logFilter||logFilter==='issue'&&issues(x).length||logFilter==='open'&&unresolved(x).length||logFilter==='unchecked'&&x.s===3&&!reviewed(x)))
}
function syncLogs(){const list=filtered();if(offset>=list.length)offset=0;logs=list.slice(offset,offset+31);beforeIds=offset?[null,1]:[null]}
function logPage(filter,step=0){logFilter=filter;offset=Math.max(0,step?offset+step*30:0);syncLogs();visit();render()}
function jump(key){
 admin=1
 query={}
 if(key==='unused'){
  query.from=user.today.slice(0,7)+'-01'
  query.to=user.today
 }
 logFilter=key;offset=0;syncLogs();go(5)}
function logFields(){
 const groups=Object.entries(recordOptions).map(([group,options])=>
  '<optgroup label="'+group+'">'+Object.entries(options).map(([key,title])=>
   '<option value="'+key+'" '+(key===logFilter?'selected':'')+'>'+title+'</option>').join('')+'</optgroup>').join('')
 const select=(key,title,values)=>'<label>'+title+'<select onchange="query.'+key+'=this.value;logPage(logFilter)"><option value="">전체</option>'+
  values.map(([v,t])=>'<option value="'+esc(v)+'" '+(query[key]===String(v)?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>'
 const dates=['from','to'].map((k,i)=>'<label>'+(i?'종료일':'시작일')+'<input type=date value="'+(query[k]||'')+'" onchange="query.'+k+'=this.value;logPage(logFilter)"></label>').join('')
 const state='<label class="stateField">기록 상태<select id="recordStatus" class="'+(logFilter==='all'?'':'filterActive')+'" onchange="logPage(this.value)"><option value="all">전체 기록</option>'+groups+'</select></label>'
 return '<div class="logFields">'+dates+
  select('team','소속',[...new Set(records.map(x=>x.team))].map(t=>[t,teamLabel(t)]))+
  select('room','공간',reservable.map((t,i)=>[i,t]))+state+'</div>'+
  '<div class="recordTools"><small role="status">'+filtered().length+'건</small>'+btn('필터 초기화',"query={};logPage('all')",'mini link')+btn('엑셀용 CSV','exportRows()','mini white')+'</div>'
}
function exportRows(){
 const rows=[['예약번호','소속','공간','예약 시간','상태','미조치 건수','확인 완료','사유 및 메모'],...filtered().map(x=>[x.id,teamLabel(x.team),name(x),period(x),stateText(x),unresolved(x).length,reviewed(x)?'예':'아니오',x.events.map(e=>e.detail?.reason).filter(Boolean).join(' / ')])]
 const csv=rows.map(row=>row.map(v=>'"'+String(v).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));link.download='Hstory-'+user.today+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
function todayBookings(){
 const list=data.filter(x=>x.d===0&&!x.blocked&&x.s<=3&&x.r.length).sort((a,b)=>a.a-b.a)
 const rows=list.map(x=>{
  const label=x.s===0?(expired(x)?'미승인':'승인 대기'):'승인 완료'
  return btn('<span><strong>'+teams[x.t]+'</strong><small>'+name(x)+'</small></span>'+
   '<span class="todayTime">'+time(x)+'</span><span class="approval">'+label+'</span>',
   'detail('+x.t+')','todayItem '+(x.s===0?(expired(x)?'elapsed':'waiting'):'approved'))
 }).join('')
 return '<div class="todayList"><div class="row"><h3>오늘 예약 <b>'+list.length+'건</b></h3><small>'+date(0)+'</small></div>'+
  (rows||'<p class="notice">오늘 예약이 없습니다.</p>')+'</div>'
}
function dashboard(){
 month||=user.today.slice(0,7)
 const group=records.filter(x=>dayKey(x).startsWith(month)&&[1,2,3].includes(x.s))
 const stats=xs=>{
  const done=xs.filter(x=>x.s===3),unused=xs.filter(expired).length
  const total=done.reduce((sum,x)=>sum+hours(x.ends)-hours(x.begins),0)
  return [xs.length,done.length,unused,+total.toFixed(1),done.length+unused?Math.round(100*done.length/(done.length+unused))+'%':'–']
 }
 const tiles=[
 ['예약 승인 대기',data.filter(x=>x.s===0&&!expired(x)).length,'admin=0;go(5)'],
 ['퇴실 확인 대기',records.filter(x=>x.s===3&&!reviewed(x)).length,"jump('unchecked')"],
 ['퇴실 누락',records.filter(late).length,"jump('late')",true],
 ['미조치 신고',records.reduce((n,x)=>n+unresolved(x).length,0),"jump('open')",true]]
 const tr=(label,xs)=>'<tr><th>'+esc(label)+'</th>'+stats(xs).map(v=>'<td>'+v+'</td>').join('')+'</tr>'
 return todayBookings()+'<div class=tiles>'+tiles.map(([t,n,f,urgent])=>btn(t+'<b>'+n+'</b>',f,n&&urgent?'alert':'soft')).join('')+'</div>'+
 adminActions()+'<h3>소속별 이용 통계</h3><input type=month aria-label="통계 월" value="'+month+'" onchange="month=this.value;render()">'+
 '<div style="overflow:auto"><table class=stats><tr><th>소속</th><th>확정</th><th>완료</th><th>미사용</th><th>시간</th><th>이용률</th></tr>'+
 tr('전체',group)+[...new Set([...affiliations,...group.map(x=>x.team)])].map(t=>tr(teamLabel(t),group.filter(x=>x.team===t))).join('')+'</table></div>'+
 '<p class=muted>운영일 기준 · 확정은 이용 예정과 완료, 미사용을 포함합니다. 시간은 사용 완료한 예약의 배정 시간이며 두 방을 함께 예약해도 한 번만 계산합니다. 이용률은 완료 ÷ (완료 + 미사용)입니다.</p>'
}
function adminActions(){return '<div class="recordTabs adminActions">'+btn('직접 예약',"plan('direct')",'blue')+btn('예약 차단',"plan('block')",'white')+btn('온라인 입·퇴실','go(4)','soft')+'</div>'}
function recordActions(x){
 const button=(op,id=null)=>btn(actions12[op],"explain('"+op+"',"+x.id+","+id+")",op==='force'?'danger mini':'white mini')
 return '<div class=recordTabs>'+button('note')+(x.s===2?button('force'):'')+(reviewed(x)?pill('관리자 확인 완료','green'):x.s===3?btn('관리자 확인 완료','confirmReview('+x.id+')','blue mini'):'')+'</div>'+
 unresolved(x).map(e=>line('미조치 신고 · '+recordTime(e.logged),esc(e.detail.reason||'입실 이상 보고'),button('resolve',e.id))).join('')
}
async function confirmReview(id){if(await askUser('점검 기록과 사진을 확인하셨나요?'))act(()=>api('review',{id}),'확인 완료')}
function comparePhotos(index){
 const x=logs[index]
 modal('입실 · 퇴실 사진 비교','<div class=compare>'+['enter','exit'].map((a,n)=>{
  const i=x.events.findIndex(e=>e.action===a),e=x.events[i]
  return '<div><h3>'+(n?'퇴실':'입실')+'</h3>'+(e?.keys.map((key,j)=>'<button class=evidence data-event="'+i+'" data-file="'+j+'">불러오는 중</button><small>'+checkLabel(e,key)+'</small>').join('')||'사진 없음')+'</div>'
 }).join('')+'</div>'+btn('상세로 돌아가기','openRecord('+index+')','soft wide'))
 pop.querySelectorAll('.evidence').forEach(el=>loadProof(el,x.events[+el.dataset.event]))
}
async function showStock(index){
 try{const p=await api('equipment_photo',{index});if(p.jpeg)modal(esc(user.inventory[index].name),'<img alt="장비 사진" src="data:image/jpeg;base64,'+p.jpeg+'">')}catch(e){toast(e.message)}
}
function stockFields(item){
 return '<label>고장 수량<input id=damaged type=number required min=0 value="'+(item.damaged||0)+'"></label><label>최근 점검일<input id=inspected type=date value="'+(item.inspected||'')+'"></label><label>수리 메모<textarea id=repair maxlength=400>'+esc(item.repair||'')+'</textarea></label><label>장비 사진 등록·교체</label>'+photoField(true).replace('required','')+(item.photo?'<label><input id=removeStock type=checkbox> 기존 사진 삭제</label>':'')
}
function recordBadge(x){
 const state=logState(x)
 return '<span class="recordBadge '+state+'">'+(state==='closed'?states[x.s]:recordLabels[state])+'</span>'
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
 const list=logs.slice(0,30).map((x,i)=>{
  const count=x.events.reduce((n,e)=>n+e.keys.length,0)
  const flagged=issues(x).length
  const info=[esc(teamLabel(x.team)),contact(x),x.s<2?(hours(x.ends)<=now?'기간 종료':states[x.s]):''].filter(Boolean)
  return `<button class="recordCard ${logState(x)}" onclick="openRecord(${i})">
   <span class="recordMain"><span class="recordTitle">${name(x)} <small>예약번호 ${x.id}</small></span>
   <span>${period(x)}</span><span>${info.join(' · ')}</span></span>
   <span class="recordMeta">${recordBadge(x)}<span>${reviewed(x)?'확인 완료 · ':''}${flagged?(unresolved(x).length?'미조치 · ':'조치 완료 · '):''}${count?'사진 '+count+'장':'사진 없음'}</span></span>${icon('right',17)}</button>`
 }).join('')
 return logFields()+(list||'<p class="notice">해당하는 예약 기록이 없습니다.</p>')+
 (beforeIds.length>1||logs.length>30?'<div class="recordTabs">'+(beforeIds.length>1?btn('이전 30건','logPage(logFilter,-1)','white mini'):'')+
 (logs.length>30?btn('다음 30건','logPage(logFilter,1)','white mini'):'')+'</div>':'')
}
function checkLabel(event,key){
 if(key==='issue')return '사용 중 신고 사진'
 if(event.action==='enter'&&event.detail.version===12){const [r,k]=key.split('_');return rooms[r]+' · '+(key==='2_0'?'장비가 켜져 있음':visual[k])}
 const [r,k]=key.split('_'),entry=event.action==='enter'
 const label=r==='-1'?(entry?'악기 상태 이상':'악기 반납 상태 확인'):
 entry?[r==='2'&&event.detail.hallChecked?'장비가 켜져 있음':'에어컨 또는 장비가 켜져 있음','이전 정리 상태 불량','장비 사용이 어려움'][k]:
 event.detail.labels?.[k]||user.tasks[k]
 return (rooms[r]?rooms[r]+' · ':'')+esc(label||'점검 항목')
}
function recordTime(value){
 return new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})
}
function openRecord(index){
 if(!user.manager)return
 const x=logs[index],room=x.r.length
 const names={...actions12,book:'예약 신청',approve:'예약 승인',reject:'거절',cancel:'취소',people:'인원 변경',enter:room?'입실':'수령',exit:room?'퇴실':'반납'}
 const labels={book:'신청 계정',direct:'직접 예약 계정',approve:'승인 계정',reject:'거절 계정',cancel:'취소 계정',force:'강제 퇴실 계정',review:'확인 계정',resolve:'조치 계정',note:'작성 계정'}
 const events=x.events.map((e,i)=>{
  const info=e.detail||{},checks=info.checks||[]
  const related=info.issue && x.events.find(item=>item.id===info.issue)
  const reasonLabel=({cancel:'취소 사유',reject:'거절 사유',force:'강제 퇴실 사유',resolve:'조치 내용',report:'신고 내용',note:'메모'})[e.action]||'내용'
  const actor=labels[e.action]?labels[e.action]+' · '+esc(e.login||'기록 없음'):[e.actor||e.login,teamLabel(info.affiliation),info.guest?'현장 QR':''].filter(Boolean).map(esc).join(' · ')
  const photos=e.keys.map((key,j)=>`<figure><button type="button" class="evidence" data-event="${i}" data-file="${j}">사진 불러오는 중…</button><figcaption>${checkLabel(e,key)}</figcaption></figure>`).join('')
  const report=e.action==='enter'?(checks.length?'<strong class="issue">이상 보고</strong>':'이상 없음'):e.action==='exit'?'점검 완료':''
  return `<article class="eventReport"><b>${names[e.action]||esc(e.action)}</b>
    <time>${recordTime(e.logged)}</time>
    ${actor?'<div class="muted">'+actor+'</div>':''}
    ${related?'<div>관련 신고 · '+recordTime(related.logged)+' '+esc(related.detail?.reason||'입실 이상 보고')+'</div>':''}
    ${info.reason?'<div>'+reasonLabel+' · '+esc(info.reason)+'</div>':''}
    ${e.action==='people'?esc((info.people||[]).join(', ')):''}
    ${info.handover?'인계 소속 · '+esc(teamLabel(info.handover))+'<br>':''}${report}${info.hallChecked?'<div class=muted>메인홀 점검 완료</div>':''}
    ${checks.length?'<ul>'+checks.map(k=>'<li>'+checkLabel(e,k)+'</li>').join('')+'</ul>':''}
    ${photos?'<div class="proofGrid">'+photos+'</div>':''}</article>`
 }).join('')
 modal('예약 상세 · 예약번호 '+x.id,'<div class="recordView">'+line(name(x),period(x),recordBadge(x))+
  line(esc(teamLabel(x.team)),[contact(x),esc(x.m)].filter(Boolean).join(' · '))+
  recordActions(x)+btn('입실 · 퇴실 사진 비교','comparePhotos('+index+')','soft wide')+(events||'<p>등록된 기록이 없습니다.</p>')+'</div>')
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
  return line(esc(m.login),esc(teamLabel(m.team))+(m.enabled?'':' · 사용 중지'),badge+controls)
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
  (custom?'required':'disabled')+' value="'+esc(custom?team:'')+'"></label>'+(fieldName==='team'||!door?'<small class=muted>예약 현황에 기타(입력한 소속)으로 공개됩니다. 소속명만 입력하세요.</small>':'')+'</div>'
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
function teamLabel(value){
 const t=(value||'').trim()
 return !t||affiliations.includes(t)||t==='기타'||/^기타\(.+\)$/.test(t)?t:'기타('+t+')'
}
function route(){
 return {page,admin,mode,weekRoom,weekOffset,stockTab,stockPlace,stockFilter,logFilter,query:{...query},offset,month}
}
let tracking=false,level=0
function visit(panel=false,replace=false){
 if(!tracking)return
 const previous=history.state
 const next=route()
 if(!panel&&!replace&&!previous?.panel&&JSON.stringify(previous?.view)===JSON.stringify(next))return
 if(previous?.panel&&!panel)replace=true
 if(!replace){
  if(previous?.hs)history.replaceState({...previous,scroll:window.scrollY},'')
  level++
 }
 history[replace?'replaceState':'pushState']({hs:true,level,view:next,panel,scroll:window.scrollY},'')
}
function backControl(){
 return tracking&&level>0?btn('‹ 뒤로가기','history.back()','link mini backLink'):''
}
function connectNavigation(){
 tracking=true
 history.scrollRestoration='manual'
 visit(false,true)
 pop.addEventListener('cancel',event=>{
  if(history.state?.panel){event.preventDefault();history.back()}
 })
 pop.addEventListener('close',()=>{
  if(!pop.open&&history.state?.panel)history.back()
 })
 window.addEventListener('popstate',event=>{
  const state=event.state
  if(!state?.hs)return
  level=state.level
  if(state.panel){visit(false,true);return}
  if(pop.open)pop.close()
  const view=state.view
  if(!view||door)return
  if(JSON.stringify(route())===JSON.stringify(view))return
  ;({page,admin,mode,weekRoom,weekOffset,stockTab,stockPlace,stockFilter,logFilter,query,offset,month}=view)
  if(!user.manager){mode='book';if(page===5)page=0}
  if(!user.login&&[1,2,4,6,7].includes(page))page=0
  if(page===1){day=0;range=[]}
  if(!user.now)return
  render()
  window.scrollTo(0,state.scroll||0)
  if(!busy&&[1,2,4,5,7].includes(page))act(async()=>{})
 })
}

const places=['연습실','지하창고','3층사물함']
// Storage codes are stable. Display order is independent of numeric form values.
const orderedPlaces=[places[1],places[0],places[2]]
const defaultPlace=orderedPlaces[0]
const placeOptions=[...orderedPlaces.map(t=>[t,t]),['','전체 공간']]
let homeLoanError=false,stockData=null,stockTab='all',stockPlace=defaultPlace,stockFilter='all'
const placeOf=item=>item.room===3?item.place:places[0]
const locationText=item=>item.room===3?item.place:'연습실 · '+rooms[item.room]
const loanNames={pending:'승인 대기',out:'대여 중',partial:'부분 반납',verifying:'반납 확인 대기',done:'반납 완료',cancelled:'신청 취소',rejected:'거절',late:'반납 지연'}
const loanSteps={loan_request:'대여 신청',loan_approve:'승인 및 대여',loan_cancel:'신청 취소',loan_reject:'신청 거절',loan_return:'반납',loan_receive:'반납 등록',loan_confirm:'반납 확인 완료',loan_decline:'반납 반려'}
function lateRemainder(l){return l.state==='out'&&l.due<stockData.day&&l.qty>l.back+l.awaiting}
function loanState(l){return l.awaiting?'verifying':l.state!=='out'?l.state:l.due<stockData.day?'late':l.back?'partial':'out'}
const stockLocations=orderedPlaces.flatMap(t=>t===places[0]?rooms.map(r=>'연습실 · '+r):[t])
const stockActions={stock_move:'장소 이동',stock_archive:'삭제',stock_restore:'복구'}
function stockAction(i,op){
 if(!user.manager)return
 const item=user.inventory[i],from=locationText(item),bad=item.damaged||0
 const subject=line(esc(item.name),esc(from)+' · 전체 '+item.qty+'개'+(bad?' · 고장 '+bad+'개':''))
 let fields=''
 if(op==='stock_move'){
  fields='<label>이동할 장소<select name="target" required><option value="">장소 선택</option>'+
   stockLocations.filter(place=>place!==from).map(place=>'<option>'+esc(place)+'</option>').join('')+'</select></label>'+
   quantityField('이동 수량',item.qty,item.qty)+
   (bad?quantityField('이동 수량 중 고장 수량',bad,bad,0):'')+
   '<p class="muted">일부만 옮기면 도착지에 별도 항목으로 등록됩니다. 전체 이동 시 고장 장비도 함께 이동합니다.</p>'
 }else if(op==='stock_archive'){
  fields='<p class="notice">목록과 대여 신청에서 제외됩니다. 기존 이력은 유지되며 삭제 목록에서 복구할 수 있습니다.</p>'
 }else fields='<p class="notice">삭제 전 장소와 수량으로 복구합니다.</p>'
 const label=stockActions[op]
 loanForm(label,subject+fields+loanMemo(op==='stock_archive'?'삭제 사유':'메모 (선택)',op==='stock_archive'),op,{index:i,rev:user.inventoryRev},label)
 if(op==='stock_archive')pop.classList.add('destructive')
}
function archivedItems(){
 if(!user.manager)return
 const rows=user.inventory.map((x,i)=>x.archived?line(esc(x.name)+' · '+x.qty+'개',esc(locationText(x)),btn('복구',"stockAction("+i+",'stock_restore')",'soft mini')):'').join('')
 modal('삭제 목록',rows||'<p class="notice">삭제한 장비가 없습니다.</p>')
}
async function stockHistory(){
 if(!user.manager)return
 modal('장비 변경 이력','<p id="stockHistoryList" role="status">이력을 불러오는 중입니다.</p>')
 const host=$('stockHistoryList')
 try{
  const {events}=await api('stock_history')
  host.outerHTML=events.map(e=>line(esc(e.title)+' · '+e.qty+'개'+(e.damaged?' (고장 '+e.damaged+'개)':''),
   esc(e.origin)+(e.action==='stock_move'?' → '+esc(e.target):'')+'<br>'+recordTime(e.at_time)+' · '+esc(e.actor)+(e.reason?'<br>'+esc(e.reason):''),pill(stockActions[e.action],e.action==='stock_archive'?'orange':'gray'))).join('')||'<p class="notice">기록된 변경 이력이 없습니다.</p>'
 }catch(e){host.textContent=e.message}
}

function activeStock(){return user.inventory.map((_,i)=>stockInfo(i)).filter(x=>!x.item.archived)}
function stockInfo(i){
 const item=user.inventory[i],held=stockData.held.filter(t=>t.idx===i)
 const out=held.reduce((s,t)=>s+t.qty,0),bad=item.damaged||0
 return {item,i,out,bad,free:item.qty-out-bad,place:placeOf(item)}
}
function switchStock(tab,filter='all',place=''){
 stockTab=tab;stockFilter=filter;stockPlace=place;visit();render()
}
// Only managers receive the complete list of loan lines, including returns under review.
let balanceQuery='',balanceSort='default'
const gearSortOptions=[
 ['default','등록순'],['name','이름순 (가나다)'],['reverse','이름순 (역순)'],
 ['low','재고 부족순'],['high','재고 많은순'],['qty','보유 수량순'],['out','대여 수량순']
]
const loanSortOptions=[['default','최신 신청순'],['old','오래된 신청순'],['due','반납일 빠른순'],['status','처리 대기 우선'],['qty','대여 수량순'],['name','장비 이름순']]
let stockSort='default',loanSort='default',sortAccount=null
function sortKey(){return 'hstory.order.v1.'+user.login}
function loadSort(){
 if(sortAccount===user.login)return
 sortAccount=user.login
 let saved={}
 try{saved=JSON.parse(localStorage.getItem(sortKey()))||{}}catch{}
 const valid=(options,key)=>options.some(([k])=>k===key)?key:'default'
 stockSort=valid(gearSortOptions,saved.stock)
 balanceSort=valid(gearSortOptions,saved.balance)
 loanSort=valid(loanSortOptions,saved.loans)

}
function persistSort(){
 try{localStorage.setItem(sortKey(),JSON.stringify({stock:stockSort,balance:balanceSort,loans:loanSort}))}
 catch{toast('이 브라우저에서는 현재 화면에만 정렬을 적용합니다.')}
}
function chooseSort(key){
 if(stockTab==='loans')loanSort=key
 else if(stockTab==='balance')balanceSort=key
 else stockSort=key
 persistSort()
 if(stockTab==='balance')refreshBalance()
 else render()
}
function sortedEquipment(rows,key){
 const byName=(a,b)=>a.item.name.localeCompare(b.item.name,'ko',{numeric:true})
 const sorters={
  default:(a,b)=>a.i-b.i,
  name:byName,reverse:(a,b)=>byName(b,a),low:(a,b)=>a.free-b.free||b.item.qty-a.item.qty,
  high:(a,b)=>b.free-a.free,qty:(a,b)=>b.item.qty-a.item.qty,out:(a,b)=>b.out-a.out
 }
 return rows.slice().sort((a,b)=>(sorters[key]||sorters.default)(a,b)||a.i-b.i)
}
function sortedLoans(rows){
 const rank=l=>['verifying','late','pending','partial','out','done','cancelled','rejected'].indexOf(loanState(l))
 const sorters={old:(a,b)=>a.id-b.id,qty:(a,b)=>b.qty-a.qty,status:(a,b)=>rank(a)-rank(b),
  due:(a,b)=>Number(b.state==='out')-Number(a.state==='out')||a.due.localeCompare(b.due),
  name:(a,b)=>a.items[0].title.localeCompare(b.items[0].title,'ko',{numeric:true})}
 return rows.slice().sort((a,b)=>(sorters[loanSort]?.(a,b)||b.id-a.id))
}
function sortControl(){
 const loan=stockTab==='loans',key=loan?loanSort:stockTab==='balance'?balanceSort:stockSort
 const options=loan?loanSortOptions:gearSortOptions
 return '<div class="stockSort"><select aria-label="'+(loan?'대여 내역 정렬':'장비 정렬')+'" onchange="chooseSort(this.value)">'+options.map(([v,t])=>'<option value="'+v+'" '+(key===v?'selected':'')+'>'+t+'</option>').join('')+'</select></div>'
}

const balanceColors={free:'대여 가능',next:'다음 반납',later:'이후 반납',review:'확인 대기',late:'반납 지연',fault:'고장'}
function balanceItem(x){
 const daily=new Map()
 let review=0,late=0
 for(const row of stockData.rows){
  if(row.idx!==x.i||row.state!=='out')continue
  const wait=row.awaiting||0,left=row.qty-row.back-wait
  review+=wait
  if(left<=0)continue
  if(row.due<stockData.day)late+=left
  else daily.set(row.due,(daily.get(row.due)||0)+left)
 }
 let projected=x.free
 const schedule=[...daily.keys()].sort().map(day=>({day,qty:daily.get(day),total:projected+=daily.get(day)}))
 const next=schedule[0]?.qty||0
 return {...x,schedule,counts:{free:x.free,next,later:Math.max(0,x.out-review-late-next),review,late,fault:x.bad}}
}
function balanceDate(day){
 const [year,m,d]=day.split('-')
 return (year!==stockData.day.slice(0,4)?year+'.':'')+m+'.'+d
}
function balanceLine(x,duplicate){
 const {item,i,free,counts,schedule}=x
 const tags=Object.keys(balanceColors).filter(k=>counts[k])
 const blocks=tags.map(k=>('<i class="unit u-'+k+'"></i>').repeat(counts[k])).join('')
 const hint=schedule.length?'<span class="nextHint">'+balanceDate(schedule[0].day)+' 반납 예정 <b>+'+counts.next+'개</b></span>':''
 const flags=['review','late','fault'].filter(k=>counts[k]).map(k=>'<span class="flag-'+k+'">'+balanceColors[k]+' '+counts[k]+'개</span>').join('')
 const more=schedule.length?'<table><thead><tr><th>반납 예정일</th><th>반납 수량</th><th>예상 재고</th></tr></thead><tbody>'+schedule.map(t=>'<tr><td>'+balanceDate(t.day)+'</td><td>+'+t.qty+'개</td><td>'+t.total+'개</td></tr>').join('')+'</tbody></table><small>예정일에 반납을 확인한 경우의 예상 수량입니다. 확인 대기와 지연 수량은 제외합니다.</small>':'<small>예정된 반납이 없습니다.</small>'
 return '<details class="balanceRow" data-index="'+i+'"><summary><span class="balanceName">'+esc(item.name)+(duplicate?'<small>'+esc(locationText(item))+'</small>':'')+'</span><span class="unitGrid" aria-hidden="true">'+blocks+'</span><span class="balanceNum"><b'+(!free?' class="issue"':'')+'>'+free+'</b> / '+item.qty+'개</span><span class="balanceArrow">⌄</span>'+(hint||flags?'<span class="balanceHints">'+hint+flags+'</span>':'')+'</summary><div class="balanceMore"><b>현재 대여 가능 '+free+'개</b> · 전체 '+item.qty+'개'+more+'</div></details>'
}
function matchesLoan(l,key){
 if(key==='all')return true
 if(key==='out')return l.state==='out'
 if(key==='today')return l.state==='out'&&l.due===stockData.day&&l.qty>l.back+l.awaiting
 if(key==='late')return lateRemainder(l)
 return loanState(l)===key
}
const inspectionDays=30
const inventoryAlerts={
 empty:x=>x.free===0,
 bad:x=>x.bad>0,
 inspect:x=>!x.item.inspected||Date.parse(stockData.day)-Date.parse(x.item.inspected)>=inspectionDays*86400000
}
function alertCards(items,loans){
 const balance=stockTab==='balance'&&user.manager
 const count=key=>loans.filter(l=>matchesLoan(l,key)).length
 const cards=balance?[
  ['대여 중','out','blue',count('out'),'건'],
  ['재고 소진','empty','amber',items.filter(inventoryAlerts.empty).length,'종'],
  ['고장 장비','bad','red',items.reduce((n,x)=>n+x.bad,0),'개'],
  ['점검 필요','inspect','violet',items.filter(inventoryAlerts.inspect).length,'종']
 ]:user.manager?[
  ['대여 승인 대기','pending','amber'],['오늘 반납 예정','today','blue'],
  ['반납 확인 대기','verifying','violet'],['반납 지연','late','red']
 ]:[
  ['내 승인 대기','pending','amber'],['내 대여 중','out','violet'],
  ['오늘 반납 예정','today','blue'],['내 반납 지연','late','red']
 ]
 return '<div class="stockStats">'+cards.map(([title,key,color,n=count(key),unit='건'])=>{
  const tab=balance&&key!=='out'?'balance':'loans'
  const on=stockTab===tab&&stockFilter===key&&!stockPlace&&(!balance||!balanceQuery)
  return '<button type="button" class="stockTile '+(n?'tone-'+color:'')+'" aria-pressed="'+on+'" aria-label="'+title+' '+n+unit+'" onclick="openAlert(\''+tab+'\',\''+(on?'all':key)+'\')"><span>'+title+'</span><strong>'+n+'<small>'+unit+'</small></strong></button>'
 }).join('')+'</div>'
}
function openAlert(tab,key){
 balanceQuery=''
 switchStock(tab,key)
}
function balanceRows(){
 const q=balanceQuery.trim().toLowerCase()
 const matches=inventoryAlerts[stockFilter]
 const all=activeStock()
 const items=sortedEquipment(all.filter(x=>(!matches||matches(x))&&(!stockPlace||stockPlace===x.place)&&x.item.name.toLowerCase().includes(q)),balanceSort)
 const total=all.reduce((n,x)=>n+x.item.qty,0)
 const names=new Set(),duplicates=new Set()
 for(const {item} of items){if(names.has(item.name))duplicates.add(item.name);names.add(item.name)}
 const label={empty:'재고 소진',bad:'고장 장비',inspect:'점검 필요'}[stockFilter]
 return '<div class="balanceSummary"><span>전체 보유 '+total+'개'+(label||q||stockPlace?' · 조회 결과 '+items.length+'종':'')+'</span>'+(label?btn(label+' ×',"switchStock('balance','all',stockPlace)",'soft mini'):'')+'</div>'+
 (stockFilter==='inspect'?'<p class="muted">점검 기록이 없거나 마지막 점검 후 '+inspectionDays+'일 이상 지난 장비입니다.</p>':'')+
 '<div class="balanceKey">'+Object.entries(balanceColors).map(([k,v])=>'<span><i class="unit u-'+k+'"></i>'+v+'</span>').join('')+'</div>'+
 '<div class="balanceLegend"><span>장비명 · 한 칸에 1개</span><span>대여 가능 / 전체</span></div>'+
 (items.map(x=>balanceLine(balanceItem(x),duplicates.has(x.item.name))).join('')||'<p class="notice">해당하는 장비가 없습니다.</p>')
}
function balancePanel(){
 const pick=(label,fn,list,value)=>'<select aria-label="'+label+'" onchange="'+fn+';refreshBalance()">'+list.map(([k,t])=>'<option value="'+k+'" '+(k===value?'selected':'')+'>'+t+'</option>').join('')+'</select>'
 return '<section class="balancePanel"><div class="balanceTools">'+pick('보관 장소','stockPlace=this.value',placeOptions,stockPlace)+sortControl()+'<input aria-label="장비명 검색" type="search" placeholder="장비명 검색" value="'+esc(balanceQuery)+'" oninput="balanceQuery=this.value;refreshBalance()"></div><div id="balanceList">'+balanceRows()+'</div></section>'
}
function refreshBalance(){
 const stats=$('balanceAlerts')
 if(stats)stats.innerHTML=alertCards(activeStock(),loanGroups())
 const list=$('balanceList')
 const open=new Set([...list.querySelectorAll('details[open]')].map(el=>el.dataset.index))
 list.innerHTML=balanceRows()
 list.querySelectorAll('details').forEach(el=>el.open=open.has(el.dataset.index))
}

function stockPage(){
 loadSort()
 const mgr=user.manager
 const top='<div class="row"><h1>장비 현황</h1>'+btn(icon('book',17)+' 매뉴얼','go(3)','white mini')+'</div>'
 if(!stockData||stockData.account!==user.login)return top+'<p class=notice role=status>장비 현황을 불러오는 중입니다.</p>'
 const items=activeStock(),loans=loanGroups().filter(l=>mgr||l.owner_id===user.login)
 const tabs={all:'보유 장비',loans:mgr?'대여 관리':'내 대여 내역',...(mgr?{balance:'재고 현황'}:{})}
 if(!tabs[stockTab]){stockTab='all';stockFilter='all'}
 const stats=alertCards(items,loans)
 const nav='<div class="wkRooms loanNav">'+Object.entries(tabs).map(([k,v])=>btn(v,"switchStock('"+k+"','all',stockPlace)",stockTab===k?'on':'')).join('')+'</div>'
 if(stockTab==='balance'&&mgr)return '<div class="loanPage">'+top+'<div id="balanceAlerts">'+stats+'</div>'+nav+balancePanel()+'</div>'
 const filters=stockTab==='loans'?{all:'전체 내역',today:'오늘 반납 예정',...loanNames}:{all:'전체 상태',free:'대여 가능',out:'대여 중',bad:'고장 있음',...(mgr?{new:'미점검'}:{})}
 if(!placeOptions.some(([p])=>p===stockPlace))stockPlace=defaultPlace
 const picks='<div class="loanPicks"><select aria-label="보관 장소" onchange="switchStock(stockTab,stockFilter,this.value)">'+placeOptions.map(([p,title])=>'<option value="'+esc(p)+'" '+(p===stockPlace?'selected':'')+'>'+esc(title)+'</option>').join('')+'</select><select aria-label="장비 및 대여 상태" onchange="switchStock(stockTab,this.value,stockPlace)">'+Object.entries(filters).map(([k,v])=>'<option value="'+k+'" '+(k===stockFilter?'selected':'')+'>'+v+'</option>').join('')+'</select></div>'
 const match=x=>!stockPlace||x.place===stockPlace
 const content=stockTab==='loans'?sortedLoans(loans).filter(l=>l.items.some(r=>(!stockPlace||(r.original_location?r.original_location.split(' · ')[0]:placeOf(user.inventory[r.idx]))===stockPlace))&&matchesLoan(l,stockFilter)).map(loanRow).join(''):
 sortedEquipment(items,stockSort).filter(x=>match(x)&&(stockFilter==='all'||(stockFilter==='new'?!x.item.inspected:x[stockFilter]>0))).map(stockCard).join('')
 const tools=stockTab==='all'?'<div class="inventoryTools">'+btn(user.manager?'장비 대여':'장비 대여 신청','askLoan()','blue')+(mgr?btn('+ 악기 추가',"equipmentForm(-1,'악기')",'white mini')+btn('+ 장비 추가',"equipmentForm(-1,'장비')",'white mini')+btn('변경 이력','stockHistory()','soft mini')+btn('삭제 목록','archivedItems()','white mini'):'')+'</div>':''
 return '<div class="loanPage">'+top+stats+nav+'<section><div class="stockControls">'+picks+sortControl()+'</div>'+tools+'<div class="stockGrid">'+(content||'<p class="notice">해당하는 내역이 없습니다.</p>')+'</div></section></div>'
}
function stockCard(x){
 const {item,i,out,bad,free}=x
 const title='<div class="stockHead"><div><small>'+esc(locationText(item))+'</small><h3>'+esc(item.name)+'</h3></div>'+pill(free?'가능 '+free+'개':'대여 불가',free?'green':'gray')+'</div>'
 const actions=(item.photo?btn('사진','showStock('+i+')','mini link'):'')+(user.manager?btn('수정','equipmentForm('+i+')','white mini'):'')+
 (user.manager?btn('점검 기록','stockCheck('+i+')','white mini'):'')
 return '<article>'+title+'<div class="muted">'+esc(item.spec||item.kind)+'</div><div class="stockBar"><i style="width:'+100*free/item.qty+'%"></i><i style="width:'+100*out/item.qty+'%"></i></div><div>전체 '+item.qty+' · 대여 중 '+out+' · 고장 '+bad+'</div>'+
 (user.manager?'<small class=muted>최근 점검 '+esc(item.inspected||'없음')+' · '+esc(item.repair||'기록 없음')+'</small>':'')+(actions?'<div class="loanButtons">'+actions+'</div>':'')+'</article>'
}
function loanGroups(){
 const groups=new Map()
 for(const row of stockData.rows){
  const id=row.request_id||row.id
  if(!groups.has(id))groups.set(id,{...row,id,qty:0,back:0,awaiting:0,items:[]})
  const group=groups.get(id)
  group.items.push(row)
  group.qty+=row.qty
  group.back+=row.back
  group.awaiting+=row.awaiting||0
  if(row.awaiting)group.return_token=row.return_token
  if(row.state==='out')group.state='out'
 }
 return [...groups.values()].map(l=>{
  l.items.sort((a,b)=>a.id-b.id)
  l.title=l.items[0].title+(l.items.length>1?' 외 '+(l.items.length-1)+'종':'')
  return l
 })
}
const getLoan=id=>loanGroups().find(l=>l.id===id)
function loanContents(l){
 return l.items.map(r=>{
  const info=stockInfo(r.idx)
  const remaining=l.state==='out'?' · 미반납 '+(r.qty-r.back-(r.awaiting||0))+'개'+(r.awaiting?' · 확인 대기 '+r.awaiting+'개':''):l.state==='pending'?' · 현재 가능 '+info.free+'개':''
  return line(esc(r.title)+' · '+r.qty+'개',esc(r.original_location||locationText(info.item))+remaining,r.state==='done'?pill('반납 완료','green'):r.state==='pending'&&info.free<r.qty?pill('부족','orange'):'')
 }).join('')
}
function mayConfirm(l){return user.manager && l.awaiting>0}
function returnButton(l,style){
 if(l.state!=='out')return ''
 if(l.awaiting)return mayConfirm(l)?btn('반납 확인','verifyReturn('+l.id+')',style):''
 return btn('반납 등록',"processLoan("+l.id+",'loan_return')",style)
}
function verifyReturn(id){
 const l=getLoan(id)
 if(!mayConfirm(l))return
 const submission=l.items.find(r=>r.awaiting).history.at(-1)
 const receipt=submission?line('반납 등록 · '+esc(submission.login),recordTime(submission.at)+(submission.note?'<br>'+esc(submission.note):'')):''
 const rows=l.items.filter(r=>r.awaiting).map(r=>line(esc(r.title),esc(locationText(user.inventory[r.idx])),pill(r.awaiting+'개'))).join('')
 modal('반납 확인 · 대여번호 '+id,line(esc(l.owner_id),'확인할 수량 '+l.awaiting+'개 · 확인 후 미반납 '+(l.qty-l.back-l.awaiting)+'개')+
 receipt+rows+'<p class=notice>실제로 돌려받은 품목과 수량이 일치할 때만 확인해 주세요. 확인한 수량은 대여 가능 재고로 돌아갑니다.</p>'+
 form(loanMemo('확인 메모 (반려 시 필수)')+btn('반려하기','finishReturn(this.form,'+id+',true)','white wide'),'finishReturn(this,'+id+',false)','반납 확인 완료'))
}
function finishReturn(f,id,deny){
 const note=f.elements.note.value.trim(),token=getLoan(id).return_token
 if(deny&&!note)return feedback($('err'),'반려 사유를 입력하세요.')
 act(async()=>{await api(deny?'loan_decline':'loan_confirm',{id,token,note});stockFilter='all';visit(false,true)},deny?'반납을 반려했습니다.':'반납을 확인했습니다.')
}
function loanRow(l){
 const k=loanState(l),active=l.state==='out'
 return '<article class="loanBlock loan-'+k+'"><div class="stockHead"><div><small>대여번호 '+l.id+' · '+l.items.length+'종 '+l.qty+'개</small><h3>'+esc(l.title)+'</h3></div>'+pill(loanNames[k],k==='late'||k==='pending'?'orange':k==='out'?'green':'gray')+'</div>'+
 (user.manager?'<b>'+esc(teamLabel(l.team))+' · '+esc(l.owner_id)+'</b>':'')+'<div class="muted">반납 예정일 '+esc(l.due)+'</div>'+
 (active?'<b class="'+(lateRemainder(l)?'issue':'')+'">'+(lateRemainder(l)&&l.awaiting?'반납 지연 · ':'')+'미반납 '+(l.qty-l.back-l.awaiting)+'개</b> · 확인 완료 '+l.back+'개'+(l.awaiting?' · 확인 대기 '+l.awaiting+'개':''):'')+
 '<div class="loanButtons">'+btn(user.manager&&l.state==='pending'?'신청 검토':'상세 보기','loanDetail('+l.id+')',user.manager&&l.state==='pending'?'blue mini':'white mini')+returnButton(l,'blue mini')+'</div></article>'
}
function loanDetail(id){
 const l=getLoan(id),open=l.state==='pending'
 const action=(label,op,style)=>btn(label,"processLoan("+id+",'"+op+"')",style)
 const actions=open?(user.manager?action('거절','loan_reject','white')+action('승인 및 대여','loan_approve','blue'):action('신청 취소','loan_cancel','white')):returnButton(l,'blue')
 const events=l.items.flatMap((r,i)=>r.history.filter(e=>!i||['loan_return','loan_receive','loan_confirm','loan_decline'].includes(e.op)).map(e=>({...e,title:r.title}))).sort((a,b)=>a.at.localeCompare(b.at))
 modal('대여 상세 · 대여번호 '+id,line(esc(teamLabel(l.team))+' · '+esc(l.owner_id),'반납 예정일 '+esc(l.due),pill(loanNames[loanState(l)]))+
 '<p>'+esc(l.purpose)+'</p><h3>장비 '+l.items.length+'종 · 총 '+l.qty+'개</h3>'+loanContents(l)+'<div class="loanButtons">'+actions+'</div><h3>처리 이력</h3>'+
 events.map(e=>line(loanSteps[e.op]+(['loan_return','loan_receive','loan_confirm','loan_decline'].includes(e.op)?' · '+esc(e.title)+' '+e.qty+'개':''),recordTime(e.at)+(user.manager?' · '+esc(e.login):'')+(e.note&&e.op!=='loan_request'?'<br>'+esc(e.note):''))).join(''))
}
function processLoan(id,op){
 const l=getLoan(id)
 if(op==='loan_return'){
  const fields=l.items.filter(r=>r.qty>r.back).map(r=>'<label class="returnItem"><span>'+esc(r.title)+'<small>'+esc(locationText(user.inventory[r.idx]))+' · 미반납 '+(r.qty-r.back)+'개</small></span><input type=number inputmode=numeric min=0 max="'+(r.qty-r.back)+'" required value="0" name="q'+r.id+'"></label>').join('')
  modal('반납 등록 · 대여번호 '+id,form('<p class=muted>이번에 반납한 수량만 입력하세요. 관리자 확인 후 재고에 반영됩니다.</p>'+btn('남은 수량 모두 입력','fillReturns(this.form)','soft mini')+fields+loanMemo('상태 및 특이사항 (선택)'),'receiveLoan(this,'+id+')','반납 등록'))
  return
 }
 const body=op==='loan_approve'?'<p class=notice>승인 시 모든 품목이 즉시 대여 중으로 바뀝니다.</p>':loanMemo('사유',true)
 loanForm(loanSteps[op],line(esc(l.owner_id)+' · '+l.items.length+'종 '+l.qty+'개','반납 예정일 '+l.due)+loanContents(l)+body,op,{id},loanSteps[op])
}
function fillReturns(f){for(const input of f.querySelectorAll('input[type=number]'))input.value=input.max}
function receiveLoan(f,id){
 const inputs=new FormData(f)
 const items=getLoan(id).items.map(r=>({id:r.id,previous:r.back,qty:+inputs.get('q'+r.id)})).filter(t=>t.qty>0)
 if(!items.length)return feedback($('err'),'반납 수량을 입력하세요.')
 act(async()=>{await api('loan_receive',{id,items,note:inputs.get('note')});stockFilter='all';visit(false,true)},'반납을 등록했습니다. 관리자 확인 대기 중입니다.')
}
function loanForm(title,body,op,params,label){
 modal(title,form(body,'submitLoan(this)',label))
 const el=pop.querySelector('form')
 if(el)el.loanData={op,params}
}
function submitLoan(f){
 const {op,params}=f.loanData
 const p={...params,...Object.fromEntries(new FormData(f))}
 act(async()=>{
  await api(op,p)
  if(stockActions[op]){
   stockFilter='all'
   if(op==='stock_restore')stockPlace=placeOf(user.inventory[p.index])
   visit(false,true)
  }
 },stockActions[op]?stockActions[op]+' 처리가 완료되었습니다.':'저장했습니다.')
}
function quantityField(label,max,value,min=1){
 return '<label>'+label+'<input required type=number name=qty inputmode=numeric min="'+min+'" max="'+max+'" value="'+value+'"></label>'
}
function loanMemo(label,required=false){
 return '<label>'+label+'<textarea name=note maxlength=400 '+(required?'required':'')+'></textarea></label>'
}
let basket
function askLoan(){
 basket={qty:{},zone:stockPlace,search:'',due:'',note:''}
 showPicker()
}
function selectedGear(){
 return Object.entries(basket.qty).filter(([,qty])=>qty>0).map(([i,qty])=>({idx:+i,qty}))
}
function basketText(){
 const rows=selectedGear()
 return rows.length+'종 · 총 '+rows.reduce((s,t)=>s+t.qty,0)+'개'
}
function showPicker(){
 modal('대여 장비 선택','<div class="gearPicker"><input type=search aria-label="장비 검색" placeholder="장비명 또는 모델 검색" value="'+esc(basket.search)+'" oninput="basket.search=this.value;paintGear()"><div class="zoneTabs">'+placeOptions.map(([z,title],i)=>btn(title,'pickZone('+i+')',basket.zone===z?'on':'')).join('')+'</div><div id="gearChoices"></div><div class="basketFoot"><span id="basketSummary" aria-live="polite"></span><button type=button id="basketNext" class="blue" onclick="reviewBasket()">선택 확인</button></div></div>')
 paintGear()
}
function pickZone(i){
 basket.zone=placeOptions[i][0]
 pop.querySelectorAll?.('.zoneTabs button').forEach((el,j)=>el.classList.toggle('on',i===j))
 $('gearChoices').scrollTop=0
 paintGear()
}
function paintGear(){
 const query=basket.search.trim().toLowerCase()
 const list=activeStock().filter(x=>(!basket.zone||basket.zone===x.place)&&[x.item.name,x.item.spec,locationText(x.item)].join(' ').toLowerCase().includes(query))
 $('gearChoices').innerHTML=orderedPlaces.map(z=>{
  const group=sortedEquipment(list.filter(x=>x.place===z),stockSort)
  if(!group.length)return ''
  return '<h3>'+z+' <small>'+group.length+'종</small></h3>'+group.map(({item,i,free})=>{
   const title=esc(item.name),q=basket.qty[i]||0
   return '<div class="gearChoice'+(q?' chosen':'')+'" id="choice'+i+'"><div><b>'+title+'</b><small>'+esc([item.room<3?rooms[item.room]:'',item.spec].filter(Boolean).join(' · '))+'</small><span>'+(free?'대여 가능 '+free+'개':'대여 불가')+'</span></div>'+
    (free?'<div class="qtyStep"><button type=button aria-label="'+title+' 빼기" onclick="setUnits('+i+',-1)" '+(q?'':'disabled')+'>−</button><input type=number aria-label="'+title+' 수량" inputmode=numeric min=0 max="'+free+'" value="'+q+'" onfocus="this.select()" oninput="setUnits('+i+',0,this)" onblur="this.value=basket.qty['+i+']||0"><button type=button aria-label="'+title+' 추가" onclick="setUnits('+i+',1)" '+(q>=free?'disabled':'')+'>+</button></div>':pill('재고 없음','gray'))+'</div>'
  }).join('')
 }).join('')||'<p class=notice>조건에 맞는 장비가 없습니다.</p>'
 updateBasket()
}
function updateBasket(){
 $('basketSummary').textContent=basketText()
 $('basketNext').disabled=!selectedGear().length
}
function setUnits(i,delta,input){
 const free=stockInfo(i).free
 const q=Math.min(free,Math.max(0,Math.trunc(input?Number(input.value)||0:(basket.qty[i]||0)+delta)))
 basket.qty[i]=q
 const el=$('choice'+i)
 el.classList.toggle('chosen',q>0)
 if(!input||input.value!=='')el.querySelector('input').value=q
 const buttons=el.querySelectorAll('button')
 buttons[0].disabled=!q;buttons[1].disabled=q>=free
 updateBasket()
}
function reviewBasket(){
 const items=selectedGear()
 if(!items.length)return
 const fields='<div class="row"><b>'+basketText()+'</b>'+btn('선택 수정','editBasket(this.form)','link mini')+'</div><div class="basketList">'+items.map(({idx,qty})=>line(esc(user.inventory[idx].name),esc(locationText(user.inventory[idx])),pill(qty+'개'))).join('')+'</div>'+
 '<label>반납 예정일<input type=date required name=due value="'+esc(basket.due)+'" min="'+stockData.day+'"></label><label>사용 목적 및 사용 장소<textarea required name=note maxlength=400>'+esc(basket.note)+'</textarea></label><p class=notice>'+(user.manager?'관리자 직접 대여입니다. 등록 즉시 대여가 시작됩니다.':'선택한 모든 장비를 한 건으로 신청합니다. 승인 즉시 대여가 시작됩니다.')+'</p>'
 modal('대여 내역 확인',form(fields,'sendBasket(this)',user.manager?'즉시 대여 등록':'대여 신청'))
}
function editBasket(f){
 basket.due=f.elements.due.value
 basket.note=f.elements.note.value
 showPicker()
}
function sendBasket(f){
 const payload={items:selectedGear(),rev:stockData.rev,...Object.fromEntries(new FormData(f))}
 act(async()=>{await api('loan_request',payload);stockTab='loans';stockFilter='all';stockPlace='';visit(false,true)},user.manager?'대여를 등록했습니다.':'대여를 신청했습니다.')
}
function stockCheck(i){
 const {item,bad,out}=stockInfo(i)
 const past=stockData.checks.filter(c=>c.idx===i).map(c=>line(recordTime(c.checked)+' · '+esc(c.inspector),'고장 '+c.damaged+'개 · '+esc(c.memo||'메모 없음'))).join('')
 loanForm('장비 점검',line(esc(item.name),'보관 중 '+(item.qty-out)+'개 · 대여 중 '+out+'개')+quantityField('점검 후 전체 고장 수량',item.qty-out,bad,0)+loanMemo('점검 결과 및 조치 내용')+(past?'<details><summary>지난 점검 기록</summary>'+past+'</details>':''),'loan_check',{idx:i,rev:stockData.rev},'오늘 점검 저장')
}

async function boot(){
 app.innerHTML='<p role=status class=loading>연습실 일정을 불러오고 있습니다.</p>'
 try{await refresh()}catch(e){
 app.innerHTML=box('H.story','<p>일정을 불러올 수 없습니다. '+esc(e.message)+'</p>'+btn('다시 연결','boot()','soft'))
 }
}
if(typeof history!=='undefined'&&history.pushState)connectNavigation()
boot()
setInterval(()=>{if(!completed&&user.now&&!busy&&!pop.open&&[0,2,4,7].includes(page)&&!document.hidden)act(async()=>{})},60000)
