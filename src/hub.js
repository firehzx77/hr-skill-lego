const menuV=[
 ['诊断',[4,5,7,6]],['推演',[0,13,1,2,3]],['实施',[8,9,10]],['工作区',[12,14,11]]]
const pageNames=['岗位积木墙','智能体规划','新岗位重组','组织流向图','组织地图','岗位解构','人机适配','技能资产','人才发展','投入与回报','试点追踪','项目与课堂','报告中心','情景对比','数据与案例']
function pageList(){return [wall,clusters,bench,flow,overview,labPage,assessmentPage,skillPage,peoplePage,roiPage,trackingPage,teamPage,reportsPage,scenarios,dataPage]}
function boot(){
 if(location.hash.startsWith('#join='))tab=11
 if(window.DeepSeek)DeepSeek.init()
 else $('#env').textContent=location.protocol.startsWith('http')?'协作服务':window.AI_ENABLED?'AI 增强版':'离线工作区'
 $('dialog').addEventListener('close',()=>document.body.append($('aside')))
 render()
}
function renderHeader(){
 const numbers=[Math.round(H),fmt(R),fmt(H-R),G.filter(g=>g.star).length]
 const show=[0,1,2,3,4,6,9,13].includes(tab)
 $('nav').innerHTML=menuV.map(([n,ids])=>'<small>'+n+'</small>'+ids.map(i=>btn(pageNames[i],'go('+i+')',tab===i?'active':'')).join('')).join('')+'<select aria-label="切换功能" onchange="go(+this.value)">'+options(menuV.flatMap(([,ids])=>ids.map(i=>[i,pageNames[i]])),tab)+'</select>'
 $('#controls').hidden=![0,1,2,3,6,9,13].includes(tab)
 $('#top').innerHTML=`<div class="row vHeading"><h2>${pageNames[tab]}</h2>${btn((S.project||S.roles[0].d||'工作区')+' ✎','projectName()','ghost')}<small>${S.roles.length} 岗 · ${T.length} 项任务</small><span></span>${show?metricHelp('人力释放率',3)+'<em>'+ (100*R/H).toFixed(1)+'%</em>':''}</div>`+(show?'<div class=metrics>'+['总编制（HC）','可释放人力（FTE）','需保留人力（FTE）','推荐共建 · Agent'].map((n,i)=>'<section>'+(i<3?metricHelp(n,i):btn(n,'go(1)','ghost'))+'<strong>'+numbers[i]+'</strong></section>').join('')+'</div>':'')
}
const bar=(title,buttons='')=>'<div class=row><h3>'+E(title)+'</h3><span></span>'+buttons+'</div>'
const tableV=(heads,rows)=>'<div class=vTable><table><thead><tr>'+heads.map(n=>'<th>'+E(n)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(a=>'<tr>'+a.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const progressV=(label,ratio,text,color='var(--green)')=>`<div class=vProgress><div>${E(label)}<b>${E(text)}</b></div><div><div style="width:${Math.min(100,Math.max(0,ratio*100))}%;background:${color}"></div></div></div>`
function numIn(n,k,v,min=0,max=1e10,step='any'){return `<label>${E(n)}<input required type="number" min="${min}" max="${max}" step="${step}" id="${E(k)}" value="${E(v)}"></label>`}
function txtIn(n,id,v=''){return `<label>${E(n)}<textarea class=vShort id="${E(id)}">${E(v)}</textarea></label>`}
function vForm(n,s,cb,label='保存'){
 modal(n,'<form id=vForm>'+s+'<p><button class=primary>'+E(label)+'</button></p></form>')
 $('#vForm').onsubmit=e=>{e.preventDefault();cb()}
 $('#vForm').querySelectorAll('button[onclick]').forEach(b=>b.type='button')
}
function projectName(){vForm('工作区名称',field('企业或案例名称','workName',S.project||''),()=>{if(val('workName')) change('重命名工作区',()=>S.project=val('workName'))})}
function removeRow(key,i){change('移除 '+S[key][i].n,()=>S[key].splice(i,1))}
function guide(){
 modal('从一份 JD 开始',`<ol class=vGuide>
 ${window.DeepSeek?'<li>点击「导入 JD」，选择文件或粘贴职责。预览脱敏正文后输入 DeepSeek API Key，确认发送。核对结果并采用后，进入岗位解构。也可选择离线导入。</li>':''}
 <li>先打开「数据与案例」，导入岗位、工作流程和编制。演示数据可随时用顶部「示范包」恢复。</li>
 <li>进入「岗位解构」，对照原文确认工时。到「人机适配」检查评分、证据和复核人。</li>
 <li>拖动积木墙滑块，在「情景对比」调节采用率、监督与风险。保存两个情景，比较剩余工作量。</li>
 <li>在「智能体规划」选试点，进入「新岗位重组」分配保留任务。另行指定释放时间的投资方向。</li>
 ${window.Duties?'<li>在「智能体规划」点击「新建职能」，或在推荐组点击「创建职能」。选择任务、填写输入输出与复核规则，保存后可试运行或导出规格。</li>':''}
 <li>通过「人才发展」制定学习计划，再录入成本与试点实测。到「报告中心」导出成果。</li>
 </ol><p>本页只在内存中编辑。离开前保存快照或主动存入项目。快照可能含 JD 原文、匿名技能档案和成本信息，请妥善保管。</p>${window.DeepSeek?btn('导入 JD','imports()','primary'):''}${btn('进入岗位解构','go(5)','primary')}${btn('打开项目与课堂','go(11)')}`)
}
function overview(){
 const sets=Array.from(Map.groupBy(T,t=>[t.r.unit,t.r.d].filter(Boolean).join(' / ')||'未分组')),ready=T.filter(t=>t.confirmed).length
 const top=G.filter(g=>g.star).slice(0,5),leak=T.filter(t=>t.l&&t.m===0), locked=T.filter(t=>t.l)
 return `<div class="vSplit vMain"><section class=vMap>
 ${bar('任务分布',btn('查看积木墙 →','go(0)'))}
 <div class=vDist>${stageNames.map((n,i)=>{let q=sum(T.filter(t=>t.st===i),'q');return q?`<div style="width:${q/H*100}%;background:${palette[i]}" title="${n} ${fmt(q)} FTE"></div>`:''}).join('')}</div>
 <div class=vLegend>${stageNames.map((n,i)=>`<div><b style="color:${palette[i]}">●</b> ${n} <b>${fmt(sum(T.filter(t=>t.st===i),'q'))}</b></div>`).join('')}</div>
 <small>按原始 FTE 分布 · 当前推进强度 ${S.p}% · 预计每月释放 ${fmt(R*monthHours())} 小时</small>
 <div class=row>${btn('完整教学案例','workshopStart()')+btn('校准参数','editParams()')}${btn('对比情景 →','go(13)','primary')}</div></section>
 <section>${bar('校准进度',btn('核对原文','go(5)'))}
 ${progressV('人工确认',ready/T.length,ready+' / '+T.length,'#64dfbe')}
 <p>${locked.length} 项有风险锁，<em>${leak.length} 项</em> 被设置为自动接管。</p>
 ${leak.length?leak.slice(0,3).map(t=>btn(t.n,'labEdit('+t.j+')')).join(''):'<small>逐项核对工时、依据及复核责任人，再导出正式方案。</small>'}
 <div class=row>${btn('检查适配与风险 →','go(6)','ghost')}</div></section></div>
 <div class="vSplit vMain"><section>${bar('组织结构 · '+sets.length+' 个部门',btn('管理数据','go(14)'))}
 <small>展开部门和岗位查看任务，选择任务可查看技能与评分依据。</small>
 ${sets.map(([d,a],i)=>`<details class=vTree ${i===0?'open':''}><summary>${E(d)}　<small>${uniq(a.map(t=>t.i)).length} 个岗位 · ${fmt(sum(a,'q'))} FTE</small></summary>
 ${Array.from(Map.groupBy(a,t=>t.i),([j,z])=>`<details><summary>${E(z[0].r.n)}　<small>${z[0].r.h} 人 · ${z.length} 项</small><em>${fmt(sum(z,'x'))}</em></summary>
 <p>${E(z[0].r.mission||'待补充岗位使命')} ${btn('编辑岗位','role('+j+')')}</p>
 ${z.map(t=>btn(t.n+' · '+t.k.join('、'),'labEdit('+t.j+')','vTask')).join('')}</details>`).join('')}</details>`).join('')}
 <small>右侧数字为模拟释放 FTE</small></section>
 <div><section>${bar('优先共建',btn('查看全部','go(1)'))}
 ${top.length?top.map(g=>progressV(g.n,g.x/top[0].x,fmt(g.x)+' FTE')).join(''):'当前情景没有达到共建门槛的任务组。'}</section>
 <section>${bar('技能分布',btn('查看热力图','go(7)'))}
 <p>${skills(T).length} 项任务技能 · ${G.filter(g=>g.h>1).length} 个跨岗任务组</p>
 <small>按技能名称精确匹配，技能要求不等于员工已具备的能力。</small></section></div></div>`
}
const palette=['#b7f279','#87d9a7','#64dfbe','#79bad5','#f4b994']
function extraColumn(head,row){
 const v=re=>row[head.findIndex(h=>re.test(h?.trim()))]||''
 return {unit:v(/^(上级部门|事业部|集团|业务单元)$/),sop:v(/^(流程|SOP|流程说明)$/i),salary:Math.max(0,Math.min(1e10,Number(v(/^(月人力成本|人均月成本)$/))||0)),mission:v(/^(岗位使命|使命)$/)}
}
function dataPage(){
 return `<div class=vSplit><section>${bar('组织与岗位',btn('导入 JD','imports()','primary'))}
 <p>一行一个岗位，导入部门、编制、职责、SOP 与人均月成本。已有岗位可在下方单独维护。</p>
 ${btn('下载完整模板','exampleData()')}${btn('新建岗位','newRole()')}${btn('导入技能档案','peopleImport()')}
 </section><section>${bar('案例与版本',btn('保存快照','save()','primary'))}
 <p>替换案例前请保存快照。可从「导入 JD」单独打开 .lego.json 文件。</p>
 ${btn('完整教学案例','workshopStart()')+btn('协作项目','go(11)')}${btn('报告中心','go(12)')}${btn('导出明细','csvOut()')}${btn('操作日志',"preview('操作日志',S.log.join('\\n'))")}</section></div>
 <section>${bar('企业数据交换',btn('下载 JSON 模板','exchangeTemplate()')+btn('导入组织数据','imports()')+btn('导出岗位与任务','hrisExport()'))}
<small>支持 org-jd.v2 标准字段交换。导入按岗位原文重新拆解，导出的任务明细供下游读取。保留评分、分配和情景请使用快照。交换文件含原始职责及成本，请核对权限。</small></section>
<section>${bar('编制与流程')}${tableV(['业务单元','部门','岗位','人数','人均月成本（元）','流程','操作'],S.roles.map((r,i)=>[E(r.unit||'—'),E(r.d),E(r.n),r.h,r.salary||'未填',E(r.sop||'未填'),btn('维护','editRoleV('+i+')')+btn('移除','deleteRoleV('+i+')')]))}</section>`
}
function exampleData(){download('组织数据模板.csv','\ufeff事业部,部门,岗位名称,职能,编制,人均月成本,岗位使命,SOP,岗位职责\r\n集团总部,组织发展部,组织规划经理,组织规划,2,20000,承接组织调整需求,收集变更记录→核对职责边界→主管批准,汇总编制台账30%；撰写岗位说明书40%；与部门负责人沟通确认30%\r\n集团总部,人才中心,招聘专员,招聘,3,15000,满足用人需求,用人审批→面试→反馈,维护候选人台账；面试邀约；收集面试官反馈')}
function deleteRoleV(i){
 if(S.roles.length<2)return toast('至少保留一个岗位')
 modal('移除岗位及其任务？','<p>'+E(S.roles[i].n)+' · 历史试点与技能档案将继续保留。</p>'+btn('确认移除',"change('移除岗位',()=>S.roles.splice("+i+",1))"))
}
function newRole(){
 vForm('新增岗位',field('名称','newName','')+field('所属部门','newDept',S.roles[0].d)+numIn('编制人数','newHC',1,1,999999,1)+txtIn('原始职责','newJD'),()=>{
 if(!val('newName')||!val('newDept'))return toast('请填写岗位和部门')
 try{const r=parseJD(val('newName'),val('newHC'),val('newDept'),'',val('newJD'));change('新增岗位',()=>S.roles.push(r))}catch(e){toast(e.message)}
 })
}
function editRoleV(i){
 let r=S.roles[i]
 vForm('岗位资料',field('岗位','rn',r.n)+field('部门','rd',r.d)+numIn('人数','rh',r.h,1,999999,1)+'<label>职能<select id=rf>'+options(names.map((v,i)=>[i,v]),r.f)+'</select></label>'+field('上级业务单元','ru',r.unit||'').replace('required','')+numIn('人均月成本（元，0 代表未填）','rs',r.salary||0)+txtIn('流程或 SOP','rp',r.sop)+txtIn('岗位使命','rm',r.mission),()=>{
 if(!val('rn')||!val('rd'))return toast('请填写有效岗位和部门')
 change('维护岗位 '+r.n,()=>Object.assign(r,{n:val('rn'),d:val('rd'),h:+val('rh'),f:+val('rf'),unit:val('ru'),salary:+val('rs'),sop:val('rp'),mission:val('rm')}))
 })
}
// A second case demonstrates the full journey. No invented measurements enter real projects.
function workshop(){
 const s=structuredClone(demo)
 s.project='教学案例 · 共享服务转型（虚构）'
 const areas=['组织发展部','人才获取部','员工服务部','组织发展部','组织发展部','组织发展部','员工服务部','员工服务部','员工服务部','组织发展部']
 s.roles.forEach((r,i)=>{
  r.unit='华耀智造';r.d=areas[i];r.salary=[24000,16000,13000,18000,19000,17500,15000,11000,17000,21000][i]
  r.source=r.tasks.map(t=>t.n+'（月度工时 '+t.w+'%）').join('\n')
  r.origin='教学示范 · 合成 JD'
  r.tasks.forEach(t=>{t.evidence=t.n;t.origin='教学示范';if(t.l)t.checkpoint='仅提交建议，由部门负责人复核后办理'})
 })
 const r=s.roles[0]
 r.mission='维护组织分工和岗位标准，支持业务部门完成组织调整'
 r.sop='收集变更 → 访谈核对 → 起草岗位说明书 → 业务负责人签字'
 Object.assign(r.tasks[1],{input:'岗位访谈纪要、职责变更单',output:'标准化 JD 草案',knowledge:'岗位模板与职责清单',checkpoint:'部门经理核对职责边界与任职条件',freq:40,minutes:96,reason:'教学假设 76 分。模板明确，但职责边界需要部门确认。',confirmed:true,reviewer:'示例导师'})
 s.boards.push({id:'bp04',h:5,n:'人才运营与服务伙伴',k:['政策解读','信息归集','运营执行']})
 for(let role of s.roles)for(let task of role.tasks){
  task.a=task.l?'bp03':/调研|数据|文档|纪要/.test(task.c)?'bp01':/培训|关怀/.test(task.c)?'bp02':'bp04'
 }
 s.params={...paramDefaults,adopt:85,success:92,review:20,growth:10}
 s.plans=[{n:'员工关键节点访谈',v:1,owner:'员工服务部'},{n:'智能体维护和反馈',v:.8,owner:'组织发展部'}]
 s.lex=[{n:'流程编排',desc:'能独立配置触发、校验、人工复核和异常转交',level:4,need:2}]
 s.people=[
 {n:'样例 01',role:r.n,target:'bp01',levels:{流程编排:2,技能图谱:3,假设生成:4,预测建模:2},evidence:'虚构 · 作品评审'},
 {n:'样例 02',role:s.roles[2].n,target:'bp02',levels:{体验设计:3,主动关怀:4,情绪安抚:3,现场促动:1},evidence:'虚构 · 跟岗记录'}]
 s.finance={...Object.fromEntries(costFields.map(([k,,v])=>[k,v])),cash:5,saving:12000,extra:40000}
 s.pilots=[{id:'pilot1',n:'JD 编写试点（虚构）',owner:'OD 经理',date:'2026-12-30',state:'待复核',base:64,goal:38.4,quality:95,note:'试点采用原始 40% 协同节省基线，每月 40 份 JD，按相同范围复盘。课堂记录均为虚构。',
 logs:[{date:'2026-10',hours:54,quality:88,cash:0,note:'试点首月，业务访谈记录不完整。'},{date:'2026-11',hours:48,quality:92,cash:0,note:'加入标准模板，职责边界仍需多轮校对。'}]}]
 s.agentPlans=[{n:'文档起草与标准化',owner:'组织发展部',fit:78,input:'去标识化的变更记录与模板',tools:'模板检索与字段检查',output:'带修改依据的岗位说明书草稿',test:'抽检 40 份，首次通过率 ≥ 95%'}]
 s.cases=[['局部试点',20,50],['扩大使用',40,85],['全面推广',60,95]].map(([n,p,adopt])=>({n,date:'教学预设',data:{...structuredClone(s),p,params:{...s.params,adopt}}}))
 return s
}
function workshopStart(){
 vForm('体验完整转型案例','<p>载入 3 个部门、2 份技能档案、3 个推演情景与 1 个试点的虚构数据。将替换当前工作区，可撤销。建议先保存正在编辑的方案。</p>'+btn('先保存快照','save()'),()=>{
 change('载入共享服务转型教学案例',()=>{S=workshop();clean()})
 toast('可从「情景对比」和「试点追踪」查看预置记录')
 },'载入案例')
}
