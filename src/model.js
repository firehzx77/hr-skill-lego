// All work quantities are FTE. The original q is conserved, independently of demand forecasts.
const stageNames=['AI 独立执行','AI 执行、人工抽检','AI 起草、人工审核','人工主导、AI 辅助','人工负责']
const paramDefs=[
 ['adopt','员工使用率 %',100,0,100],['success','自动化成功率 %',100,0,100],
 ['review','抽检比例 %',0,0,100],['cost','每次抽检耗时 / 原任务 %',20,0,100],
 ['co','协同节省比例 %',40,0,100],['tech','技术成熟度修正（分）',0,-20,20],
 ['risk','风险偏好门槛修正（分）',0,-10,20],['growth','业务量增幅 %',0,-100,500],
 ['hours','每人标准月工时',160,1,744]]
const paramDefaults=Object.fromEntries(paramDefs.map(([k,,d])=>[k,d]))
const params=()=>({...paramDefaults,...S.params}), monthHours=()=>params().hours, supervision=()=>S.loss?15:0
function line(p,a){return [Math.max(55,100-p/2),Math.max(35,75-p/2)].map(v=>Math.max(0,v+a.risk-a.tech))}
const fullLine=()=>line(S.p,params())[0],assistLine=()=>line(S.p,params())[1]
function model(s){
 const a={...paramDefaults,...s.params},[full,assist]=line(s.p,a)
 const rate=a.adopt*a.success/10000, watch=Math.min(1,(s.loss?.15:0)+a.review*a.cost/10000)
 let j=0
 const tasks=s.roles.flatMap((r,i)=>r.tasks.map(t=>{
  const q=r.h*t.w/100, locked=t.l&&s.lock, m=!s.p||t.o===1?2:t.o===2||!locked&&t.b>=full?0:t.b>=assist?1:2
  const st=m===2?4:m===0?(watch>0?1:0):locked||t.b<(full+assist)/2?3:2
  const x=Math.min(q,q*rate*[1-watch,a.co/100,0][m])
  return {...t,r,i,j:j++,q,m,st,x,y:q-x}
 }))
 const groups=Array.from(Map.groupBy(tasks,t=>t.c),([n,a])=>{
   let x=sum(a,'x'),h=uniq(a.map(t=>t.i)).length
   return {n,a,x,h,star:x>=1.5-1e-9||h>=2&&x>=.8-1e-9}
 }).sort((a,b)=>b.x-a.x)
 return {tasks,groups,total:sum(s.roles,'h'),released:sum(tasks,'x')}
}
function calculate(){({tasks:T,groups:G,total:H,released:R}=model(S))}
function valid(s,depth=0){
 try{
  if(!s||!baseValid(s)||!labValid(s)||!agentValid(s))return false
  const arr=(a,p)=>a===undefined||Array.isArray(a)&&a.every(p)
  const str=x=>typeof x==='string',num=x=>Number.isFinite(x)&&x>=0&&x<=1e12
  const opt=x=>x==null||str(x),dict=x=>x&&typeof x==='object'&&!Array.isArray(x)
  const unique=a=>new Set(a.map(t=>t.id)).size===a.length
  if(!unique(s.boards)||!unique(s.roles.flatMap(r=>r.tasks))||!opt(s.project)||s.roles.length>1000||!opt(s.material)||!s.roles.every(r=>opt(r.unit)&&opt(r.sop)&&(r.salary==null||num(r.salary))))return false
  if(s.params!==undefined&&(!dict(s.params)||Object.keys(s.params).some(k=>!Object.hasOwn(paramDefaults,k)||s.params[k]==null)||!paramDefs.every(([k,,,min,max])=>s.params[k]==null||Number.isFinite(s.params[k])&&s.params[k]>=min&&s.params[k]<=max&&Number.isInteger(s.params[k]))))return false
  if(s.finance!==undefined&&(!dict(s.finance)||!Object.values(s.finance).every(num)||!Object.keys(s.finance).every(k=>costFields.some(t=>t[0]===k))||s.finance.cash>100))return false
  if(!arr(s.people,p=>str(p.n)&&str(p.role)&&dict(p.levels)&&Object.values(p.levels).every(v=>Number.isInteger(v)&&v>=0&&v<=5)&&opt(p.evidence)&&opt(p.target)))return false
  if(!arr(s.lex,p=>str(p.n)&&str(p.desc)&&Number.isInteger(p.level)&&p.level>=1&&p.level<=5&&num(p.need)))return false
  if(!arr(s.plans,p=>str(p.n)&&num(p.v)&&opt(p.owner)))return false
  if(!arr(s.agentPlans,p=>str(p.n)&&str(p.owner)&&str(p.tools)&&num(p.fit)&&p.fit<=100&&str(p.input)&&str(p.output)&&str(p.test)))return false
  if(!arr(s.pilots,p=>['n','owner','date','state','note','id'].every(k=>str(p[k]))&&['base','goal','quality'].every(k=>num(p[k]))&&Array.isArray(p.logs)&&p.logs.every(l=>str(l.date)&&str(l.note)&&num(l.hours)&&num(l.quality)&&num(l.cash))))return false
  if(s.cases!==undefined&&(depth||!arr(s.cases,c=>str(c.n)&&str(c.date)&&valid(c.data,1))))return false
  return true
 }catch{return false}
}
function loadV2(obj){
 if(!valid(obj))throw Error('快照字段不完整或参数越界')
 historyStack.length=0
 S=structuredClone(obj);clean();$('dialog').close();render()
}
function editParams(){
 const a=params()
 vForm('情景参数',`<div class=vFields>${paramDefs.map(([k,n,d,min,max])=>numIn(n,k,a[k],min,max,1)).join('')}</div>
 <p class=vNote>技术修正降低分档线，风险修正提高分档线。风险锁始终优先，只有人工强推可覆盖。协同档按协同比例节省，接管档扣除抽检与监督；两者都乘使用率和成功率。业务增幅只影响未来需求。</p>
 ${btn('填入基准值','resetParams()')}`,()=>{
 let data=Object.fromEntries(paramDefs.map(([k])=>[k,+val(k)]))
 change('更新推演参数',()=>S.params=data)
 })
}
function resetParams(){paramDefs.forEach(([k,,d])=>$('#'+k).value=d)}
function freezeCase(){
 vForm('保存当前情景',field('情景名称','caseName','方案 '+((S.cases?.length||0)+1))+'<p>保存当前岗位、参数和分配。恢复时替换工作区，已存情景保留。</p>',()=>{
 if(!val('caseName'))return toast('请填写名称')
 const {cases,...data}=S
 change('保存情景 '+val('caseName'),()=>{(S.cases??=[]).push({n:val('caseName'),date:new Date().toLocaleString(),data:structuredClone(data)})})
 toast('已保存，在「情景对比」中查看')
 })
}
function useCase(i){
 const c=S.cases[i]
 change('恢复 '+c.n,()=>{S={...structuredClone(c.data),cases:S.cases};F=D='';only=false})
}
function caseRows(){
 return [{n:'当前工作区',data:S},...(S.cases||[])].map(({n,data:s,date},i)=>{
  let {total:h,released:r,tasks:t,groups:g}=model(s),a={...paramDefaults,...s.params}
  return [n,s.p+'%',h,fmt(r),fmt(h-r),fmt((h-r)*(1+a.growth/100)),g.filter(x=>x.star).length,fmt(sum(t.filter(t=>!t.a),'y')),fmt(100*r/h)+'%',date||'实时']
 })
}
function scenarios(){
 const rows=caseRows()
 return `<section>${bar('情景对比',btn('调节模型','editParams()')+btn('保存当前情景','freezeCase()','primary'))}
 <p class=vNote>现在的分配会一起保存。调整使用率、抽检和风险偏好，比较同一批岗位在不同业务量下的需求。</p>
 ${tableV(['情景','推进','人数','释放 FTE','保留 FTE','增长后需求','共建','待分配','释放率','版本','操作'],rows.map((row,i)=>[...row.map(E),i?btn('恢复','useCase('+(i-1)+')')+btn('移除',"removeRow('cases',"+(i-1)+")"):'—']))}</section>
 <div class=vSplit><section><h3>五类执行方式</h3>${stageNames.map((n,i)=>{let z=T.filter(t=>t.st==i);return progressV(n,sum(z,'q')/H,fmt(sum(z,'q'))+' FTE')}).join('')}<small>按原任务工作量分档，实际释放量还取决于使用率与复核投入。</small></section>
 <section><h3>采用率敏感性</h3>${[25,50,75,100].map(adopt=>{let x=model({...S,params:{...params(),adopt}}).released;return progressV(adopt+'% 使用率',x/H,fmt(x)+' FTE')}).join('')}<small>其余假设保持不变，展示可释放工时。</small></section></div>
 ${reinvestment()}`
}
