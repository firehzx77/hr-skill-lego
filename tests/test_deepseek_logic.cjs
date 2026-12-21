// Offline checks on the bundled JS. A minimal form adapter replaces browser events.
// No browser, disk writes, HTTP server or external requests required.
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const html=readFileSync(join(__dirname,'../dist/技能乐高_V2.1_DeepSeek.html'),'utf8')
const source=html.split('<script>')[1].split('</script>')[0]
assert.match(source,/;boot\(\);$/)
new vm.Script(source)
const nodes=new Map()
const node=k=>{
  if(!nodes.has(k))nodes.set(k,{isConnected:true,checked:false,value:'',scrollIntoView(){},
    closest(){return {querySelector(){return {}}}}})
  return nodes.get(k)
}
const ctx=vm.createContext({
  structuredClone,crypto,AbortController,setTimeout,clearTimeout,TextEncoder,TextDecoder,
  document:{querySelector:node}, location:{protocol:'file:',hash:''},
  modalTest:(name,markup)=>{
    nodes.clear()
    node('dialog').open=true
    node('#dsModel').value='deepseek-flash'
    for(const [_,tag,id,attributes] of markup.matchAll(/<(input|textarea)\b[^>]*?\bid=(ds\w+)([^>]*)>/g)){
      const el=node('#'+id)
      el.checked=/\bchecked\b/.test(attributes)
      el.value=attributes.match(/\bvalue="([^"]*)"/)?.[1]||''
    }
    for(const [_,id,body] of markup.matchAll(/<textarea[^>]*?id=(dsPayload\d+)>([^<]*)<\/textarea>/g)){
      node('#'+id).value=body
    }
  }
})
const run=code=>vm.runInContext(code,ctx)
run('window=globalThis')
run(source.slice(0,-8)+'\nmodal=modalTest;')
const input='岗位名称：人事专员；职责：汇总台账\n===\n岗位名称：培训专员\n统计报名'
const open=async()=>{
  run('imports()')
  node('#files').files=[]
  node('#paste').value=input
  await node('#dsPreview').onclick()
  assert.equal(node('#dsTitle0').value,'人事专员')
  assert.ok(node('#dsPayload0').value.includes('汇总台账'))
  node('#dsConsent').checked=true
  node('#dsNone').onclick()
  assert.equal(node('#dsConsent').checked,false)
  assert.ok(node('#dsSummary0').innerHTML.includes('不发送'))
  node('#dsAll').onclick()
  assert.ok(node('#dsSummary1').innerHTML.includes('已选'))
  node('#dsKey').value='dummy'
  node('#dsConsent').checked=true
}
const flush=()=>new Promise(resolve=>setImmediate(resolve))
async function tests(){
  let count=0
  const before=run('JSON.stringify(S)')
  await open()
  ctx.fetch=async()=>{count++;return {status:402,ok:false}}
  node('#dsRun').onclick()
  await flush()
  assert.equal(count,1)
  assert.equal(typeof node('#dsRetry').onclick,'function')
  assert.equal(run('JSON.stringify(S)'),before)
  console.log('Batch controls, inline title, abort on HTTP 402 PASS')
  await open()
  ctx.fetch=(_,opts)=>new Promise((resolve,reject)=>{
    count++
    opts.signal.addEventListener('abort',()=>reject(Error('stopped')))
  })
  node('#dsRun').onclick()
  node('#dsStop').onclick()
  await flush()
  assert.equal(count,2)
  assert.equal(typeof node('#dsFallback').onclick,'function')
  assert.equal(run('JSON.stringify(S)'),before)
  console.log('In-flight cancellation, no next request or edits PASS')
  await open()
  node('#dsUse1').checked=false
  let request
  ctx.fetch=async(url,opts)=>{
    request={url,body:JSON.parse(opts.body)}
    return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({
      mission:'资料管理',tasks:[{n:'整理台账',w:100,l:false,k:['核验'],c:'清洗',input:'清单',output:'台账',
        knowledge:'统计口径',checkpoint:'核验',evidence:'汇总台账',reason:'可核验',axes:[5,1,1,1,1,1]}]
    })}}]})}
  }
  run('S.weights=[100,0,0,0,0,0]')
  node('#dsRun').onclick()
  await flush()
  assert.equal(request.url,'https://api.deepseek.com/chat/completions')
  assert.ok(!JSON.stringify(request).includes('统计报名'))
  assert.equal(node('#dsAccept0').checked,true)
  assert.equal(node('#dsCommit').disabled,false)
  run('change=(n,f)=>f();toast=()=>{};calculate()')
  node('#dsCommit').onclick()
  assert.equal(run('valid(S)&&S.roles.length===1&&S.roles[0].tasks[0].b===20'),true)
  assert.ok(!run('JSON.stringify(S)').includes('dummy'))
  console.log('Role selection, verified evidence, default weights on replacement PASS')
}
tests().catch(e=>{console.error(e);process.exitCode=1})
