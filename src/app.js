const $=s=>document.querySelector(s),E=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'),fmt=x=>x.toFixed(2),sum=(a,k)=>a.reduce((v,t)=>v+t[k],0),uniq=a=>[...new Set(a)],uid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''),btn=(n,a,c='')=>'<button class="'+c+'" onclick="'+a+'">'+E(n)+'</button>',options=(a,v)=>a.map(([x,n])=>'<option value="'+E(x)+'" '+(v==x?'selected':'')+'>'+E(n)+'</option>').join(''),colors=['#b7f279','#64dfbe','#f4b994'],modes=['智能体接管','人机协同','人工保留'],names=['其他','组织规划','招聘','入职','培训','人才发展','绩效','薪酬福利','共享服务','员工关系','人力分析']
let S=structuredClone(demo),historyStack=[],tab=4,T,G,H,R,F='',D='',only=false,timer
function toast(n){let a=$('aside');($('dialog').open?$('dialog'):document.body).append(a);a.hidden=false;a.textContent=n;clearTimeout(timer);timer=setTimeout(()=>a.hidden=true,3600)}
function modal(title,s){$('#box').innerHTML='<div class=row><h2>'+E(title)+'</h2><span></span>'+btn('×',"$('dialog').close()")+'</div>'+s;$('dialog').showModal()}
function record(){
 const entry=JSON.stringify(S)
 historyStack.push(entry)
 while(historyStack.length>1&&(historyStack.length>40||historyStack.reduce((x,y)=>x+y.length,0)>32000000))historyStack.shift()
}
function change(n,f){record();f();S.log.push(new Date().toLocaleString()+' '+n);$('dialog').close();render()}
function clean(){F=D=skillFilter=selectedSkill='';roleOffset=skillOffset=personIndex=0;only=false;tab=4}
function undo(){if(!historyStack.length)return toast('暂无可撤销操作');S=JSON.parse(historyStack.pop());F=D='';only=false;render();toast('已撤销上一步')}
function resetDemo(){change('载入示范包',()=>{S=structuredClone(demo);clean()})}
document.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()=='z'&&!$('dialog').open&&!e.target.closest('input,textarea,select,[contenteditable]')){e.preventDefault();undo()}}
function go(i){
  if($('dialog').open)$('dialog').close()
  tab=i;render();window.scrollTo(0,0)
}
function metricHelp(n,i){
 const tips=[
 'HC 统计各岗位的编制人数。沙盘假设每人全职工作，因此 '+Math.round(H)+' 人对应 '+fmt(H)+' FTE 的初始工作量。',
 '1 FTE 相当于 1 名全职员工的标准工作量。预计可节省 '+fmt(R)+' FTE，已扣除监督工时。释放的时间可用于其他任务，不代表裁员人数。',
 '仍需人工完成的工作量，包括人工任务、协同把关和监督。按每天 8 小时举例，0.5 FTE 相当于每天 4 小时。',
 '可释放工作量 ÷ 初始总工作量。当前约为 '+fmt(R)+' ÷ '+fmt(H)+' ≈ '+(100*R/H).toFixed(1)+'%。推进强度是推演参数，人力释放率是计算结果。'
 ]
 return '<div class="metricHelp"><button aria-label="查看'+n+'说明" aria-describedby="tip'+i+'" onclick="metricDialog(this)">'+n+' <b aria-hidden="true">?</b></button><div role="tooltip" id="tip'+i+'">'+tips[i]+'</div></div>'
}
function metricDialog(el){modal(el.firstChild.textContent,E(el.nextElementSibling.textContent))}
function render(){
const old=new Map()
if(T?.length<=500&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 for(const el of document.querySelectorAll('.lanes .brick,.grid .brick')){
 const rect=el.getBoundingClientRect()
 if(rect.right>0&&rect.left<innerWidth&&rect.top<innerHeight&&rect.bottom>0)old.set(el.dataset.j,{rect,el})
 }
}
let pos=$('.lanes')?.scrollLeft||0
calculate()
renderHeader()
$('#slider').value=S.p;$('#pct').textContent=S.p+'%';$('#lines').textContent=S.p?'接管 ≥ '+(fullLine())+'　协同 ≥ '+assistLine():'基线 · 全部人工'
$('#loss').checked=S.loss;$('#lock').checked=S.lock
$('#presets').innerHTML=['现状基线','保守试点','稳健推行','进阶重构'].map((n,i)=>btn(n+' '+i*20+'%','setP('+i*20+')',S.p==i*20?'on':'')).join('')+btn('调节模型','editParams()')+btn('保存情景','freezeCase()')+'<span></span>'+modes.map((n,i)=>'<small style="color:'+colors[i]+'">● '+n+' '+T.filter(t=>t.m==i).length+'</small>').join('')
$('#view').innerHTML=pageList()[tab]()
if($('.lanes'))$('.lanes').scrollLeft=pos
if(T.length<=500&&old.size){
 for(const el of document.querySelectorAll('.lanes .brick,.grid .brick')){
 const prev=old.get(el.dataset.j)
 if(!prev)continue
 old.delete(el.dataset.j)
 const rect=el.getBoundingClientRect(),x=prev.rect.left-rect.left,y=prev.rect.top-rect.top
 if(x||y)el.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'none'}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'})
 }
 if(!tab)for(const [j,{rect,el}] of old){
 if(T[j]?.m!==0)continue
 Object.assign(el.style,{position:'fixed',top:rect.top+'px',left:rect.left+'px',width:rect.width+'px',margin:0,pointerEvents:'none'})
 document.body.append(el)
 el.animate([{opacity:1},{opacity:0,transform:'translateX(40px) scale(.85)'}],280).onfinish=()=>el.remove()
 }
}
}
function setP(v){change('推进强度 '+v,()=>S.p=v)}
let frame,dragging=false
$('#slider').oninput=e=>{if(!dragging)record();dragging=true;S.p=+e.target.value;cancelAnimationFrame(frame);frame=requestAnimationFrame(render)}
$('#slider').onchange=()=>{dragging=false;S.log.push('推进强度 '+S.p);render()}
for(let k of ['loss','lock'])$('#'+k).onchange=e=>change(k+' '+e.target.checked,()=>S[k]=e.target.checked)
function brick(t,move=false){
let j=t.j
return '<div class=brick data-j="'+j+'" style="--c:'+colors[t.m]+'" '+(move?'draggable=true ondragstart="event.dataTransfer.setData(\'text/plain\','+j+')"':'')+'><button onclick="edit('+j+')"><small>'+E(tab?t.r.n:'AI '+t.b)+'　'+(t.l?'🔒':'')+(t.o==1?'强锁':t.o==2?'强推':'')+'</small>'+E(t.n)+'<small>'+ (move?E(t.k.join(' · '))+'　':'')+fmt(move?t.y:t.q)+' FTE '+(move?'': ' · '+t.w+'%')+'</small></button>'+(move?'<select aria-label="移入底板" onchange="assign('+j+',this.value)">'+options([['','待分配'],...S.boards.map(b=>[b.id,b.n])],t.a||'')+'</select>':'')+'</div>'
}
function wall(){
let a=T.filter(t=>(!F||F==t.r.f)&&(!D||D==t.r.d)&&(!only||t.l))
return '<div class=row><select onchange="F=this.value;render()">'+options([['','全部职能'],...uniq(T.map(t=>t.r.f)).map(f=>[f,names[f]])],F)+'</select><select onchange="D=this.value;render()">'+options([['','全部部门'],...uniq(T.map(t=>t.r.d)).map(d=>[d,d])],D)+'</select><label><input type=checkbox '+(only?'checked':'')+' onchange="only=this.checked;render()">仅风险锁</label><small>筛选仅影响积木墙</small><span></span>'+btn('磁吸聚类 →','go(1)','primary')+'</div><div class=wall><div class=lanes>'+ (Array.from(Map.groupBy(a,t=>t.i)).sort((x,y)=>x[1][0].r.f-y[1][0].r.f).map(([i,z])=>'<section class=lane>'+btn(z[0].r.n,'role('+i+')','title')+'<small>'+z[0].r.h+' HC · 释放 '+Math.round(sum(z,'x')/sum(z,'q')*100)+'%</small><div class=space>↑ '+fmt(sum(z,'x'))+' FTE</div>'+z.filter(t=>t.m).map(t=>brick(t)).join('')+'</section>').join('')||'无匹配任务')+'</div><section class=dock><h3>智能体接收舱 · '+T.filter(t=>!t.m).length+'</h3>'+G.filter(g=>g.a.some(t=>!t.m)).sort((a,b)=>sum(b.a.filter(t=>!t.m),'x')-sum(a.a.filter(t=>!t.m),'x')).map(g=>'<details><summary>'+E(g.n)+'　<em>'+fmt(sum(g.a.filter(t=>!t.m),'x'))+'</em></summary>'+g.a.filter(t=>!t.m).map(t=>brick(t)).join('')+'</details>').join('')+btn('导出工作台蓝图','blueprint()')+'</section></div>'
}
const agents={'档案台账与流程预检':'入转调离与风控自动预检','数据报表与台账清洗':'HR 多源数据清洗与经营看板','政策解答与核算':'AskHR 制度办结与预核算','简历筛选与面试初排':'简历初筛与约面协调','会议纪要与信息萃取':'访谈纪要与事例萃取'}
const agent=g=>(Object.hasOwn(agents,g.n)?agents[g.n]:g.n)+' Agent'
function clusters(){return (window.Duties?Duties.board():'')+agentBoard()+'<div class=grid>'+G.map((g,i)=>'<section><small>'+g.h+' 岗 · '+g.a.length+' 项</small><h3>'+E(g.n)+'</h3>总量 '+fmt(sum(g.a,'q'))+'　<em>释放 '+fmt(g.x)+' FTE</em><p>'+E((g.star?'★ 推荐共建 · ':'')+agent(g))+'</p>'+btn('生成 Agent 规格书','spec('+i+')')+g.a.map(t=>brick(t)).join('')+'</section>').join('')+'</div>'}
const assigned=b=>T.filter(t=>t.a===b.id&&t.y>0),skills=a=>uniq(a.flatMap(t=>t.k)),gap=b=>b.k.filter(k=>!skills(assigned(b)).includes(k))
function assign(j,id){if(T[j]&&(!id||S.boards.some(b=>b.id==id)))change('分配 '+T[j].n+' '+id,()=>S.roles[T[j].i].tasks.find(t=>t.id==T[j].id).a=id)}
function autoFit(clear){change(clear?'清空底板':'预拼装',()=>{for(let t of T){let u=t.r.tasks.find(x=>x.id==t.id);if(clear)u.a='';else if(!t.a&&t.y){let score=b=>b.k.filter(k=>t.k.includes(k)).length,b=S.boards.slice().sort((a,b)=>score(b)-score(a))[0];if(score(b))u.a=b.id}}})}
function benchBase(){
let a=T.filter(t=>!t.a&&t.y)
return '<div class=row><b>待重组 · '+fmt(sum(a,'y'))+' FTE</b><span></span>'+btn('智能预拼装','autoFit(false)','primary')+btn('全部回托盘','autoFit(true)')+btn('＋ 新角色','board(-1)')+'</div><div class=tray>'+[1,2,0].map(m=>a.filter(t=>t.m==m).map(t=>brick(t,true)).join('')).join('')+'</div><div class=grid>'+S.boards.map((b,i)=>{
let z=assigned(b),v=sum(z,'y')/b.h
return '<section ondragover="event.preventDefault()" ondrop="event.preventDefault();assign(parseInt(event.dataTransfer.getData(\'text/plain\')),S.boards['+i+'].id)">'+btn(b.n+' ✎','board('+i+')','title')+'<p>'+fmt(v*b.h)+' / '+b.h+' FTE　'+Math.round(100*v)+'%</p><meter min=0 max=1.2 low=0.8 high=1.05 optimum=1 value="'+v+'"></meter><p>具备 · '+E(skills(z).join('、')||'暂无')+'</p><small>待补 · '+E(gap(b).join('、')||'无')+'</small><p>'+btn('生成新版 JD','jd('+i+')')+'</p>'+z.map(t=>brick(t,true)).join('')+'<small>拖至此处 · 暂无工时的分配将保留 '+T.filter(t=>t.a==b.id&&!t.y).length+' 项</small></section>'}).join('')+'</div>'
}

