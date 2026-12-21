function imports(){
if(window.DeepSeek)return DeepSeek.imports()
modal('批量导入 · 恢复快照','<p>导入在本机处理，原文随快照保存，请先脱敏。每次最多 50 份，每份不超过 5 MB（单独快照 32 MB）。快照请单独导入。</p><label id=drop>拖放或点击选择 CSV / XLSX / DOCX / TXT / MD / JSON<input type=file multiple id=files></label><textarea id=paste placeholder="岗位名称：招聘专员&#10;编制：3&#10;负责简历初筛、面试安排及候选人沟通。&#10;===&#10;下一份 JD"></textarea><small>表格首行请包含岗位名称、编制、部门、岗位职责。缺失编制按 1 人估算，请点击岗位名或积木校准。</small><p><label><input type=checkbox id=append>追加到当前组织（不勾选将替换当前工作区）</label></p>'+btn('开始离线拆解','processFiles()','primary')+btn('下载表格模板',"download('岗位模板.csv','\\ufeff岗位名称,编制,部门,职能,岗位职责\\r\\n招聘专员,3,人才中心,招聘,简历初筛；面试安排；候选人沟通')"))
$('#drop').ondragover=e=>e.preventDefault();$('#drop').ondrop=e=>{e.preventDefault();$('#files').files=e.dataTransfer.files}
}
function csv(s){
let a=[],r=[],q=false,v=''
for(let i=0;i<=s.length;i++){let c=s[i]??'\n'
if(c=='"'){if(q&&s[i+1]=='"'){v+=c;i++}else q=!q}
else if(!q&&[',','\n','\r'].includes(c)){r.push(v.trim());v='';if(c!=','){if(r.some(Boolean))a.push(r);r=[]}}
else v+=c}
return a}
async function office(buf,word){
let d=new DataView(buf),u=i=>d.getUint16(i,true),l=i=>d.getUint32(i,true),decode=a=>new TextDecoder().decode(a),p=d.byteLength-22
while(p>=0&&l(p)!=0x06054b50)p--
if(p<0)throw Error('请另存为标准 Office 文件')
let count=u(p+10),files=new Map(),total=0;p=l(p+16)
for(let i=0;i<count;i++){
let n=u(p+28),name=decode(buf.slice(p+46,p+46+n)),off=l(p+42)
files.set(name,[off+30+u(off+26)+u(off+28),l(p+20),u(p+10)]);p+=46+n+u(p+30)+u(p+32)}
async function xml(name){
let [start,len,method]=files.get(name),data=buf.slice(start,start+len)
if(method){let stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')),chunks=[]
for await(let part of stream){total+=part.length;if(total>24000000)throw Error('解压内容过大');chunks.push(part)}
data=await new Blob(chunks).arrayBuffer()}
return new DOMParser().parseFromString(decode(data),'application/xml')}
const all=(e,k)=>Array.from(e.getElementsByTagNameNS('*',k))
if(word)return all(await xml('word/document.xml'),'p').map(p=>all(p,'*').map(t=>t.localName==='t'?t.textContent:['br','cr'].includes(t.localName)?'\n':'').join('')).join('\n')
let key='xl/sharedStrings.xml',ss=files.has(key)?all(await xml(key),'si').map(e=>e.textContent):[]
return all(await xml('xl/worksheets/sheet1.xml'),'row').map(r=>{let a=[];for(let c of all(r,'c')){
let j=0;for(let x of c.getAttribute('r').replace(/\d/g,''))j=j*26+x.charCodeAt(0)-64
if(j<1||j>16384)continue
let v=all(c,'v')[0]?.textContent;a[j-1]=c.getAttribute('t')=='s'?ss[v]:v??c.textContent}return a})
}
function roleHeader(n,h,d,f,s){
return {source:s,n:n.trim()||'未命名岗位',h:/^[1-9]\d{0,5}$/.test(h)?+h:1,d:d||'导入组织',f:Number(f)>=1&&Number(f)<=10&&Number.isInteger(+f)?+f:Math.max(0,names.findIndex(k=>(f||n).includes(k)))}
}
function parseJD(n,h,d,f,s){
let a=s.replace(/(?:^|\s)(?:[一二三四五六七八九十\d]+[、.．]|[（(]\d+[）)])/g,'\n').split(/[\n；;。]+/).map(x=>x.replace(/^[#*\s\-]+|^(岗位职责|工作内容|主要职责)[:：]?/g,'').trim()).filter(x=>x.length>=2&&!/领导交办|^任职要求/.test(x))
if(a.length<3)a=a.flatMap(x=>x.split(/[，,、]/)).filter(x=>x.trim().length>=2)
if(!a.length)throw Error('未识别到职责，请补充正文')
if(a.length>8)a.splice(7,a.length,a.slice(7).join('；'))
let w=a.map(x=>Number(x.match(/(\d+)%/)?.[1])||0),base=a.map(x=>/核心|主导|主要/.test(x)?1.25:/协助|兼任/.test(x)?.7:1),rest=100-w.reduce((x,y)=>x+y,0),den=base.reduce((v,x,i)=>v+(w[i]?0:x),0)
if(rest<0||rest===0&&den||!den&&rest)w=base.map(x=>100*x/base.reduce((v,b)=>v+b,0))
w=w.map((x,i)=>Math.max(1,Math.round(x||base[i]*rest/den)));let max=w.indexOf(Math.max(...w));w[max]+=100-w.reduce((v,x)=>v+x,0)
return {...roleHeader(n,h,d,f,s),origin:'规则推算',tasks:a.map((n,i)=>{
let b=Math.min(95,50+15*(n.match(/汇总|统计|报表|台账|录入|核验|初筛|约面|日程|提醒|督办|催办|答疑|咨询|证明|派发|清洗|归类|纪要|摘要|监测|考勤|档案|报名|签到|问卷|标签|预检|续签|开具/g)||[]).length)
if(/撰写|编写|起草|脚本|大纲|方案|测算|对标|模拟|分析|建模|假设|梳理|设计|调研|盘点|报告|计划|优化/.test(n))b=Math.max(55,Math.min(76,b))
if(/谈判|博弈|裁决|仲裁|挽留|安抚|促动|共创|决策|拍板|辅导|带教|深谈|申诉|冲突|高层|变革|买单|信任|沟通协调/.test(n))b=Math.max(12,b-30)
let l=/薪资|薪酬核算|发薪|个税|社保|公积金|劳动争议|仲裁|违纪|裁员|解除|PIP|申诉|敏感|谈薪|Offer|高管|合规|审计|法律/i.test(n)
let g=[[/争议|仲裁|合规|申诉/,30],[/简历|约面|初筛/,6],[/面试|评估/,9],[/薪资|政策|考勤|答疑/,31],[/纪要|摘要/,8],[/台账|报表|统计|清洗/,1],[/培训|课程/,18],[/关怀|安抚/,14],[/谈判|沟通/,10],[/调研|分析|建模/,48],[/撰写|起草|文档/,2],[/档案|流程|入职|续签/,11],[/决策|战略/,5]].find(([r])=>r.test(n)),t=g&&demo.roles.flatMap(r=>r.tasks)[g[1]-1]
return {id:uid(),n,w:w[i],l,b,c:t?.c||'综合运营支持',k:t?.k||['流程编排','运营执行']}})}
}
function extract(s,name,parse=parseJD){
if(typeof s=='string')return s.split(parse===roleHeader?/^[ \t]*(?:===+|---+)[ \t]*$/gm:/(?:===+|---+)/).filter(x=>x.trim()).map(x=>{
 const header=/^[ \t#]*(岗位名称|职位名称|职位|岗位|HC|编制|招聘人数|所属部门|部门|职能)[：:][ \t]*(.+)$/gmi
 const meta={}
 const body=x.replace(header,(_,k,v)=>{
   const i=v.search(/[，,；; \t]+(?=(?:工作内容|主要职责|职责|岗位职责|负责|承担|主导))/)
   meta[k.toUpperCase()]=(i<0?v:v.slice(0,i)).trim()
   return i<0?'':v.slice(i+1)
 })
 return parse(meta.岗位名称||meta.职位名称||meta.职位||meta.岗位||name,
   (meta.HC||meta.编制||meta.招聘人数||'').match(/^\d+/)?.[0],meta.所属部门||meta.部门||'',meta.职能||'',body)
})
let head=s.shift()||[],idx=[/^(岗位名称|职位名称|岗位|职位|Role|Title|Position)$/i,/^(编制|人数|HC|编制人数|招聘人数|Headcount)$/i,/^(部门|所属部门|序列|中心|Department|Team)$/i,/^(职能|HR职能|模块|Function)$/i,/^(岗位职责|工作内容|职责描述|JD|Responsibilities|Description)$/i].map(re=>head.findIndex(x=>re.test(x?.trim())))
if(idx[4]<0)throw Error('表格缺少岗位职责列')
return s.filter(r=>r[idx[4]]).map(r=>({...parse(...idx.map(i=>r[i]||'')),...extraColumn(head,r)}))}
function baseValid(s){
let str=x=>typeof x=='string',arr=a=>Array.isArray(a)&&a.every(str),id=x=>str(x)&&!!x,positive=x=>Number.isSafeInteger(x)&&x>0
return Array.isArray(s.roles)&&s.roles.length&&Array.isArray(s.boards)&&s.boards.length&&arr(s.log)&&typeof s.lock=='boolean'&&typeof s.loss=='boolean'&&Number.isInteger(s.p)&&s.p>=0&&s.p<=100&&s.boards.every(b=>id(b.id)&&str(b.n)&&positive(b.h)&&arr(b.k))&&s.roles.every(r=>str(r.n)&&str(r.d)&&names[r.f]&&Number.isInteger(r.f)&&positive(r.h)&&Array.isArray(r.tasks)&&sum(r.tasks,'w')===100&&r.tasks.every(t=>id(t.id)&&str(t.n)&&str(t.c)&&arr(t.k)&&positive(t.w)&&Number.isInteger(t.b)&&t.b>=0&&t.b<=100&&typeof t.l=='boolean'&&[undefined,0,1,2].includes(t.o)&&(!t.a||s.boards.some(b=>b.id===t.a))))}
async function readImport(stage=false){
let files=[...$('#files').files],paste=val('paste'),append=$('#append').checked,roles=[],org=''
if(files.length>50||files.some(f=>f.size>(/\.json$/i.test(f.name)?33554432:5242880)))throw Error('最多 50 份，每份不超过 5 MB（单独快照 32 MB）')
for(let f of files){
let ext=f.name.split('.').pop().toLowerCase(),buf=await f.arrayBuffer(),s
if(ext=='json'){
if(stage)throw Error('项目快照和交换文件仅可在本机打开，请选择「离线导入 / 恢复快照」。')
let obj=JSON.parse(await f.text())
if(obj?.schema==='org-jd.v2'){
 if(files.length!==1||paste)throw Error('交换文件请单独导入')
 roles=hrisImport(obj);org=obj.organization;continue
}
if(!valid(obj)||files.length!=1||paste)throw Error('请单独导入有效快照')
return {snapshot:obj}}
if(['docx','xlsx'].includes(ext))s=await office(buf,ext=='docx')
else if(['csv','txt','md'].includes(ext)){try{s=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch{s=new TextDecoder('gb18030').decode(buf)}if(ext=='csv')s=csv(s)}
else throw Error('请另存为 XLSX、DOCX、CSV 或 TXT')
roles.push(...extract(s,f.name.replace(/\.\w+$/,''),stage?roleHeader:parseJD))}
if(paste)roles.push(...extract(paste,'粘贴岗位',stage?roleHeader:parseJD))
if(roles.length+(append?S.roles.length:0)>1000)throw Error('单项目最多 1000 个岗位，请分批建立项目')
if(!roles.length)throw Error('请选择文件或粘贴岗位职责')
if(!append&&roles.some(r=>!r.n.trim()))throw Error('请检查岗位名称')
return {roles,org,append}
}
function importRoles({roles,org,append},label='导入'){
change(label+' '+roles.length+' 岗',()=>{
 if(!append){S=structuredClone(demo);S.roles=[];S.project=org||'我的组织';S.boards=[{n:'新角色 01',h:1,k:[],id:uid()}]}
 JDlab.focus(S.roles.length)
 S.roles.push(...roles);clean();tab=5
})
toast((T.length>500?'已开启轻量模式。':'')+'导入 '+roles.length+' 个岗位，请核对编制、职责和工时')
}
async function processFiles(){
const input=$('#files')
try{
const data=await readImport()
if(!input.isConnected||!$('dialog').open)return
if(data.snapshot)loadV2(data.snapshot)
else importRoles(data)
}catch(e){toast(e.message.includes('undefined')?'文件格式异常，请另存为标准文件':e.message);let p=document.createElement('p');p.textContent=$('aside').textContent;$('#box').append(p)}}


// Optional portable data contract for HRIS and consulting pipelines.
function exchangeTemplate(){
 const data={schema:'org-jd.v2',organization:'教学组织',roles:[{unit:'总部',department:'招聘部',title:'招聘专员',headcount:2,functionId:2,monthlyCost:15000,mission:'提升候选人体验',sop:'登记需求 → 约面 → 反馈',description:'简历初筛；面试安排；反馈沟通'}]}
 download('HRIS-岗位交换示例.json',JSON.stringify(data,null,2))
}
function hrisExport(){
 const data={schema:'org-jd.v2',organization:S.project||S.roles[0].d,roles:S.roles.map((r,i)=>({
  unit:r.unit||'',department:r.d,title:r.n,headcount:r.h,functionId:r.f,monthlyCost:r.salary||0,mission:r.mission||'',sop:r.sop||'',
  description:r.source||r.tasks.map(t=>t.n).join('\n'),
  breakdown:T.filter(t=>t.i===i).map(t=>({task:t.n,sharePercent:t.w,skills:t.k,review:t.checkpoint||'',execution:stageNames[t.st],keptFTE:+fmt(t.y),releasedFTE:+fmt(t.x)}))
 }))}
 download('HRIS-岗位与任务.json',JSON.stringify(data,null,2))
}
function hrisImport(doc){
 if(typeof doc.organization!=='string'||!doc.organization.trim()||!Array.isArray(doc.roles)||doc.roles.length<1||doc.roles.length>1000)throw Error('请按模板填写组织和 1–1000 个岗位')
 return doc.roles.map((r,i)=>{
  if(!r||!['title','department','description'].every(k=>typeof r[k]==='string'&&r[k].trim())||
    !['unit','mission','sop'].every(k=>r[k]===undefined||typeof r[k]==='string')||
    !Number.isInteger(r.headcount)||r.headcount<1||r.headcount>999999||!Number.isInteger(r.functionId??0)||(r.functionId??0)<0||r.functionId>10||
    !Number.isFinite(r.monthlyCost??0)||r.monthlyCost<0||r.monthlyCost>1e10)throw Error('请检查第 '+(i+1)+' 个岗位的部门、职责、人数与成本')
  return {...parseJD(r.title,String(r.headcount),r.department,String(r.functionId||0),r.description),f:r.functionId||0,unit:r.unit||'',salary:r.monthlyCost||0,mission:r.mission||'',sop:r.sop||''}
 })
}
