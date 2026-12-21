const costFields=[
 ['salary','未填岗位的人均月成本',18000],['cash','释放价值可兑现比例 %',0],
 ['model','每月模型费用',1500],['license','每月软件订阅',1000],['maint','每月维护及额外运营',2000],
 ['dev','一次性开发',60000],['integration','一次性集成',20000],['training','一次性培训',10000],
 ['saving','年度其他现金节省',0],['extra','年度新增业务毛利',0]
]
const cny=v=>'¥ '+Math.round(v).toLocaleString('zh-CN')
function business(factor=1){
 let f={...Object.fromEntries(costFields.map(([k,,d])=>[k,d])),...S.finance}
 const once=f.dev+f.integration+f.training,run=(f.model+f.license+f.maint)*12,annual=once+run
 const capacity=T.reduce((v,t)=>v+t.x*(t.r.salary||f.salary)*12,0)*factor
 const cash=capacity*f.cash/100+f.saving,benefit=cash+f.extra,net=benefit-annual
 const roi=annual?fmt(net/annual*100)+'%':'无投入',months=benefit>run?(once?fmt(12*once/(benefit-run))+' 个月':'即时'):'无法回收'
 const threshold=capacity?Math.max(0,(annual-f.saving-f.extra)/capacity*100):annual>f.saving+f.extra?Infinity:0
 return {f,once,run,annual,capacity,cash,benefit,net,roi,months,threshold}
}
function financeRows(){
 let m=business()
 return [
 ['潜在工时价值',cny(m.capacity),'岗位月成本 × 可释放 FTE × 12，不直接计收入'],
 ['现金节省预测',cny(m.cash),'兑现率 '+m.f.cash+'% 加其他现金节省'],
 ['业务增量毛利',cny(m.f.extra),'独立录入，避免与现金节省重复'],
 ['首年总投入',cny(m.annual),'一次性 '+cny(m.once)+' + 年运营 '+cny(m.run)],
 ['首年预计净收益',cny(m.net),'现金节省 + 新增毛利 − 首年总投入'],
 ['预计 ROI',m.roi,'首年净收益 ÷ 首年总投入'],
 ['静态回收期',m.months,'假设月收益与运营费用稳定'],
 ['首年保本兑现率',m.threshold>100?'超过 100%':fmt(m.threshold)+'%','其他现金收益及成本不变时所需比例']
 ]
}
function roiPage(){
 let m=business()
 return `<div class="vSplit vMain"><section>${bar('首年预算测算',btn('调整成本和收益','financeForm()','primary'))}
 <p class=vNote>${S.finance?'根据已保存的预算假设测算。':'当前为示例预算，默认兑现率为 0%。请按实际合同和预算调整。'}已有 ${S.roles.filter(r=>r.salary).length} 个岗位填写成本。未填写的岗位采用 ${cny(m.f.salary)} / 人月。</p>
 ${tableV(['项目','预测','计算依据'],financeRows().map(r=>r.map(E)))}</section>
 <section><h3>收益敏感性</h3><p class=vNote>业务增量及其他节省保持不变，改变释放工时的实现比例。</p>
 ${tableV(['实现比例','净收益','ROI'],[0,50,75,100].map(p=>{let m=business(p/100);return [p+'%',cny(m.net),m.roi]}))}
 <p class=vNote>监督工时已在释放量中扣除，运营费只计额外支出。转做新业务的时间不应再次计入现金节省。</p>
 ${btn('查看实测记录 →','go(10)')}</section></div>
 <section>${bar('岗位成本与释放量',btn('维护岗位成本','go(14)'))}
 ${tableV(['岗位','月成本 / 人','释放 FTE','每月释放小时','年度工时价值'],S.roles.map((r,i)=>{let v=sum(T.filter(t=>t.i===i),'x'),cost=r.salary||m.f.salary;return [E(r.n),cny(cost)+(r.salary?'':' *'),fmt(v),fmt(v*monthHours()),cny(v*cost*12)]}))}<small>* 使用全局成本假设</small></section>`
}
function financeForm(){
 let m=business()
 vForm('预算假设 · 金额单位为元',`<div class=vFields>${costFields.map(([k,n])=>numIn(n,k,m.f[k],0,k==='cash'?100:1e10)).join('')}</div>
 <small>兑现率指节省工时中，可通过减少外包、加班或确有依据的其他方式转化为现金节省的比例。</small>`,()=>{
 let f=Object.fromEntries(costFields.map(([k])=>[k,+val(k)]))
 change('更新预算',()=>S.finance=f)
 })
}
const statesV=['待立项','试点中','待复核','已验收','暂停']
function newPilot(groupIndex=-1,idx=-1,seed=null){
 let g=G[groupIndex], p=S.pilots?.[idx]||seed||{id:uid(),n:g?agent(g):'',state:statesV[0],owner:S.agentPlans?.find(p=>p.n===g?.n)?.owner||'',date:new Date(Date.now()+90*86400000).toISOString().slice(0,10),base:fmt((g?sum(g.a,'q'):H)*monthHours()),goal:fmt((g?sum(g.a,'y'):H-R)*monthHours()),quality:95,note:g?'跟踪 '+g.n+'，对照与基线等量的任务。':'',logs:[]}
 vForm(idx<0?'新建试点':'管理试点',field('项目','pilotName',p.n)+`<div class=vFields>${field('负责人','pilotOwner',p.owner)}${field('复盘日期','pilotDate',p.date,'date')}
 ${numIn('基线月工时','pilotBase',p.base,.01)}${numIn('目标月工时（含复核）','pilotGoal',p.goal)}
 ${numIn('目标合格率 %','pilotQuality',p.quality,0,100)}
 <label>当前进度<select id=pilotState>${options(statesV.map(s=>[s,s]),p.state)}</select></label></div>${txtIn('试点范围、指标与验收方法','pilotNote',p.note)}`,()=>{
 let data={...p,n:val('pilotName'),owner:val('pilotOwner'),date:val('pilotDate'),state:val('pilotState'),base:+val('pilotBase'),goal:+val('pilotGoal'),quality:+val('pilotQuality'),note:val('pilotNote')}
 if(!data.n||!data.owner)return toast('请填写项目和负责人')
 if(!p.logs.length&&data.state==='已验收')return toast('请先记录实测结果')
 change('维护试点 '+data.n,()=>{S.pilots??=[];S.pilots[idx<0?S.pilots.length:idx]=data;tab=10})
 })
}
function pilotLog(i){
 let p=S.pilots[i]
 vForm('记录实测 · '+p.n,`<div class=vFields>${field('统计月份','observed',new Date().toISOString().slice(0,7),'month')}
 ${numIn('等量工作实际总小时','spent',p.goal)}${numIn('实际合格率 %','qa',p.quality,0,100)}${numIn('本月已核实现金节省（元）','actualCash',0)}</div>${txtIn('记录依据、偏差原因、改进动作','notes')}<small>同月重录会更新该月数据。请包括复核、返工与监督时间。</small>`,()=>{
 let l={date:val('observed'),hours:+val('spent'),quality:+val('qa'),cash:+val('actualCash'),note:val('notes')}
 if(!l.note)return toast('请填写记录依据')
 change('录入试点实测 '+p.n+' '+l.date,()=>{p.logs=[...p.logs.filter(x=>x.date!==l.date),l].sort((a,b)=>a.date.localeCompare(b.date));p.state='待复核'})
 })
}
function trackingPage(){
 let pilots=S.pilots||[]
 return `<section>${bar('试点与验收 · '+pilots.length,btn('从智能体规划选取','go(1)')+btn('＋ 新建试点','newPilot()','primary'))}
 <small>按月记录等量工作的工时和质量。新建试点固定当下基线，后续滑块变化不会改写历史。</small>
 ${!pilots.length?'<p>尚无试点。选择一个智能体作为试点，或手动填写工作范围、责任人和目标。</p>':''}
 </section>${pilots.map((p,i)=>{
 let x=p.logs.at(-1),plan=p.base-p.goal
 return `<section>${bar(p.n,btn('编辑','newPilot(-1,'+i+')')+btn('记录实测','pilotLog('+i+')','primary')+btn('移除',"removeRow('pilots',"+i+")"))}
 <small>${E(p.owner)} · ${E(p.state)} · ${E(p.date)} 复盘 · 基线 ${p.base} 小时 · 目标 ${p.goal} 小时 · 合格率 ≥ ${p.quality}%</small>
 <p>${E(p.note)}</p>
 ${x?progressV('最新月节省 '+fmt(p.base-x.hours)+' 小时 · '+(x.quality>=p.quality?'质量达标':'质量待改善'),plan>0?(p.base-x.hours)/plan:0,plan>0?'工时达成率 '+fmt((p.base-x.hours)/plan*100)+'%':'未设节时目标')+
 tableV(['周期','实耗 h','节省 h','合格率','节省现金','偏差与依据'],p.logs.map(l=>[E(l.date),l.hours,fmt(p.base-l.hours),l.quality+'%',cny(l.cash),E(l.note)]))+
 '<p class=vNote>'+E(x.hours>p.goal?'比目标多耗 '+fmt(x.hours-p.goal)+' 小时，建议复核采用率及返工记录。':'达到工时目标。')+' '+E(x.quality<p.quality?'请优先排查质量偏差。':'请业务负责人复核后验收。')+'</p>'+btn('对照实测调节模型','editParams()'):'<small>暂无实测记录</small>'}</section>`
 }).join('')}`
}