function field(n,id,v,type='text'){return '<label>'+n+'<input id="'+id+'" type="'+type+'" value="'+E(v)+'" required></label>'}
const val=id=>$('#'+id).value.trim(),tags=id=>uniq(val(id).split(/[,，、]+/).map(s=>s.trim()).filter(Boolean))
function form(n,s,f){modal(n,'<form>'+s+'<p><button class=primary>保存</button></p></form>');$('form').onsubmit=e=>{e.preventDefault();f()}}
function role(i){editRoleV(i)}
function board(i){let b=S.boards[i]||{n:'',h:1,k:[],id:uid()};form('新角色底板',field('角色','bn',b.n)+field('目标编制','bh',b.h,'number')+field('目标技能（逗号分隔）','bk',b.k.join(',')).replace('required',''),()=>{if(!val('bn')||+val('bh')<1||+val('bh')>999999)return toast('检查角色和人数');change('底板 '+val('bn'),()=>{Object.assign(b,{n:val('bn'),h:+val('bh'),k:tags('bk')});if(i<0)S.boards.push(b)})})}
function edit(j){labEdit(j)}
function svg(){
let paths=[],nodes=[],scale=420/H,groups=[new Map(),new Map(),new Map()],edges=[new Map(),new Map()]
for(let t of T)for(let [m,v] of [[t.m,t.x],[2,t.y]])if(v){
let g=G.find(g=>g.n===t.c),b=S.boards.find(b=>b.id===t.a)
let route=[names[t.r.f],['智能体接管','协同提效','人工保留与监督'][m],m==2?(b?'新岗位 · '+b.n:'待重组'):'数字员工池 · '+(g.star?agent(g):'其他')]
route.forEach((n,i)=>{let key=i===2&&b&&m===2?b.id:n,z=groups[i].get(key)||{n,v:0,c:i?colors[m]:'#91b3ca',x:[14,520,1030][i],out:0,in:0};z.v+=v;groups[i].set(key,z);route[i]=z})
edges.forEach((a,i)=>{let key=JSON.stringify([route[i].n,route[i+1].n,m,i&&m==2?t.a:'']),e=a.get(key)||{l:route[i],r:route[i+1],m,v:0};e.v+=v;a.set(key,e)})
}
let height=510+Math.max(...groups.map(g=>g.size))*32
groups.forEach((g,i)=>{let y=60;for(let z of g.values()){z.y=y;let h=z.v*scale
nodes.push('<rect x="'+z.x+'" y="'+y+'" width="10" height="'+h+'" fill="'+z.c+'"/><text x="'+(z.x+17)+'" y="'+(y+Math.max(13,h/2))+'"><title>'+E(z.n)+'</title>'+E(z.n.length>21?z.n.slice(0,20)+'…':z.n)+'　'+fmt(z.v)+'</text>');y+=h+32}})
for(let a of edges)for(let {l,r,m,v} of a.values()){
let x=l.x+10,y=l.y+l.out+scale*v/2,w=r.x,d=r.y+r.in+scale*v/2,h=(x+w)/2
paths.push('<path d="M'+x+' '+y+' C'+h+' '+y+' '+h+' '+d+' '+w+' '+d+'" stroke="'+colors[m]+'" stroke-width="'+scale*v+'"><title>'+E(l.n+' → '+r.n)+' '+fmt(v)+' FTE · '+fmt(v/H*100)+'%</title></path>');l.out+=scale*v;r.in+=scale*v}
return '<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="'+height+'" font-size="16" font-family="Microsoft YaHei,sans-serif" fill="#eef6f4"><rect width="100%" height="100%" fill="#111a1e"/><text x="14" y="30">当前职能 / '+fmt(H)+' FTE</text><text x="520" y="30">人机分工 / '+S.p+'%</text><text x="1030" y="30">目标组织 / '+fmt(H)+' FTE</text><g fill="none" opacity=".62">'+paths.join('')+'</g>'+nodes.join('')+'</svg>'}
function flow(){return futureChart()+'<div class=row>单位 FTE · 悬停查看流量<span></span>'+btn('导出汇报图','exportsBox()')+'</div><div class=chart>'+svg()+'</div>'}
function download(n,data){let a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
function save(){
 if(!valid(S))return toast('快照校验失败，请检查最近一次编辑')
 const blob=new Blob([JSON.stringify(S)],{type:'application/json'})
 if(blob.size>33554432)toast('快照大于 32 MB，请另存后精简情景才能重新导入')
 download('技能乐高.lego.json',blob)
}
function png(){let img=new Image();img.onload=()=>{let c=document.createElement('canvas');c.width=img.width*2;c.height=img.height*2;c.getContext('2d').drawImage(img,0,0,c.width,c.height);c.toBlob(b=>b?download('组织流向.png',b):toast('请使用 SVG'));URL.revokeObjectURL(img.src)};img.src=URL.createObjectURL(new Blob([svg()],{type:'image/svg+xml'}))}
function exportsBox(){modal('导出工作台',btn('重组蓝图 MD','blueprint()')+btn('任务明细 CSV','csvOut()')+btn('流向 SVG',"download('组织流向.svg',svg())")+btn('高清 PNG','png()')+btn('保存快照','save()')+btn('操作日志',"preview('操作日志',S.log.join('\\n'))"))}
function csvOut(){download('任务明细.csv','\ufeff'+[['部门','岗位','编制','任务','占比%','评分','风险锁','技能','聚类','分工','释放','保留','新岗位'],...T.map(t=>[t.r.d,t.r.n,t.r.h,t.n,t.w,t.b,t.l,t.k.join('、'),t.c,stageNames[t.st],fmt(t.x),fmt(t.y),S.boards.find(b=>b.id==t.a)?.n||''])].map(row=>row.map(v=>'"'+String(v).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'))}
function preview(n,s){modal(n,'<textarea id=out readonly>'+E(s)+'</textarea>'+btn('复制',"$('#out').select();document.execCommand('copy')")+btn('下载 MD',"download('草案.md',$('#out').value)"))}
function spec(i){preview(agent(G[i]),agentText(G[i]))}
function draft(b){return draftV(b)}
function jd(i){preview('岗位说明书与学习路径',draft(S.boards[i]))}
function blueprint(){download('重组蓝图.md','# 组织重组蓝图\n\n推进 '+S.p+'% · 监督 '+(supervision())+'% · 合规锁 '+(S.lock?'开':'关')+' · 释放 '+fmt(R)+' FTE · 保留 '+fmt(H-R)+' FTE · 待分配 '+fmt(sum(T.filter(t=>!t.a),'y'))+' FTE\n\n|职能|原始|保留|\n|---|---:|---:|\n'+uniq(T.map(t=>t.r.f)).map(f=>{let a=T.filter(t=>t.r.f===f);return '|'+names[f]+'|'+fmt(sum(a,'q'))+'|'+fmt(sum(a,'y'))+'|'}).join('\n')+'\n\n## 推荐共建\n'+G.filter(g=>g.star).map(g=>'- '+agent(g)+' · '+fmt(g.x)).join('\n')+'\n\n'+S.boards.map(draft).join('\n')+'\n## 风险锁\n'+T.filter(t=>t.l).map(t=>'- '+t.n+' · '+modes[t.m]).join('\n'))}
