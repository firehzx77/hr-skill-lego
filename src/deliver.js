function reportData(){
 const out=[],add=(title,summary,headers,rows)=>out.push({title,summary,headers,rows:rows.map(r=>r.map(v=>String(v??'')))})
 const a=params(),unassigned=sum(T.filter(t=>!t.a),'y'), reinvest=sum(S.plans||[],'v')
 const summary=`${H} 人 · ${T.length} 项任务 · ${S.p}% 推进 · ${a.adopt}% 使用率 · ${a.success}% 成功率 · ${a.review}% 抽检 · ${supervision()}% 监督 · ${S.lock?'合规锁开启':'合规锁已关闭'}`
 add('组织任务全景',summary,['部门','岗位','编制','任务数','可释放 FTE','保留 FTE'],S.roles.map((r,i)=>{
 let tasks=T.filter(t=>t.i===i)
 return [[r.unit,r.d].filter(Boolean).join(' / '),r.n,r.h,tasks.length,fmt(sum(tasks,'x')),fmt(sum(tasks,'y'))]}))
 add('原子任务与依据','原文以导入内容为准。教学示例或规则推算需要业务人员复核。',['岗位','任务','占比','输入 → 输出','来源及依据','确认情况'],
 T.map(t=>[t.r.n,t.n,t.w+'%',(t.input||'待补')+' → '+(t.output||'待补'),(t.origin||t.r.origin||'示范或历史快照')+' · '+(t.evidence||t.n),t.confirmed?'已确认 '+(t.reviewer||''):'待核对']))
 add('技能词典与覆盖','供给只统计达到要求等级的已登记人员。需求为目标编制或手动设定。',['技能','定义','等级','现有 / 需求','关联岗位','目标角色'],skillBank().map(k=>[k.n,k.desc||'待定义','L'+k.level,k.supply+' / '+k.need,k.roles.map(i=>S.roles[i].n).join('、'),k.jobs.map(b=>b.n).join('、')]))
 add('AI 潜力评估','依次为标准化、重复性、数据可得、可验证、低人际依赖、低决策依赖。权重 '+(S.weights||[20,15,15,20,15,15]).join(' / '),['岗位','任务','潜力分','六维评分','评分理由','复核'],T.map(t=>[t.r.n,t.n,t.b,t.axes?.join(' / ')||'未逐维确认',t.reason||t.origin||t.r.origin||'预设评分',(t.l?'风险锁 · ':'')+(t.checkpoint||'待确认')]))
 add('人机分工矩阵',summary,['岗位','任务','执行方式','释放 FTE','保留 FTE','责任去向'],T.map(t=>[t.r.n,t.n,stageNames[t.st],fmt(t.x),fmt(t.y),!t.y?'智能体':S.boards.find(b=>b.id===t.a)?.n||'待重组']))
 add('智能体建设优先级','按释放工作量及可行性推演，建设前请完成接口授权和异常处理验证。',['智能体','推进建议','可释放 FTE','可行性 / 100','负责人','建设与验收要点'],agentRows())
 add('智能体研发规格',((window.Duties&&S.duties?.length)?'自定义职能在前，推荐组在后。两者可能重叠，工时不可累加。':'每个集群一份草案。')+'人工复核和授权要求须在接入时验证。',['智能体','规格项','设计内容'],(window.Duties?Duties.reportRows():[]).concat(G.flatMap(g=>agentText(g).split('\n').filter(x=>x.trim()).map((s,i)=>[agent(g),i+1,s.replace(/^#+ */,'')]))))
 add('未来组织与编制方案',`保留任务中待分配 ${fmt(unassigned)} FTE。另有 ${fmt(R)} FTE 可用于新工作，已规划 ${fmt(reinvest)} FTE。${reinvest>R+1e-6?'配置超额，请调整。':''}`,['类别','目标','计划人数','工作量 FTE','负载','技能或负责人'],[
 ...S.boards.map(b=>{let y=sum(assigned(b),'y');return ['保留任务',b.n,b.h,fmt(y),fmt(y/b.h*100)+'%',gap(b).join('、')||'无待补技能']}),
 ...(S.plans||[]).map(p=>['释放再投入',p.n,'—',fmt(p.v),'—',p.owner])])
 add('新版岗位说明书','新任务和新责任需由业务负责人确认。',['目标岗位','职责与发展要求'],S.boards.flatMap(b=>draft(b).split('\n').filter(s=>s.trim()).map(s=>[b.n,s.replace(/^#+ */,'')])))
 add('员工技能差距与学习路径','未评技能不按零分计算。仅用于发展讨论。',['代号','目标','已评达成率','待提升','未评','学习行动'],(S.people||[]).map(p=>{
 let b=personBoard(p),{score,items}=compareSkills(p,b)
 return [p.n,b.n,score,items.filter(t=>t.gap).map(t=>t.k+' +'+t.gap).join('、'),items.filter(t=>t.have==null).map(t=>t.k).join('、'),development(p,b).join('\n')]}))
 add('投资回报测算',(S.finance?'已录入预算':'示范预算')+'。静态估算，不计折现。工时价值与实际现金节省分开列示。',['项目','预计结果','测算依据'],financeRows())
 add('90 天转型行动计划','以立项为起点，按实际日历维护复盘日期。',['试点','负责人','30 天','60 天','90 天','复盘日期'],(S.pilots||[]).map(p=>[p.n,p.owner,'核对基线 '+p.base+' 小时，确认权限与测试集。','小范围试运行，记录工时、异常与差错。','目标 '+p.goal+' 小时，合格率 ≥ '+p.quality+'%。'+p.note,p.date]))
 add('试点价值追踪','实测对比使用相同工作量，复核和返工计入实际总时长。',['项目 / 月份','目标节省 h','实际节省 h','合格率','已核实节省','备注'],(S.pilots||[]).flatMap(p=>p.logs.map(l=>[p.n+' / '+l.date,fmt(p.base-p.goal),fmt(p.base-l.hours),l.quality+'%',cny(l.cash),l.note])))
 add('管理层情景对比',`当前释放率 ${fmt(100*R/H)}%。${G.filter(g=>g.star).length} 个推荐智能体，${T.filter(t=>t.l&&t.m===0).length} 个风险锁任务自动化，${fmt(unassigned)} FTE 待分配。`,['情景','推进强度','释放 FTE','保留 FTE','增长后需求','释放率'],caseRows().map(r=>[r[0],r[1],r[3],r[4],r[5],r[8]]))
 return out
}
// The short deck intentionally omits individual names, JD source text and audit logs.
function executiveRows(){
 const list=[],m=business(),a=params()
 function make(title,summary,headers,rows){
  list.push({idx:list.length+1,title,summary,headers,rows:rows.map(r=>r.map(String))})
 }
 const check=T.filter(t=>t.confirmed).length
 make('释放空间取决于使用率和复核投入',
  `推进强度 ${S.p}%，当前员工使用率 ${a.adopt}%，自动化成功率 ${a.success}%。共 ${T.length} 项任务，${check} 项经人工确认。`,
  ['情景','推进强度','使用率','释放 FTE','保留 FTE','释放率'],
  [['基线',0],['保守试点',20],['稳健推行',40],['进阶重构',60],['当前',S.p]].map(([n,p])=>{
    let r=model({...S,p}).released
    return [n,p+'%',a.adopt+'%',fmt(r),fmt(H-r),fmt(r/H*100)+'%']
  }))
 make('从跨岗重复工作中选择试点',
  `系统推荐共建 ${G.filter(g=>g.star).length} 个智能体。按释放工时列出前五类任务，风险锁任务需指定复核人。`,
  ['任务类别','涉及岗位','任务数','释放 FTE','风险锁','建议'],
  G.slice(0,5).map(g=>[g.n,g.h,g.a.length,fmt(g.x),g.a.filter(t=>t.l).length,g.star?'共建评审':'观察']))
 make('新角色能否承接保留任务',
  `已规划 ${S.boards.length} 个新角色，待分配 ${fmt(sum(T.filter(t=>!t.a),'y'))} FTE。另有 ${fmt(sum(S.plans||[],'v'))} FTE 用于再投资。按负载展示前四个角色。`,
  ['新角色','编制','已分配 FTE','工作负载','待补技能数'],
  S.boards.map(b=>[b,sum(assigned(b),'y')]).sort(([b,u],[c,v])=>v/c.h-u/b.h).slice(0,4).map(([b,y])=>[b.n,b.h,fmt(y),fmt(100*y/b.h)+'%',gap(b).length]))
 make('财务回报取决于可兑现收益',
  `${S.finance?'工作区预算':'示范预算，待财务确认'} · 工时价值兑现率 ${m.f.cash}%。首年预计净收益 ${cny(m.net)}，预计 ROI 为 ${m.roi}。`,
  ['项目','金额或周期','依据'],financeRows().filter((_,i)=>[0,1,2,3,6].includes(i)))
 const pilots=S.pilots||[]
 make('下一轮试点的验收重点',pilots.length?'列出前四个试点。按可比工作量记录实际绩效，复盘偏差后决定是否扩大。':'尚无立项记录。以下为建议步骤，实际排期待负责人确认。',
  pilots.length?['项目','状态','目标节省 h','最新节省 h','复盘日']:['阶段','建议行动','验收依据'],
  pilots.length?pilots.slice(0,4).map(p=>[p.n,p.state,fmt(p.base-p.goal),p.logs.length?fmt(p.base-p.logs.at(-1).hours):'待记录',p.date]):
  [['30 天','校准高频任务，确定试点范围','核对原始工作量、负责人及风险锁'],['60 天','小范围运行，记录复核投入','比较等量任务的工时与合格率'],['90 天','决定扩大、调整或停止试点','复盘工时收益、现金节省及质量变化']])
 return list
}
