;(() => {
  'use strict'
  const warning=(s)=>'<b class="futureAlert">'+E(s)+'</b>'
  const pct=(n)=>Math.round(n*100)+'%'
  const headcount=q=>Math.max(0,Math.ceil(q-1e-9))
  const pending=()=>T.filter(t=>!t.a&&t.y>0)
  function workload(b){
    const a=assigned(b),v=sum(a,'y'),ratio=v/b.h
    const demand=v*(1+params().growth/100)
    const load=v<=0?'待配置':ratio<.8?'未满载':ratio>1.05?'超载':'正常'
    return {a,v,ratio,demand,h:headcount(demand),load}
  }
  const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]/gu,'')
  function issues(){
    const hits=[]
    const groups=Map.groupBy(T.filter(t=>t.a&&t.y>0),t=>norm(t.n))
    for(const a of groups.values()){
      const boards=uniq(a.map(t=>t.a))
      if(boards.length>1)hits.push(['同名任务跨角色',E(a[0].n),boards.map(id=>btn(S.boards.find(b=>b.id===id)?.n,'labEdit('+a.find(t=>t.a===id).j+')')).join('')])
    }
    for(const a of Map.groupBy(S.boards,b=>norm(b.n)).values()){
      if(a.length>1)hits.push(['角色重名',E(a[0].n),a.map(b=>btn('修改第 '+(S.boards.indexOf(b)+1)+' 个角色','board('+S.boards.indexOf(b)+')')).join('')])
    }
    for(const t of T.filter(t=>t.l)){
      const why=t.m===0?'锁定任务已转为接管':!t.a?'风险任务待分配':!t.checkpoint?'未填写复核节点':''
      if(why)hits.push([why,E(t.n),btn('检查任务','labEdit('+t.j+')')])
    }
    return hits
  }
  function bench(){
    const todo=pending(),un=sum(todo,'y'),a=S.boards.map(workload),checks=issues()
    const count=todo.length,over=a.filter(m=>m.ratio>1.05).length
    const rows=S.boards.map((b,i)=>{
      const {v,h,ratio,demand,load}=a[i]
      return [btn(b.n,'board('+i+')','ghost'),fmt(v),b.h,pct(ratio)+' · '+(ratio>1.05?warning(load):load),fmt(demand),h||'—',
        btn('查看 JD','jd('+i+')')+(a.length>1?btn('移除','FutureV.drop('+i+')'):'')]
    })
    const summary='<section class=futureBench>'+bar('岗位负载与职责核对',
        btn('组织流向 →','go(3)')+btn('释放工时再投资','go(13)'))+
      progressV('保留任务已分配',H-R>1e-8?(H-R-un)/(H-R):0,fmt(sum(a,'v'))+' / '+fmt(H-R)+' FTE','#64dfbe')+
      '<div class="row"><b>'+count+' 项待分配</b>'+(over?warning(over+' 个超载角色'):'')+
      '<span></span>'+(count?btn('从待分配任务拟岗','FutureV.propose()'):'')+'</div>'+
      '<details><summary>编制测算 · 当前目标 '+sum(S.boards,'h')+' 人，业务量变化 '+params().growth+'%</summary>'+
      '<p class="vNote">测算按各岗位已承接工时 ×（1 + 业务量增幅）向上取整，未承接任务另计。负载超过 105% 标为超载，低于 80% 标为未满载。实际编制需结合排班与职责核实。</p>'+
      tableV(['角色','当前 FTE','目标人数','当前负载','预测 FTE','参考人数','操作'],rows)+'</details>'+
      '<details><summary>职责核对 · '+(checks.length?warning(checks.length+' 条待核对'):'暂无同名冲突或锁定任务提示')+'</summary>'+
      '<p class=vNote>按任务名称和角色名称检查可能的重复职责，并提示风险任务的归属与复核节点。请结合业务判断是否需要调整。</p>'+
      (checks.length?tableV(['检查项','内容','操作'],checks):'')+'</details></section>'
    return summary+benchBase()
  }
  function drop(i){
    const b=S.boards[i]
    if(!b||S.boards.length<=1)return
    const people=(S.people||[]).filter(p=>p.target===b.id)
    if(people.length)return toast('已有 '+people.length+' 份人才档案选用此角色，请先在人才发展中更换目标。')
    vForm('移除新角色','<p>'+E(b.n)+' 的全部分配（包括零工时任务）将清空，任务保留。</p>',()=>{
      change('移除底板 '+b.n,()=>{
        S.roles.forEach(r=>r.tasks.forEach(t=>{if(t.a===b.id)delete t.a}))
        S.boards.splice(i,1)
      })
    },'移除并返回托盘')
  }
  function propose(){
    const a=Array.from(Map.groupBy(pending(),t=>t.c)).sort((x,y)=>sum(y[1],'y')-sum(x[1],'y'))
    if(!a.length)return toast('暂无可用任务')
    vForm('按同类任务组建角色','<label>任务类别<select id=futureGroup>'+
      options(a.map(([n,list],i)=>[i,n+' · '+fmt(sum(list,'y'))+' FTE']),0)+'</select></label>'+
      '<div id=futureTasks></div>'+field('角色名称','futureName','')+numIn('目标编制','futureHC',1,1,999999,1)+
      txtIn('目标技能（逗号分隔）','futureSkill','')+
      '<small>默认编制按当前分配量向上取整。完成后请逐项核对职责与技能要求。</small>',()=>{
        const n=val('futureName'),j=+val('futureGroup'),list=a[j][1]
        const selected=list.filter((_,i)=>$('#futureBox'+i).checked)
        if(!selected.length||!n)return toast('请勾选任务并填写角色名称')
        if(S.boards.some(b=>norm(b.n)===norm(n)))return toast('该名称已使用，请更换')
        const b={id:uid(),n,h:+val('futureHC'),k:tags('futureSkill')}
        change('按任务拟岗 '+n+' · '+selected.length+' 项',()=>{
          S.boards.push(b)
          for(const t of selected)t.r.tasks.find(u=>u.id===t.id).a=b.id
        })
      },'生成角色并分配')
    const refresh=()=>{
      const list=a[+val('futureGroup')][1].filter((_,i)=>$('#futureBox'+i).checked)
      const v=sum(list,'y')
      $('#futureHC').value=Math.max(1,headcount(v))
      $('#futureSkill').value=skills(list).join('、')
      $('#futureSum').textContent=fmt(v)+' FTE · '+list.length+' 项'
    }
    const fill=()=>{
      const [n,list]=a[+val('futureGroup')]
      $('#futureName').value=n+'专员'
      $('#futureTasks').innerHTML='<div class=futureChecks>'+list.map((t,i)=>'<label><input type=checkbox checked id=futureBox'+i+'> '+E(t.n)+' · '+fmt(t.y)+' FTE</label>').join('')+'</div><em id=futureSum></em>'
      refresh()
    }
    $('#futureGroup').onchange=fill
    $('#futureTasks').onchange=refresh
    fill()
  }
  function futureChart(){
    const un=sum(pending(),'y'),a=S.boards.map(workload)
    return '<section class="futureOrg">'+bar('目标组织草案',btn('调整角色','go(2)'))+
      '<div class="futureRoot"><b>'+E(S.project||S.roles[0].d||'组织')+'</b> · '+fmt(H)+' FTE</div>'+
      '<div class="futureFork"><div><small>原任务释放</small><strong>'+fmt(R)+' FTE</strong>'+
      btn('查看智能体','go(1)','ghost')+'</div><div><small>人工承接与监督</small><strong>'+fmt(H-R)+' FTE</strong>'+
      '<small>待分配 '+fmt(un)+' FTE</small></div></div>'+
      '<div class="futureNodes">'+S.boards.map((b,i)=>'<button onclick="jd('+i+')"><b>'+E(b.n)+'</b>'+
        '<small>'+fmt(a[i].v)+' FTE · 目标 '+b.h+' 人 · '+(a[i].ratio>1.05?warning(a[i].load):a[i].load)+'</small></button>').join('')+'</div>'+
      '<small>下方为人工承接角色，点击角色查看职责草案。原任务释放包括 AI 接管和人机协同节省的时间。</small></section>'
  }
  const plans=()=>S.plans||[]
  function reinvestment(){
    const a=plans(),total=sum(a,'v'),balance=R-total
    const rows=a.map((p,i)=>[E(p.n),E(p.owner||'待指定'),fmt(p.v),fmt(p.v*monthHours()),R>1e-9?pct(p.v/R):'—',
      btn('编辑','FutureV.plan('+i+')')+btn('移除',"removeRow('plans',"+i+")")])
    return '<section class="futurePlan">'+bar('释放工时再投资',btn('＋ 投资方向','FutureV.plan(-1)','primary'))+
      '<p class=vNote>按当前情景的净释放量分配。原任务的保留工时单独计入新岗位，以下计划只登记节省时间的用途。</p>'+
      progressV('计划使用',R>1e-9?total/R:total>0?1:0,fmt(total)+' / '+fmt(R)+' FTE',balance< -1e-9?'#f4b994':'#b7f279')+
      '<div class=row>'+(balance< -1e-9?warning('超出可用容量 '+fmt(-balance)+' FTE，请调低计划额度。')+
        btn('按比例调回可用额度','FutureV.rebalance()'):'可继续规划 '+fmt(Math.max(0,balance))+' FTE · 每月 '+fmt(Math.max(0,balance)*monthHours())+' 小时')+
      '</div>'+(rows.length?tableV(['方向','负责人','FTE','月工时','占释放量','操作'],rows):
      '<small>可先登记一个方向，例如客户支持、员工体验、人才培养或智能体维护。不要重复登记已扣除的监督工时。</small>')+'</section>'
  }
  function plan(i){
    const p=plans()[i]||{n:'',owner:'',v:0}
    const left=Math.max(0,R-sum(plans(),'v')+p.v)
    vForm('释放工时用途',field('方向','invName',p.n)+field('负责人或团队（可选）','invOwner',p.owner||'').replace(' required','')+
      numIn('每月投入（FTE）','invFTE',p.v,0,1e12,'any')+
      '<p>本项可用 '+fmt(left)+' FTE。每月按 '+monthHours()+' 小时折算。</p><p id=futureHours></p>',()=>{
        const n=val('invName'),v=+val('invFTE'),owner=val('invOwner')
        if(!n)return toast('请填写方向')
        if(v>left+1e-9&&v>=p.v&&v>0)return toast('超出当前情景可分配工时')
        change('安排释放工时 '+n+' · '+fmt(v)+' FTE',()=>{
          const a=S.plans??=[]
          a[i<0?a.length:i]={n,v,owner}
        })
      })
    const refresh=()=>$('#futureHours').textContent='折合 '+fmt(+val('invFTE')*monthHours())+' 小时 / 月'
    $('#invFTE').oninput=refresh;refresh()
  }
  function rebalance(){
    const a=plans(),total=sum(a,'v')
    if(total<=R)return
    const cents=Math.floor(R*100+1e-8)
    let previous=0,ratio=0
    const values=a.map(p=>{
      ratio+=p.v/total
      const next=Math.min(cents,Math.round(cents*ratio)),v=(next-previous)/100
      previous=next
      return v
    })
    vForm('核对调整结果','<p>按原比例分配至 0.01 FTE，可用值向下取整。若无可用工时，额度会变为零。</p>'+
      tableV(['方向','原计划','建议 FTE'],a.map((p,i)=>[E(p.n),fmt(p.v),fmt(values[i])])),()=>{
        change('按当前释放量重算再投资计划',()=>a.forEach((p,i)=>p.v=values[i]))
      },'确认调整')
  }
  function draftV(b){
    const {a,v,h,demand,load}=workload(b),need=gap(b),cap=skills(a)
    const roles=uniq(a.map(t=>t.r.n)),clusters=uniq(a.map(t=>t.c)),risk=a.filter(t=>t.l)
    const tasks=a.map(t=>'- '+t.n+' · '+stageNames[t.st]+' · 人工 '+fmt(t.y)+' FTE'+
      (t.input||t.output?'\n  - '+(t.input||'输入待核对')+' → '+(t.output||'输出待核对'):'')+
      (t.checkpoint||t.l?'\n  - 复核要求 · '+(t.checkpoint||'指定复核人与审批条件后再上线'):''))
    const aim=need.join('、')||cap.slice(0,3).join('、')||b.n+' 的核心任务'
    return ['## '+b.n+' · 岗位说明书草案',
      '### 岗位使命',a.length?'承接来自'+roles.join('、')+'的工作，负责'+clusters.join('、')+'相关交付和异常处理。':'暂未承接保留任务，请先确认业务范围。',
      '### 工作量与协作边界','目标 '+b.h+' 人 · 现有 '+fmt(v)+' FTE · '+fmt(v*monthHours())+' 小时 / 月 · '+load+'。业务量调整 '+params().growth+'% 后，预计 '+fmt(demand)+' FTE'+(h?'，按满负荷折算约需 '+h+' 人。':'。'),
      tasks.join('\n')||'职责待分配。',
      '### 任职要求','任务涉及技能 · '+(cap.join('、')||'待补充')+'\n\n目标技能 · '+(b.k.join('、')||'未设定')+'\n\n目标与任务标签差异 · '+(need.join('、')||'暂无')+'。人员实际能力需另行评估。',
      '### 试用与验收建议','核对交付准确率、返工次数和复核耗时。'+(risk.length?risk.length+' 项有风险锁，应逐项记录审核人与结果。':'为异常情况指定转交人。'),
      '### 90 天转型路径','1. 第 30 天前，与主管核对 '+aim+' 的现状并整理操作样例。\n2. 第 60 天前，跟岗演练「'+(a[0]?.n||'首项核心任务')+'」，记录三次实践中的偏差与反馈。\n3. 第 90 天前，独立交付并复盘质量、风险和实际工时，更新技能档案。\n'
    ].join('\n\n')
  }
  Object.assign(window,{bench,futureChart,reinvestment,draftV,FutureV:{drop,propose,plan,rebalance}})
})()
