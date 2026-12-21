let selectedSkill='',personIndex=0,skillOffset=0,roleOffset=0,skillFilter=''
function skillBank(){
 const names=uniq([...skills(T),...S.boards.flatMap(b=>b.k),...(S.lex||[]).map(p=>p.n),...(S.people||[]).flatMap(p=>Object.keys(p.levels))])
 const lookup=new Map(names.map(k=>[k,[]]))
 for(let t of T)for(let k of new Set(t.k))lookup.get(k).push(t)
 return names.map(n=>{
  const a=lookup.get(n),meta=S.lex?.find(x=>x.n===n),level=meta?.level??3
  const roles=uniq(a.map(t=>t.i)),jobs=S.boards.filter(b=>b.k.includes(n))
  const supply=(S.people||[]).filter(p=>p.levels[n]>=level).length
  const need=meta?.need??sum(jobs,'h')
  return {n,desc:meta?.desc||'',a,roles,level,supply,need,deficit:Math.max(0,need-supply),jobs}
 }).sort((x,y)=>y.roles.length-x.roles.length||y.a.length-x.a.length)
}
function skillPage(){
 const bank=skillBank(),x=bank.find(t=>t.n===selectedSkill)||bank[0]
 const reuse=bank.filter(t=>t.roles.length>1), scarce=bank.filter(t=>t.deficit>0),people=(S.people||[]).length
 if(!x)return btn('新建技能','skillEdit(-1)')
 let idx=bank.indexOf(x),counts=new Map()
 for(let t of x.a)for(let k of t.k)if(k!==x.n)counts.set(k,(counts.get(k)||0)+1)
 return `<div class=vSplit><section>${bar('技能关系 · '+bank.length+' 项',btn('新增技能','skillEdit(-1)'))}
 <select aria-label="选择技能" onchange="selectedSkill=this.value;render()">${options(bank.map(t=>[t.n,t.n]),x.n)}</select> ${btn('定义与等级','skillEdit('+idx+')')}
 <p>${E(x.desc||'从任务、目标岗位和已登记档案提取。可编辑定义与等级标准。')}</p>
 <div class=vNetwork><div>${x.roles.map(i=>'<b>'+E(S.roles[i].n)+'</b>').join('')||'无关联岗位'}</div><strong>${E(x.n)}</strong><div>${x.a.map(t=>btn(t.n,'labEdit('+t.j+')')).join('')||'暂无关联任务'}</div></div>
 <p>常一起使用　${Array.from(counts,([n,c])=>btn(n+' ×'+c,'pickSkill('+bank.findIndex(k=>k.n===n)+')')).join(' ')||'暂无'}</p>
 <small>目标角色 · ${E(x.jobs.map(b=>b.n).join('、')||'暂无')}</small></section>
 <section>${bar('供需预测',btn('维护人才档案','go(8)'))}
 <p>跨岗复用 <em>${reuse.length}</em> 项 · 已评估 <em>${people}</em> 人</p>
 <p class=vNote>按目标岗位编制估算技能需求，可手动调整。只有达到要求等级的已登记人员计入供给。档案不全时，未覆盖数量仅供补录参考。</p>
 ${scarce.sort((a,b)=>b.deficit-a.deficit).slice(0,6).map(t=>progressV(t.n+' · L'+t.level,Math.min(t.supply/t.need,1),t.supply+' / '+t.need+' 人','#f4b994')).join('')||'已登记人员覆盖当前技能目标。'}
 <small>等级 1 了解 · 2 在指导下执行 · 3 独立完成 · 4 指导他人 · 5 制定标准</small></section></div>
 <section>${bar('技能词典与岗位热力图')}<p class=vNote>深浅表示各岗位使用该技能的任务数量。选择技能名可查看它关联的岗位与任务。</p>
 <input type=search placeholder="筛选技能" value="${E(skillFilter)}" oninput="filterSkills(this.value)">
 <div id=skillMatrix>${matrixV(bank)}</div></section>`
}
function matrixV(bank){
 const found=bank.map((t,i)=>({t,i})).filter(x=>x.t.n.toLowerCase().includes(skillFilter))
 if(skillOffset>=found.length)skillOffset=0
 if(roleOffset>=S.roles.length)roleOffset=0
 const roles=S.roles.slice(roleOffset,roleOffset+20)
 const actions=(key,start,total,limit,label)=>total<=limit?'':[
  start?btn('上一组'+label,'shiftMatrix('+key+','+(start-limit)+')'):'',
  '<small>'+label+' '+(start+1)+'–'+Math.min(start+limit,total)+' / '+total+'</small>',
  start+limit<total?btn('下一组'+label,'shiftMatrix('+key+','+(start+limit)+')'):''
 ].join('')
 return '<div class=row>'+actions(0,skillOffset,found.length,60,'技能')+actions(1,roleOffset,S.roles.length,20,'岗位')+'</div>'+
 tableV(['技能','要求','现有 / 需求','复用岗位',...roles.map(r=>r.n)],found.slice(skillOffset,skillOffset+60).map(({t,i})=>{
 const map=Map.groupBy(t.a,a=>a.i)
 return [btn(t.n,'pickSkill('+i+')'),'L'+t.level,t.supply+' / '+t.need,t.roles.length,...roles.map((r,j)=>{let n=map.get(j+roleOffset)?.length||0;return n?'<div class="heat" style="background:rgba(100,223,190,'+Math.min(.8,.1+.15*n)+')">'+n+'</div>':'·'})]}))
}
function shiftMatrix(key,offset){
 if(key)roleOffset=offset
 else skillOffset=offset
 $('#skillMatrix').innerHTML=matrixV(skillBank())
}
function pickSkill(i){selectedSkill=skillBank()[i].n;go(7)}
function filterSkills(s){skillFilter=s.trim().toLowerCase();shiftMatrix(0,0)}
function skillEdit(i){
 let x=skillBank()[i]||{n:'',desc:'',level:3,need:1}
 vForm('技能标准',field('技能名','kn',x.n).replace('required',i>=0?'readonly':'required')+txtIn('定义与验收依据','kd',x.desc)+numIn('要求等级','kl',x.level,1,5,1)+numIn('目标人数（手动指定）','kq',x.need,0,999999,1),()=>{
 let n=val('kn')
 if(!n||i<0&&skillBank().some(t=>t.n===n))return toast('技能名称为空或重复')
 change('技能标准 '+n,()=>{selectedSkill=n;S.lex=[...(S.lex||[]).filter(t=>t.n!==n),{n,desc:val('kd'),level:+val('kl'),need:+val('kq')}]})
 })
}
function compareSkills(p,b){
 let keys=uniq([...b.k,...skills(assigned(b))])
 let items=keys.map(k=>{
  let need=S.lex?.find(t=>t.n===k)?.level??3,have=Object.hasOwn(p.levels,k)?p.levels[k]:null
  return {k,need,have,gap:have==null?null:Math.max(0,need-have)}
 })
 let known=items.filter(x=>x.have!=null)
 return {items,known,score:known.length?Math.round(100*known.reduce((v,x)=>v+Math.min(x.have,x.need),0)/sum(known,'need'))+'%':'待评估'}
}
function personBoard(p){return S.boards.find(b=>b.id===p.target)||S.boards[0]}
function development(p,b){
 let {items}=compareSkills(p,b),need=items.filter(t=>t.gap>0).sort((x,y)=>y.gap-x.gap).map(t=>t.k),missing=items.filter(t=>t.have==null).map(t=>t.k)
 const target=need.slice(0,3).join('、')||b.n+' 核心任务'
 return [`30 天 · ${missing.length?'补评 '+missing.join('、')+'。':''}与导师确认 ${target} 的基线，为每项收集 2 个工作样本。`,
 `60 天 · 跟岗演练「${assigned(b)[0]?.n||target}」，在指导下完成 3 次，逐次记录错误与复核耗时。`,
 `90 天 · 提交 2 份独立作业，按目标等级复评 ${target}，由本人和主管签认后更新档案。`]
}
function peoplePage(){
 const list=S.people||[],p=list[personIndex]||list[personIndex=0]
 let head=`<section>${bar('个人技能档案 · '+list.length+' 人',btn('批量导入','peopleImport()')+btn('＋ 登记档案','personEdit(-1)','primary'))}
 <p class=vNote>建议使用员工代号。档案用于本人和导师共同规划学习，不自动决定录用、调岗或绩效。</p>`
 if(!p)return head+`<h3>从一项技能开始</h3><p>填写当前岗位、技能等级和评价依据，选择目标岗位，即可生成差距表及 30 / 60 / 90 天学习计划。</p>${btn('试用虚拟学员','samplePerson()')}</section>`
 const b=personBoard(p),m=compareSkills(p,b)
 return head+`<div class=row><select aria-label="选择档案" onchange="personIndex=+this.value;render()">${options(list.map((x,i)=>[i,x.n+' · '+x.role]),personIndex)}</select> → <select aria-label="目标角色" onchange="change('调整目标角色',()=>S.people[personIndex].target=this.value)">${options(S.boards.map(b=>[b.id,b.n]),b.id)}</select>${btn('更新等级','personEdit(personIndex)')}${btn('删除',"removeRow('people',personIndex)")}</div><small>评价依据 · ${E(p.evidence||'未填写')}</small></section>
 <div class=vSplit><section><h3>技能差距</h3><p>已评 ${m.known.length} / ${m.items.length} 项 · 已评部分达成率 <em>${m.score}</em></p>
 ${talentRadar(m.items)}${tableV(['技能','现有','目标','待提升'],m.items.map(x=>[E(x.k),x.have??'未评',x.need,x.gap??'待确认']))}
 <p>可迁移技能 · ${E(m.items.filter(t=>t.gap===0).map(t=>t.k).join('、')||'待评估')}</p></section>
 <section>${bar('发展路径',btn('下载计划','downloadLearning()'))}
 ${development(p,b).map(n=>'<p>'+E(n)+'</p>').join('')}
 <h3>其他角色对照</h3>${S.boards.map(q=>{let m=compareSkills(p,q);return progressV(q.n,parseInt(m.score)/100||0,m.score+' · 已评 '+m.known.length+'/'+m.items.length)}).join('')}</section></div>`
}
function talentRadar(items){
 let a=items.filter(t=>t.have!=null).slice(0,8)
 if(a.length<3)return '<small>完成至少三项评估后显示雷达图。</small>'
 function pt(i,v){let t=i*Math.PI*2/a.length;return [180+Math.sin(t)*v,120-Math.cos(t)*v]}
 function poly(fn,c){return '<polygon points="'+a.map((x,i)=>pt(i,fn(x)).join(',')).join(' ')+'" stroke="'+c+'" stroke-width="1.4" fill="'+c+'" fill-opacity=".12"/>'}
 return '<svg viewBox="0 0 360 245" style="max-height:270px;width:100%">'+poly(()=>84,'#759293')+poly(t=>16.8*t.need,'#f4b994')+poly(t=>16.8*t.have,'#64dfbe')+a.map((x,i)=>{let [u,v]=pt(i,105);return `<text x="${u}" y="${v}" text-anchor="middle" font-size="11" fill="#ddedee">${E(x.k.slice(0,10))}</text>`}).join('')+'</svg><small>青色为现有，橙色为目标 · 最多展示前八项已评技能</small>'
}
function downloadLearning(){
 let p=S.people[personIndex],b=personBoard(p)
 download('学习路径.md',['# '+p.n+' → '+b.n,...compareSkills(p,b).items.map(x=>x.k+'  当前 '+(x.have??'待评')+' → 目标 '+x.need),...development(p,b)].join('\n\n'))
}
function samplePerson(){change('新增虚拟档案',()=>{personIndex=(S.people??=[]).length;S.people.push({n:'演示学员 '+(personIndex+1),role:S.roles[0].n,target:S.boards[0].id,evidence:'虚拟样例，请替换',levels:Object.fromEntries(S.boards[0].k.map((k,i)=>[k,i%4+1]))})})}
function parseLevels(txt){
 let pairs=txt.split(/[\n,，;；]+/).filter(x=>x.trim()).map(x=>x.trim().split(/[:：]/).map(s=>s.trim()))
 if(!pairs.length||pairs.some(x=>x.length!==2||!x[0]||!/^[0-5]$/.test(x[1])))throw Error('请按“技能名:等级”录入，等级为 0–5 的整数')
 return Object.fromEntries(pairs.map(([n,v])=>[n,+v]))
}
function personEdit(i){
 let p=S.people?.[i]||{n:'',role:'',levels:{},target:S.boards[0].id}
 vForm('技能评价记录',field('员工代号','pid',p.n)+field('当前岗位','pr',p.role)+'<label>目标岗位<select id=pb>'+options(S.boards.map(b=>[b.id,b.n]),p.target)+'</select></label>'+txtIn('技能与等级（每行一项，如 结构化写作:3）','pl',Object.entries(p.levels).map(v=>v.join(':')).join('\n'))+btn('加入目标技能名称','suggestKeys()')+txtIn('评价依据或日期','pe',p.evidence),()=>{
 try{
 let n=val('pid'),levels=parseLevels(val('pl'))
 if(!n||!val('pr')||S.people?.some((p,j)=>p.n===n&&i!==j))return toast('代号重复或岗位为空')
 change('维护技能档案',()=>{personIndex=i<0?(S.people??=[]).length:i;S.people[personIndex]={n,role:val('pr'),target:val('pb'),evidence:val('pe'),levels}})
 }catch(e){toast(e.message)}
 })
}
function suggestKeys(){
 let b=S.boards.find(b=>b.id===val('pb'))
 let a=val('pl').split('\n'),keys=a.map(l=>l.split(/[:：]/)[0])
 $('#pl').value=[...a,...uniq([...b.k,...skills(assigned(b))]).filter(k=>!keys.includes(k)).map(k=>k+':')].filter(Boolean).join('\n')
 toast('请填写等级，未评的项目请删掉整行')
}
function peopleImport(){
 vForm('批量登记技能',`<p>选择 UTF-8 CSV 或粘贴表格。列顺序为员工代号、当前岗位、目标岗位、技能等级、依据。重复代号不会覆盖。</p><input type=file id=pf accept=".csv">${txtIn('粘贴 CSV','personCsv')}${btn('下载示例',"download('技能档案.csv','\\ufeff员工代号,当前岗位,目标岗位,技能等级,依据\\r\\nHR001,招聘专员,HR 前线部署工程师（FDE）,流程编排:2；技能图谱:3,导师确认')")}`,async()=>{
 try{
 let f=$('#pf').files[0]
 if(f?.size>5242880)throw Error('文件过大')
 let rows=csv(f?await f.text():val('personCsv'))
 if(rows[0]?.[0]==='员工代号')rows.shift()
 let ids=new Set((S.people||[]).map(p=>p.n))
 let data=rows.map(([n,role,target,levels,evidence=''])=>{
 if(!n||!role||ids.has(n)||!levels)throw Error('代号重复或缺少必填项')
 let job=target?S.boards.find(b=>b.n===target):S.boards[0]
 if(!job)throw Error('目标岗位不存在 · '+target)
 ids.add(n);return {n,role,target:job.id,levels:parseLevels(levels),evidence}})
 if(!data.length)throw Error('没有档案')
 change('批量导入技能',()=>{personIndex=(S.people??=[]).length;S.people.push(...data);tab=8})
 }catch(e){toast(e.message)}
 })
}
