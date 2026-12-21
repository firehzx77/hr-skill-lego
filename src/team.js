// Manual checkpoints, not silent background uploads. Poll metadata only.
window.LegoTeam = (() => {
  const by = id => document.getElementById(id)
  const online = window.DS_PROXY===undefined && /^https?:$/.test(location.protocol)
  const labels = {owner:'所有者',editor:'可编辑',viewer:'仅查看'}
  let user, projects=[], current=null, until, live, busy=false, clockDiff=0, ticket=0, projectRoom=0
  const action = (title,op,id='',css='') => btn(title,"LegoTeam.run('"+op+"'"+(id!==''?','+id:'')+")",css)
  const date = s => new Date(s*1000).toLocaleString('zh-CN')
  const row = (...cells) => '<tr>'+cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>'
  const table = (head,items) => '<div class="tm-scroll"><table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+items.join('')+'</tbody></table></div>'
  const joinCode = () => new URLSearchParams(location.hash.slice(1)).get('join')||''
  function payload(){
    if (!valid(S)) throw Error('请检查当前数据，校验通过后再保存')
    return {doc:S}
  }
  async function api(op,data={}){
    const res = await fetch('/api/'+op,{
      method:'POST',headers:{'Content-Type':'application/json','X-Lego':'2'},body:JSON.stringify(data),signal:AbortSignal.timeout(20000)
    })
    const r=await res.json()
    if(!res.ok)throw Error(r.error||'服务暂时不可用')
    return r
  }
  function loginPanel(){
    return `<section class=tm-box><h3>登录此协作服务</h3><p>首次使用请创建本服务的专用账号。不同项目独立授权。</p>
      <form onsubmit="event.preventDefault();LegoTeam.run('login')">
      <label>账号<input id=tmName maxlength=32 autocomplete=username required></label>
      <label>专用密码<input id=tmPass type=password minlength=8 maxlength=128 autocomplete=current-password placeholder="至少 8 位" required></label>
      <div class=row><button class=primary>登录</button><button type=button onclick="LegoTeam.run('register')">注册并登录</button></div></form>
      ${joinCode()?'<em>登录后可加入邀请中的课堂小组。</em>':''}
      <small>仅自己的项目、讲师分发的案例与被授权的项目可见。共享电脑使用后请退出并关闭标签页。</small></section>`
  }
  function remaining(){
    document.querySelectorAll('[data-tm-end]').forEach(el=>{
      const n=Math.ceil(+el.dataset.tmEnd-Date.now()/1000+clockDiff)
      el.textContent=n>0?Math.floor(n/60)+' 分 '+String(n%60).padStart(2,'0')+' 秒':'已到时'
    })
  }
  function lesson(items){
    let p=items[0],teacher=p.role==='owner',rid=p.room
    let actions=teacher?action('共创计时','timer',rid)+action('展示','show',rid)+action('结束','end',rid)+action('投影看板','project',rid)+action('导出汇总','summary',rid):''
    return `<section class=tm-lesson><div class=row><h3>${E(p.lesson)}</h3><em>${p.phase}</em>
     ${p.deadline?'<b data-tm-end="'+p.deadline+'"></b>':''}<span></span>${actions}</div>
     <small>${teacher?'讲师视图 · 已提交 '+items.filter(t=>t.submitted).length+' / '+items.length+' 组。请单独分发每组邀请码，勿公开投屏。':'小组视图 · 先打开案例，编辑后回到本页保存，提交后锁定。'}</small>
     ${statsTable(items)}
     <small>基于各组最近保存的方案。风险列为解除风险锁后由 AI 接管的任务数。每 8 秒更新进度。</small></section>`
  }
  function projector(items){
    const p=items[0], n=items.filter(t=>t.submitted).length
    return `<section class=tm-projection><div class=row><h2>${E(p.lesson)}</h2>
      <em>${p.phase}</em>${p.deadline?'<b data-tm-end="'+p.deadline+'"></b>':''}
      <span></span>${action('导出汇总','summary',p.room)}${action('退出看板','project',0)}</div>
      <p><strong>${n} / ${items.length}</strong> 组已提交　·　每 8 秒刷新　·　数据来自各组最近一次保存</p>
      <div class=tm-panes>${items.map(t=>`<section>
      <div class=row><b>${E(t.name)}</b><span></span>${t.submitted?'<em>已提交</em>':'V'+t.rev}</div>
      <small>已核对 ${t.stats.confirmed||0} / ${t.stats.tasks||0} 项任务</small>
      <progress max="${t.stats.tasks||1}" value="${t.stats.confirmed||0}"></progress>
      <div><strong>${(100*t.stats.release/t.stats.hc).toFixed(1)}%</strong>　人力释放率</div>
      <small>共建 ${t.stats.agents}　新岗 ${t.stats.boards}　风险 ${t.stats.risks}</small></section>`).join('')}</div></section>`
  }
  function statsTable(items){
    return table(['项目','成员','版本','已确认任务','释放率','共建','新岗','风险','操作'],items.map(p=>{
      let side=action('打开','read',p.id)+action('历史','history',p.id)
      if(p.room && p.role==='owner')side+=action('邀请','invite',p.id)+(p.phase==='准备'?action('分配案例','assign',p.id):'')+(p.submitted?action('退回','return',p.id):'')
      return row('<b>'+E(p.name)+'</b><br><small>'+labels[p.role]+' · '+E(p.owner)+'</small>',
        p.members-(p.room?1:0),
        (p.submitted?'<em>已交</em> ':'')+'V'+p.rev+'<br><small>'+E(p.who)+'</small>',
        (p.stats.confirmed??0)+' / '+(p.stats.tasks??'—'),
        (100*p.stats.release/p.stats.hc).toFixed(1)+'%',p.stats.agents,p.stats.boards,p.stats.risks,side)
    }))
  }
  function panel(){
    const screen=projects.filter(p=>p.room===projectRoom&&p.role==='owner')
    if(projectRoom&&screen.length)return projector(screen.reverse())
    let selected=current&&projects.find(t=>t.id===current.id),cases=projects.filter(p=>!p.room)
    let attached=selected&&current.object===S
    const stale=selected&&current.rev!==selected.rev
    const canSave=attached&&!stale&&selected.role!=='viewer'&&(!selected.room||selected.phase==='共创'&&!selected.submitted)
    let rooms=Array.from(Map.groupBy(projects.filter(p=>p.room),p=>p.room).values(),a=>lesson(a.reverse())).join('')
    return `<div class=row><h3>${E(user)} · 我的工作区</h3><span></span>${action('刷新','refresh')}${action('退出','logout')}</div>
     <section><div class=row>${action('＋ 保存为新项目','new','','primary')}${action('创建分组课堂','class')}${action('输入组码','join')}</div>
     <small>保存项目或创建课堂时会复制当前完整快照，包含导入资料、员工档案及历史情景。课堂请仅使用脱敏案例。</small>
     ${selected?`<div class="row tm-selected"><b>${E(selected.name)} · V${current.rev}</b>${stale?'<em>服务端已有 V'+selected.rev+'，请先备份本地快照再打开最新版</em>':!attached?'<small>本地工作区已更换，请另存或重新关联</small>'+(selected.role==='viewer'?'':action('关联当前方案','link',selected.id)):''}
     ${canSave?action('保存新版本','write',selected.id,'primary')+(selected.room?action('提交小组成果','submit',selected.id):''):''}</div>`:''}</section>
     ${joinCode()?'<p>'+action('加入邀请中的小组','join','','primary')+'</p>':''}
     ${rooms}
     <section><h3>企业与咨询项目 · ${cases.length}</h3><small>仅在主动保存时写入服务器。所有者可在历史中管理成员并查看操作记录。</small>
     ${cases.length?statsTable(cases):'<p>选择「保存为新项目」，把当前工作区保存为第一版。</p>'}</section>`
  }
  async function refresh(){
    const n=++ticket
    try {
      let r=await api('home')
      if (n!==ticket||tab!==11||!by('tmRoot'))return
      if(r.name!==user){current=null;projectRoom=0}
      if(!r.name&&user)toast('会话已结束，请保存本地快照并重新登录。')
      user=r.name;projects=r.projects||[];clockDiff=(r.now||0)-Date.now()/1000
      if(user||!by('tmName'))by('tmRoot').innerHTML=user?panel():loginPanel()
      remaining()
    } catch(e) {
      if(tab===11&&by('tmRoot'))by('tmRoot').innerHTML='<section>连接失败，检查服务状态。'+action('重试','refresh')+'</section>'
    }
  }
  function page(){
    if(!online)return `<section class=tm-box><h3>开启项目协作与分组课堂</h3>
    <p>${window.DeepSeek?'DeepSeek 版用于单机分析。需要多人协作时，请保存快照，再运行完整包中的「启动协作版.cmd」。协作页不调用 DeepSeek。':'当前使用单机文件。可以通过保存与导入快照交换方案。多人协作需要在项目目录启动本机服务。'}</p>
    <p><code>python server.py</code></p>
    <p>随后在浏览器打开 <b>http://127.0.0.1:8787/</b>，进入本页注册。若要接续当前工作，先保存快照，再从服务页面导入。</p>
    ${btn('保存当前快照','save()','primary')}</section>`
    clearInterval(live);clearInterval(until)
    until=setInterval(()=>{if(tab!==11)clearInterval(until);else remaining()},1000)
    live=setInterval(()=>{if(tab!==11)clearInterval(live);else if(user&&!busy&&!$('dialog').open)refresh()},8000)
    queueMicrotask(refresh)
    return '<div class=tm-host>'+(location.protocol==='http:'&&!['localhost','127.0.0.1'].includes(location.hostname)?'<p>当前为明文 HTTP，请只在隔离的可信教学网络上使用虚构案例和专用密码。</p>':'')+'<div id=tmRoot>正在连接项目库…</div></div>'
  }
  async function read(id,rev){
    const r=await api('read',{id,rev})
    if(!valid(r.doc))throw Error('此版本数据校验失败，请从历史记录打开其他版本')
    if(!confirm('打开版本 V'+r.rev+' 将替换当前本地工作区。请先备份尚未保存的更改。'))return
    loadV2(r.doc)
    current={id,rev:r.latest,object:S}
    toast('已打开 V'+r.rev+'，修改后请回协作页保存新版本')
  }
  async function historyView(id){
    let d=await api('details',{id})
    let acl=d.members.length?`<h3>项目权限</h3><p>${d.members.map(m=>E(m.who)+' · '+labels[m.role]).join('　')}</p>
      <input id=tmWho placeholder="已注册的成员账号" maxlength=32><select id=tmRole><option value=viewer>仅查看</option><option value=editor>可编辑</option><option value=remove>移除成员</option></select>${action('更新权限','grant',id)}
      <details><summary>审计记录 · 最近 100 条</summary>${d.events.map(v=>'<p>'+date(v.ts)+'　'+E(v.who)+'　'+E(v.event)+'</p>').join('')}</details>`:''
    modal('项目版本与权限',acl+'<h3>版本历史</h3><small>打开旧版本后，确认内容并保存为新版本即可恢复。</small>'+table(['版本','保存者','时间',''],d.versions.map(v=>row('V'+v.rev,E(v.who),date(v.ts),btn('打开','LegoTeam.run(\'read\','+id+','+v.rev+')')))))
  }
  async function run(op,id,rev){
    if (busy)return
    busy=true
    try{
      const p=projects.find(t=>t.id===id)
      if(op==='project'){
        projectRoom=id
        by('tmRoot').innerHTML=panel()
        remaining()
        return
      } else if(op==='link'){
        if(!p||current?.id!==id||p.rev!==current.rev)throw Error('版本已更新，请打开最新版本')
        if(!confirm('将当前本地方案关联到「'+p.name+'」。下一次保存将向所有获授权成员提供当前方案，包含员工资料和历史情景。是否确认？'))return
        current.object=S
      } else if(op==='register'||op==='login'){
        await api(op,{name:by('tmName').value,password:by('tmPass').value})
      } else if(op==='logout'){
        if(!confirm('退出后页面将重新载入。已保存到服务的版本仍保留，请先备份本地未保存内容。'))return
        await api('logout');location.replace('/');return
      } else if(op==='new'||op==='class'){
        return modal(op==='new'?'保存为新项目':'创建分组课堂',`<label>名称<input id=tmTitle maxlength=60></label>
          ${op==='class'?'<label>小组数量（1 至 20）<input type=number id=tmGroups min=1 max=20 value=4></label>':''}
          <p>将当前全部数据写入协作服务。请确认已有授权且课堂案例已脱敏。</p>${action('确认保存',op==='new'?'create':'lesson','','primary')}`)
      } else if(op==='create'||op==='lesson'){
        let r=await api(op==='create'?'create':'class',{...payload(),name:by('tmTitle').value,groups:+by('tmGroups')?.value})
        if(op==='create')current={id:r.id,rev:1,object:S}
      } else if(op==='assign'){
        if(!p||!confirm('将当前工作区完整复制到「'+p.name+'」并设为该组的新案例？原案例仍在历史中，组员可查看所有版本。请确保均已脱敏。'))return
        await api('assign',{...payload(),id,rev:p.rev})
      } else if(op==='read')return await read(id,rev)
      else if(op==='history')return await historyView(id)
      else if(op==='grant'){
        await api(op,{id,name:by('tmWho').value,role:by('tmRole').value})
        await refresh();return await historyView(id)
      } else if(op==='write'||op==='submit'){
        if(!p||!current||current.id!==id||current.object!==S)throw Error('请先打开对应项目')
        if(!confirm((op==='submit'?'提交将锁定全组成果。':'')+'将当前完整工作区写入「'+p.name+'」，所有项目成员均可访问。确认已脱敏并保存？'))return
        let r=await api('write',{...payload(),id,rev:current.rev,submit:op==='submit'})
        current.rev=r.rev
        toast('已保存 V'+r.rev)
      } else if(op==='join')return modal('加入小组','<label>专属组码<input id=tmCode value="'+E(joinCode())+'"></label>'+action('确认加入','enter','','primary'))
      else if(op==='enter'){
        await api('join',{code:by('tmCode').value});history.replaceState(null,'','/')
      } else if(op==='invite'){
        const url=location.origin+'/#join='+p.invite
        modal('小组专属邀请 · '+p.name,'<h3>'+E(p.invite)+'</h3><div id=tmQR></div><input readonly value="'+E(url)+'"><p>组码可授予编辑权，仅单独交给对应组员。其他设备请通过可信内网的服务 IP 打开邀请页。本机回环地址仅能在此电脑上使用。</p>')
        let r=await api('qr',{id,base:location.origin})
        if(!by('tmQR'))return
        let pixels=r.matrix.flatMap((a,y)=>a.map((v,x)=>v?'M'+x+' '+y+'h1v1h-1z':'')).join(''),size=r.matrix.length+8
        by('tmQR').innerHTML=`<svg width="230" height="230" viewBox="-4 -4 ${size} ${size}" style="background:white" shape-rendering="crispEdges"><path d="${pixels}" fill="black"/></svg>`
        return
      } else if(op==='timer')return modal('共创计时','<label>分钟（1 至 480）<input id=tmMin type=number min=1 max=480 value=30></label><p>开启新一轮共创，将保留各组版本并解除提交锁定。</p>'+action('开始共创','start',id,'primary'))
      else if(['start','show','end'].includes(op)){
        if(op!=='start'&&!confirm('将停止全组编辑并结束计时，确认切换阶段？'))return
        await api('phase',{room:id,phase:{start:'共创',show:'展示',end:'结束'}[op],minutes:+by('tmMin')?.value})
      } else if(op==='return')await api('return',{id})
      else if(op==='summary'){
        const rows=projects.filter(a=>a.room===id).reverse().map(a=>[a.name,a.members-1,a.rev,a.submitted?'已提交':'未提交',a.stats.tasks,a.stats.confirmed,a.stats.hc,a.stats.p,a.stats.release,(100*a.stats.release/a.stats.hc).toFixed(2),a.stats.agents,a.stats.boards,a.stats.risks])
        return download('课堂汇总.csv','\ufeff小组,成员,版本,状态,任务数,已确认任务,编制,推进强度%,释放FTE,释放率%,推荐智能体,已用底板,风险覆盖数\r\n'+rows.map(v=>v.join(',')).join('\r\n'))
      }
      $('dialog').close()
      await refresh()
    }catch(e){toast(e.message||'操作失败')}finally{busy=false}
  }
  return {page,run}
})()
function teamPage(){return window.LegoTeam.page()}
