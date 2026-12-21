from pathlib import Path
p=Path('src/app.js')
s=p.read_text('utf8').replace('function render(){',"""function render(){
const old=new Map()
if(T?.length<=500&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 for(const el of document.querySelectorAll('.lanes .brick,.grid .brick')){
 const rect=el.getBoundingClientRect()
 if(rect.right>0&&rect.left<innerWidth&&rect.top<innerHeight&&rect.bottom>0)old.set(el.dataset.j,{rect,el})
 }
}""").replace('<div class=brick style=',"""<div class=brick data-j="'+j+'" style=""").replace("if($('.lanes'))$('.lanes').scrollLeft=pos","""if($('.lanes'))$('.lanes').scrollLeft=pos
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
}""")
p.write_text(s,'utf8')
p=Path('tests/verify_spec.py')
s=p.read_text('utf8').replace(" assert not errors,errors",''' p.set_default_timeout(3500)
 p.locator('.lanes .brick button').first.click()
 p.locator('#tw').fill('33')
 p.locator('form button').click()
 assert e('T.some(t=>t.w===33)&&S.roles.every(r=>sum(r.tasks,"w")==100)')
 p.keyboard.press('Control+z')
 assert e('JSON.stringify(S)')==snap
 p.locator('header .primary').click()
 p.locator('#paste').fill('岗位名称：招聘专员\\\\n编制：3\\\\n简历初筛；面试安排；沟通协调\\\\n===\\\\n岗位名称：测试\\\\n<img src=x onerror=alert(1)>；统计台账；材料归档')
 p.locator('dialog .primary').click()
 assert e('S.roles.length===2&&H===4&&!document.querySelector("img")')
 assert not errors,errors''')
p.write_text(s,'utf8')
