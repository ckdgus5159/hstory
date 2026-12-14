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
for(let i=0;i<8;i++){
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
 validate(h)
 assert.match(h,/체크리스트/)
 const sheet=guest('check(0);pop.innerHTML')
 validate(sheet)
 assert.match(sheet,/메인홀/)
 assert.equal(sheet.includes('정리 사진'),dir==='exit')
}
const index=fs.readFileSync('dist/index.html','utf8')
for(const [,asset] of index.matchAll(/(?:src|href)="([^"?]+)/g))assert(fs.existsSync('dist/'+asset),asset)
console.log('PASS seven pages, eight manager views, modal switching, both QR checklists and asset links')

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
