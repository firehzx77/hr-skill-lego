"""Build a portable distribution from an explicit allowlist. No local databases."""
from pathlib import Path
import zipfile,os
os.chdir(Path(__file__).resolve().parents[1])
paths=['使用说明.md','专用协作说明.md','启动协作版.cmd','server.py','scripts/build_singlefile.py','scripts/package.py','seed.txt',
       'dist/技能乐高_V2.0.html','dist/技能乐高_V2.0_AI增强版.html','dist/教学案例_管理层简报.pptx','dist/技能乐高_离线版.html']
paths+=['src/'+n+'.'+ext for ext,names in [
 ('js','agents app deliver future hub import lab model reports skills team value'),
 ('css','agents future hub lab reports style team'),('html','index')] for n in names.split()]
paths+=['tests/'+n+'.py' for n in ('test_v2','test_server','test_workflows','test_release','verify_spec')]
name=Path('dist/技能乐高_V2.0_完整包.zip')
with zipfile.ZipFile(name,'w',zipfile.ZIP_DEFLATED) as z:
 for path in paths:
  z.write(path,'技能乐高 V2.0/'+path)
with zipfile.ZipFile(name) as z:
 assert z.testzip() is None
 assert len(z.namelist())==len(paths)
 print(name,len(paths),name.stat().st_size)
