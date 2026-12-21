"""Build the standalone versions without network or package dependencies."""
from pathlib import Path
import argparse,re,json,os
parser=argparse.ArgumentParser(description=__doc__)
edition=parser.add_mutually_exclusive_group()
edition.add_argument('--deepseek',action='store_true',help='Build the V2.1 DeepSeek edition')
edition.add_argument('--studio',action='store_true',help='Build the V2.2 agent studio edition')
args=parser.parse_args()
os.chdir(Path(__file__).resolve().parents[1])
s=Path('seed.txt').read_text('utf8').split('7.1 主示范组织')[-1]
roles={}
for i,n,h,t,a,w,b,l,k,g,c in re.findall(r'r(\d\d)(.*?)(\d)t(\d\d)(.*?)0\.(\d\d)(\d\d)(是|否)(.*?), (SLA监测|.{4})(.*?)(?=r\d\d|7\.2)',s):
    roles.setdefault(i,dict(n=n[:-len(str(int(i)))],h=int(h),f=int(i),d='HR 中心',tasks=[]))['tasks'].append(dict(id='t'+t,n=a,w=int(w),b=int(b),l=l=='是',k=[k,g],c=c.strip()))
assert len(roles)==10 and all(sum(t['w'] for t in r['tasks'])==100 for r in roles.values())
boards=[dict(id=i,n=n,h=int(h),k=re.findall("'([^']+)'",k)) for i,n,h,k in re.findall(r'(bp\d+) · (.*?)：target_hc: (\d).*?推荐技能 \[(.*?)\]',s)]
assert len(boards)==3
def read(n):return Path('src',n).read_text('utf8')
base=dict(roles=list(roles.values()),boards=boards,p=40,lock=True,loss=False,log=[],project="华耀智造集团",version=2)
js='const demo='+json.dumps(base,ensure_ascii=False).replace('<','\\u003c')+';\n'
modules='import app model hub skills value deliver lab team reports agents future'.split()
deepseek=args.deepseek or args.studio
if deepseek: modules.append('deepseek')
if args.studio: modules.extend(['duties','duty_trial'])
js+='\n;\n'.join(read(m+'.js') for m in modules)+'\n;boot();'
css='\n'.join(read(m+'.css') for m in ['style','hub','lab','team','reports','agents','future'])
if args.studio:
    js=js.replace('启动DeepSeek版.cmd','启动智能体版.cmd')
assert '</script' not in js.lower()
Path('dist').mkdir(exist_ok=True)
if args.studio:
    editions=[(False,'技能乐高_V2.2_智能体版')]
elif args.deepseek:
    editions=[(False,'技能乐高_V2.1_DeepSeek')]
else:
    editions=[(False,'技能乐高_V2.0'),(True,'技能乐高_V2.0_AI增强版')]
for ai,name in editions:
    html=read('index.html').replace('/*css*/',css)
    if deepseek:
        html=html.replace("connect-src 'none'","connect-src https://api.deepseek.com")
        version,title=('2.2','智能体版') if args.studio else ('2.1','DeepSeek')
        html=html.replace('技能乐高 2.0',f'技能乐高 {version} · {title}').replace('<small>2.0</small>',f'<small>{version}</small>')
        html=html.replace('<small id=env></small>','<button id=env class=dsLink onclick="DeepSeek.settings()"></button>')
        extra=['deepseek']+(['duties','duty_trial'] if args.studio else [])
        html=html.replace('</style>','\n'.join(read(m+'.css') for m in extra)+'</style>')
        js='window.DS_PROXY=false;window.DS_ENV=false;\n'+js
    if ai: html=html.replace("connect-src 'none'","connect-src https:")
    dest=Path('dist',name+'.html')
    dest.write_text(html.replace('/*js*/',f'window.AI_ENABLED={str(ai).lower()};\n'+js),'utf8')
    print(dest, dest.stat().st_size)
