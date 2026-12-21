from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.text import WD_ALIGN_PARAGRAPH as Align
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT as Vertical
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.section import WD_SECTION
from PIL import Image
M=Path(__file__).resolve().parent
out=M.parent/'dist'/'技能乐高_V2.0_使用手册.docx'
doc=Document()
doc.core_properties.title='技能乐高 V2.0 使用手册'
doc.core_properties.subject='HR 岗位解构、人机分工与课堂共创'
doc.core_properties.author='技能乐高'
sec=doc.sections[0]
sec.page_width=Inches(8.5);sec.page_height=Inches(11)
sec.left_margin=sec.right_margin=sec.top_margin=sec.bottom_margin=Inches(1)
sec.header_distance=sec.footer_distance=Inches(.48)
def node(n,**args):
 e=OxmlElement('w:'+n)
 for k,v in args.items():e.set(qn('w:'+k),str(v))
 return e
def color(c):return RGBColor.from_string(c)
def st(n,size,bold=False,c='17292C',before=0,after=6,leading=1.1):
 a=doc.styles[n] if n in doc.styles else doc.styles.add_style(n,WD_STYLE_TYPE.PARAGRAPH)
 a.font.name='Times New Roman';a.font.size=Pt(size);a.font.bold=bold;a.font.color.rgb=color(c)
 fonts=a.element.get_or_add_rPr().rFonts
 for k in list(fonts.attrib):
  if 'theme' in k.lower():del fonts.attrib[k]
 fonts.set(qn('w:eastAsia'),'微软雅黑')
 pf=a.paragraph_format
 pf.space_before=Pt(before);pf.space_after=Pt(after);pf.line_spacing=leading if n=='ImageIn' else Pt(round(size*1.48,1))
 for e in a.element.xpath('./w:pPr/w:pBdr'):e.getparent().remove(e)
 for e in a.element.xpath('./w:rPr/w:spacing'):e.getparent().remove(e)
 return a
st('Normal',12)
st('Title',19,True,'000000',0,9)
st('Heading 1',15,True,'000000',0,8)
st('Heading 2',12,True,'000000',9,5)
st('Caption',10,False,'455F63',0,7).font.italic=False
st('Procedure',12)
st('GuideTop',10,True,'17685F',0,0)
st('GuideCol',10.5,False,'20363A',0,0)
st('GuideTableHead',10.5,True,'FFFFFF',0,0)
st('SmallInfo',10.5,False,'42595C',4,5)
st('ImageIn',10,False,'000000',4,4,1.0)
st('Subhead',11,True,'156358',0,5)
for n in ['Title','Heading 1','Heading 2','ImageIn','Subhead']:doc.styles[n].paragraph_format.keep_with_next=True
hdr=sec.header.paragraphs[0];hdr.style='GuideTop'
hdr.add_run('技能乐高 V2.0    组织人机协同设计平台')
hdr.paragraph_format.tab_stops.add_tab_stop(Inches(5.58));hdr.add_run('\t操作手册')
f=sec.footer.paragraphs[0];f.style='GuideTop';f.alignment=Align.CENTER
f._p.append(node('fldSimple',instr='PAGE'))
def rich(par,s):
 for i,txt in enumerate(s.split('**')):
  if not txt:continue
  r=par.add_run(txt)
  if i%2:r.bold=True
 return par
def p(s,style='Normal'):return rich(doc.add_paragraph(style=style),s)
def h(s):return p(s,'Heading 2')
def note(s):return p(s,'SmallInfo')
def page(i,n,sub):
 a=p(n,'Heading 1')
 a.paragraph_format.page_break_before=True
 a._p.insert(1,node('bookmarkStart',id=100+i,name='Guide'+str(i)))
 a._p.append(node('bookmarkEnd',id=100+i))
 p(sub,'Subhead')
def pic(name,caption,height=226,width=468):
 file=M/(name+'.png')
 with Image.open(file) as im:w,h=im.size
 a=doc.add_paragraph(style='ImageIn');a.alignment=Align.CENTER
 el=a.add_run().add_picture(str(file),width=Pt(min(width,height*w/h)))
 el._inline.docPr.set('descr',caption)
 b=p(caption,'Caption');b.alignment=Align.CENTER
def table(rows,units,right=()):
 t=doc.add_table(rows=0,cols=len(units));t.autofit=False
 pr=t._tbl.tblPr
 bounds=node('tblBorders')
 for name in ['top','left','bottom','right','insideH','insideV']:bounds.append(node(name,val='single',sz=4,color='D9D9D9'))
 pr.append(bounds)
 pad=node('tblCellMar')
 for k in ['top','left','bottom','right']:pad.append(node(k,w=82 if k in ['top','bottom'] else 125,type='dxa'))
 pr.append(pad)
 widths=[Pt(466*z/sum(units)) for z in units]
 for c,w in zip(t.columns,widths):c.width=w
 for i,item in enumerate(rows):
  row=t.add_row()
  tr=row._tr.get_or_add_trPr();tr.append(node('cantSplit'))
  if not i:tr.append(node('tblHeader',val='true'))
  for j,(cell,v) in enumerate(zip(row.cells,item)):
   cell.width=widths[j];cell.vertical_alignment=Vertical.CENTER
   cell._tc.get_or_add_tcPr().append(node('shd',fill='244E58' if not i else 'F0F6F6' if not i%2 else 'FFFFFF'))
   a=cell.paragraphs[0];a.style='GuideCol' if i else 'GuideTableHead'
   a.paragraph_format.keep_with_next=i==0
   if j in right:a.alignment=Align.RIGHT
   rich(a,v)
 return t
def steps(*ss):
 numbering=doc.part.numbering_part.element
 i=1+max([int(x.get(qn('w:numId'))) for x in numbering.findall(qn('w:num'))]+[0])
 aid=i+200
 a=node('abstractNum',abstractNumId=aid)
 lvl=node('lvl',ilvl=0)
 for k,v in [('start','1'),('numFmt','decimal'),('lvlText','%1.'),('lvlJc','left')]:lvl.append(node(k,val=v))
 pp=node('pPr');tabs=node('tabs');tabs.append(node('tab',val='num',pos=420));pp.append(tabs);pp.append(node('ind',left=420,hanging=420));lvl.append(pp)
 rr=node('rPr');rr.append(node('b'));rr.append(node('color',val='10665C'));lvl.append(rr)
 a.append(lvl);numbering.insert(0,a)
 num=node('num',numId=i);num.append(node('abstractNumId',val=aid));numbering.append(num)
 for s in ss:
  a=p(s,'Procedure')
  pr=a._p.get_or_add_pPr().get_or_add_numPr()
  pr.get_or_add_ilvl().val=0;pr.get_or_add_numId().val=i
  a.paragraph_format.keep_together=True

p('技能乐高 V2.0 使用手册','Title')
p('从示范包开始，三分钟体验一次人机分工推演。无需账号或模型密钥。')
pic('start','离线版首页。左侧切换功能，右上角导入岗位、保存快照或导出报告。',217)
h('打开并验证示范包')
steps('解压完整包，在 dist 文件夹中用 Chrome 或 Edge 打开 **技能乐高_V2.0.html**。看到「组织地图」和 24 人编制，即已进入默认示范包。',
'点「岗位积木墙」，依次选「现状基线 0%」和「稳健推行 40%」。可释放人力应从 0 变为 **14.44 FTE**，需保留人力为 **9.56 FTE**。',
'回到「组织地图」，点「完整教学案例」再点「载入案例」。此后可跟着第 3–12 页练习。若已有自己的数据，请先点「保存快照」。')
h('按任务查找')
indexTable=table([['我要做什么','页码','我要做什么','页码'],['导入岗位，核对任务和工时','2–4','核算收益，登记试点','11–12'],['校准评分，比较情景','5–7','导出报告，接入模型','13–14'],['选智能体，拼岗位，做培养计划','8–10','组织课堂，排查问题','15–16']],[40,10,39,11],(1,3))
for i,ids in enumerate([(2,11),(5,13),(8,15)],1):
 for j,dest in enumerate(ids):
  for n in [2*j,2*j+1]:
   x=indexTable.cell(i,n).paragraphs[0]
   a=node('hyperlink',anchor='Guide'+str(dest))
   for r in x.runs:
    r.font.color.rgb=color('135E58')
    a.append(r._r)
   x._p.append(a)
note('点击表内项目可跳转（Word 中按住 Ctrl 点击）。窄屏设备用顶部菜单切换功能。')

page(2,'导入自己的岗位说明书','入口　顶部「导入 JD」或「数据与案例」')
p('如果只想跟着教学案例练习，可直接翻到第 3 页。导入前先去掉员工姓名、证件号、联系方式及无关的商业信息。')
h('先用两个岗位测试')
steps('点「导入 JD」，在粘贴框输入下方示例。多份 JD 之间单独写一行 **===** 或 **---**。','需要保留原来的岗位时，勾选「追加到当前组织」。默认导入会替换当前工作区。点「开始离线拆解」。','在「岗位解构」顶部切换岗位，点「岗位资料」核对编制和部门。示例应有两个岗位，共 5 人。')
table([['粘贴内容','核对结果'],['岗位名称：招聘专员\n编制：3\n简历初筛；面试安排；候选人沟通','招聘专员，3 人'],['===','分隔两个岗位'],['岗位名称：培训专员\n编制：2\n课程设计；报名统计；教学反馈','培训专员，2 人']],[68,32])
h('批量导入时先整理表格')
p('在「数据与案例」点「下载完整模板」。每行填一个岗位，至少有岗位名称和岗位职责，建议补齐部门、编制和职能。缺少编制时系统按 1 人估算。')
p('可以选择或拖入 CSV、XLSX、DOCX、TXT 和 Markdown 文件。每次最多 50 份，每份不超过 5 MB。表格请把表头放在第一行，数据放在首张工作表。')
note('企业数据交换支持 org-jd.v2 格式。导入时按职责重新拆解。要保留评分、任务分配或历史情景，请单独导入 .lego.json 快照。')

page(3,'从岗位原文找到一块积木','入口　「组织地图」载入完整教学案例，再点「岗位解构」')
p('选择「OD 与组织规划经理（2 人）」，点右侧第二项「岗位说明书编写与格式修订」。左侧会标出它对应的原文。')
pic('lab','左侧看来源和依据，右侧选中任务。此处使用虚构岗位材料。',306)
h('怎样判断任务拆得是否合适')
p('一块积木最好对应一项可以单独交付或验收的工作。比如把“起草说明书”和“确认职责边界”分开，前者可以交给 AI 起草，后者交给业务负责人。')
steps('点「拆分」，填写两项任务名和第一项占比。若原占比为 20%，第一项填 12%，另一项自动分到 8%。','需要还原时点顶部「撤销」。若要合并其他任务，先选第一项，点「合并」后选第二项。来自不同底板的合并任务会回到托盘。')
note('点「编辑」可维护技能、聚类、输入、输出及复核节点。「编辑来源」会保留任务并标为待核对。重新拆解并确认替换后，原有分配会被移除。')

page(4,'核对工时占比与 FTE','入口　「岗位解构」选择任务，点「核对工时」')
p('**HC** 表示岗位编制人数。**FTE** 是全职人力当量，表示完成工作需要的时间。若每人每月标准工时为 160 小时，0.4 FTE 就是 64 小时。')
pic('hours','这里填写整个岗位每月的总次数，以及每次实际投入的人工分钟数。',216)
table([['核对项目','本例怎么算','结果'],['月度总容量','2 人 × 每人 160 小时','320 小时'],['本项月工时','40 次 × 96 分钟 ÷ 60','64 小时'],['对应人力当量','64 小时 ÷ 每人 160 小时','0.40 FTE'],['占全岗工时','64 小时 ÷ 320 小时','20%']],[29,46,25],(2,))
h('是否要更新模拟占比')
p('勾选「以整数百分比更新占比并配平同岗任务」，点「保存测量」。系统会按比例调整同岗其他任务，合计保持 100%。只想留存实测值时，取消勾选再保存。')
note('本例的 40 次已经包含两个人的工作量，无需再乘 2。若企业月标准工时不同，先到「情景对比 → 调节模型」修改「每人标准月工时」。')

page(5,'解释 AI 潜力分，决定是否采用','入口　选择案例中的同一项任务，点「六维评估」进入「人机适配」')
p('**当前分数 76** 是教学案例预设值。**六维测算 66** 来自当前建议等级。请先和业务人员核对，再决定是否用新分数参与推演。')
t=doc.add_table(rows=1,cols=2);t.autofit=False
for j,w in enumerate([176,290]):
 t.columns[j].width=Pt(w);t.cell(0,j).width=Pt(w)
a=t.cell(0,0).paragraphs[0];a.style='ImageIn'
a.add_run().add_picture(str(M/'rating.png'),width=Pt(160))
c=t.cell(0,1)
for i,(k,v) in enumerate([('标准化 20%','流程、模板和例外处理是否明确？'),('重复性 15%','是否反复执行相同动作？'),('数据可得 15%','材料是否完整并获授权？'),('可验证 20%','能否对照清单或标准答案？'),('低人际依赖 15%','是否较少依赖情绪与信任？'),('低决策依赖 15%','是否较少依赖复杂判断？')]):
 a=c.add_paragraph() if i else c.paragraphs[0]
 a.style='GuideCol';a.paragraph_format.space_after=Pt(5);rich(a,'**'+k+'**\n'+v)
h('从建议变成可追溯的判断')
steps('按实际情况给六项打 1–5 分。1 表示完全不符合，5 表示完全符合。各维得分为（等级 − 1）÷ 4 × 该维权重，再相加取整。','在「评分依据」写下可核实的事实，例如“有固定模板，职责冲突须交部门经理”。点「保存评估并用于推演」。','点「查看任务档案」，检查风险锁、输入和复核节点。核实后勾选「已核对并确认此积木」，填写确认人并保存。')
note('只想观察示例时，可不保存新评分。手动修改潜力分会解除这块积木的六维评分联动。')

page(6,'推演哪些任务适合交给 AI','入口　「岗位积木墙」选择情景，点积木查看详情')
pic('ctrl','默认示范包的控制栏。推进强度是输入，释放率是计算结果。',80)
h('从零开始看变化')
steps('先保存自己的方案。点顶部「示范包」，再进「岗位积木墙」。点「现状基线 0%」，所有工作都由人工承担。','点「稳健推行 40%」。默认接管线为 80 分，协同线为 55 分。展开「智能体接收舱」中的任务组，可查看已由 AI 接管的积木。','勾选「监督折损 15%」。核对可释放人力是否从 14.44 降为 12.64 FTE。取消勾选，回到原来的假设。')
table([['默认示范包中的任务','判断过程','执行方式'],['说明书编写与格式修订','76 分，达到协同线，低于接管线','AI 起草，人工审核'],['薪资基础表核算与对账','91 分，受风险锁保护','人工主导，AI 辅助'],['高层决策等低分任务','低于协同线','人工负责']],[31,38,31])
h('如何读五种分工方式')
p('在「情景对比」下方查看五类执行方式。自动接管分为 AI 独立执行和 AI 执行、人工抽检。协同分为 AI 起草、人工审核和人工主导、AI 辅助。最后一类由人工负责。')
h('怎样处理高风险任务')
p('风险锁允许 AI 辅助，但会阻止它独立接管。任务档案里选择「强锁人工」会保留全部人工作业。「强推 AI」可覆盖风险锁，模拟时应记录理由并检查风险提示。')
note('复算监督折损时，只对原来自动接管的 12.00 FTE 扣除 15%。协同节省的 2.44 FTE 保持不变。12.00 × 85% ＋ 2.44 ＝ 12.64 FTE。')

page(7,'保存并比较不同的推演情景','入口　「组织地图」重新载入「完整教学案例」，再点「情景对比」')
pic('cases','完整教学案例预设了局部试点、扩大使用和全面推广三个情景。',184)
h('为什么同样是 40%，数字却不同')
table([['参数','默认示范包','完整教学案例'],['使用率 / 自动化成功率','100% / 100%','85% / 92%'],['抽检比例 / 单次抽检耗时比例','0% / 20%','20% / 20%'],['可释放 / 需保留（FTE）','14.44 / 9.56','10.92 / 13.08'],['人力释放率（首页）','60.2%','45.5%']],[45,26,29],(1,2))
h('只改一个条件，比较两次结果')
steps('点「保存情景」，命名为“当前假设”。进入「调节模型」，仅将员工使用率从 85% 调到 50%，保存。','再点「保存情景」，命名为“采用率较低”。比较释放和保留两列。两者合计应始终等于 24 FTE。','在“当前假设”这一行点「恢复」。这会恢复当时的岗位、分配、预算和档案，并保留情景列表。需要跨天继续时，另点「保存快照」。')
note('「填入基准值」只改参数表，点「保存」后生效。它不会重置推进强度、合规锁和监督开关。业务增长只影响未来需求，不影响当前工时守恒。')

page(8,'从重复任务中选出一个智能体试点','入口　「智能体规划」查看四个象限，再展开任务组')
pic('agents','点任一象限筛选，选「全部」恢复列表。每行右侧可编辑方案或发起试点。',194)
h('从一项低风险工作开始')
steps('选「优先建设」，按释放量或可行性查看候选组。下方任务卡可查看原始岗位和具体职责，先确认各部门使用的规则是否一致。','以数据清洗为例，点「编辑」，写明负责人、允许读取的表格、预期输出及验收条件。可把“重复行数量与业务人员复核值一致”设为验收条件。','点「规格书」，核对触发条件、知识库、人工复核和异常处理。下载 Markdown 文档，或点「流程 JSON」交给开发人员评审。','点「发起试点」，确认基线和目标工时，填写负责人、复盘日期、目标合格率后保存。后续在「试点追踪」录入结果。')
h('读懂推荐依据')
p('跨至少 2 岗且预计释放不低于 0.80 FTE，或单组释放不低于 1.50 FTE，即达到共建门槛。可行性达到 70 分时归为高可行性。')
note('可行性初值来自任务评分和风险锁。请再核实数据授权、接口和复核资源。导出规格书或流程文件不会自动部署智能体。')

page(9,'把保留的任务拼成新岗位','入口　「新岗位重组」分配任务，在「组织流向图」复核')
pic('org','完整教学案例已经分配了保留任务。点击目标角色可预览新版岗位说明书。',198)
h('先分配工作，再核对人数')
steps('点「新岗位重组」。完整案例的托盘可能为空。想从头练习，先保存情景，再点「全部回托盘」。','点「＋ 新角色」设定目标人数和技能，或点「从待分配任务拟岗」。把任务拖入底板，触屏设备可用积木下方的下拉菜单。','点「智能预拼装」可按技能重合度分配剩余任务。没有匹配项的任务仍在托盘。展开「职责核对」，检查同名任务和风险任务。','展开「编制测算」。若目标为 2 人、承接 1.80 FTE，负载就是 90%。超过 105% 时先检查分工和容量。点「查看 JD」生成岗位草案。')
h('把两种工时分开记录')
p('保留工时进入新岗位。释放出来的时间到「情景对比 → 释放工时再投资」点「＋ 投资方向」另行登记，例如投入 1 FTE 做员工访谈。')
note('任务被完全接管时，原分配会保留。回调滑块后积木会再次出现。若释放量下降导致再投资超额，可选择按比例调整并核对新额度。')

page(10,'核对技能缺口，制定学习计划','入口　先在「技能资产」定义要求，再到「人才发展」对照个人档案')
pic('talent','完整教学案例内置两份虚构档案，可切换员工代号及目标岗位。',115)
h('维护技能标准')
steps('在「技能资产」选择“流程编排”，点「定义与等级」。写清验收依据，例如“独立配置触发条件、审批和异常转交”。','对照下方热力图。颜色反映岗位中有多少项任务用到该技能。核实目标人数和要求等级，确认已登记人员是否覆盖需求。')
table([['等级','建议的工作表现','可采用的证据'],['1–2 级','了解步骤，能在指导下完成','练习记录、带教反馈'],['3 级','可独立完成标准任务','独立交付的工作样本'],['4–5 级','能指导他人或制定标准','带教案例、规范评审']],[18,42,40])
h('从个人档案生成学习路径')
p('在「人才发展」选择“样例 01”，目标选“HR 前线部署工程师（FDE）”。流程编排现有 2 级，要求 4 级，差距为 2 级。')
p('点「更新等级」记录新的证据，或通过「批量导入」下载模板。每项技能按“流程编排:2”的格式填写。未评项目留待补评，不要填 0 代替。')
p('点「下载计划」。与本人和导师商定 30 天补评、60 天跟岗练习、90 天独立交付时分别提交什么证据。')
note('达成率只统计已评项目。比较两个目标角色时，请同时看已评项数。档案只用于发展讨论，岗位要求也不等于员工已掌握的能力。')

page(11,'计算投入、现金节省与回报','入口　「投入与回报」点「调整成本和收益」')
p('先看「岗位成本与释放量」。带星号的岗位采用全局人均月成本。要单独修改，在「数据与案例」找到岗位，点「维护」。')
pic('roi','完整教学案例的首年测算。金额为虚构预算，实际决策前请核对财务口径。',245)
h('按三个步骤录入预算')
steps('填写一次性开发、集成、培训支出，以及每月模型、软件和维护费用。已经从释放量里扣过的监督工时无需再计。','只把有证据可减少的支出计为现金节省。若时间全部用于改善服务，且没有减少现金支出，可把兑现率设为 0%。','单独录入新增业务毛利。点「保存」，对照「收益敏感性」查看只实现部分节时目标时，首年净收益是否仍为正。')
p('**核对示例**　完整教学案例中，现金节省约 116,258 元，新增毛利 40,000 元，首年投入 144,000 元。预计净收益约 12,258 元，回报率为 8.51%。')
note('首年 ROI ＝（现金节省 ＋ 新增毛利 − 首年总投入）÷ 首年总投入。总投入为零时无法计算该比率。静态回收期假定每月收益与成本稳定。')

page(12,'用实测结果复盘试点','入口　「试点追踪」查看 JD 编写试点，或从「智能体规划」发起新试点')
pic('pilot','教学案例的两个月度记录。比较时要让任务数量和质量标准保持一致。',206)
h('同一项任务为什么会有三个节时数字')
table([['数字','适用场景','计算过程'],['25.60 小时','立项时的目标','每月 64 小时 × 协同节省 40%'],['20.02 小时','完整案例当前预测','64 × 40% × 使用率 85% × 成功率 92%'],['16.00 小时','样例 11 月实测','基线 64 小时 − 实际 48 小时']],[21,28,51])
p('11 月完成了原节时目标的 **62.5%**。合格率为 92%，仍低于 95% 的目标。先检查返工原因，再判断是否扩大试点。')
h('如何记录自己的数据')
steps('点「记录实测」，选择统计月份，输入等量工作的实际总小时。把人工复核、返工和监督都算进去。','填写合格率、已核实现金节省、偏差原因和改进动作。同一月份重录会更新记录，保存前核对月份。','点「编辑」调整项目状态。试点基线和目标不会随滑块变化。用「对照实测调节模型」修改假设前，先保存当前情景。')

page(13,'保存方案和导出报告','入口　顶部「保存快照」与「报告与导出」')
p('**要下次接着改，选快照。要发给同事阅读，选报告。** 导出报告不会保存可恢复的工作区。')
pic('exports','报告中心工具栏。先选导出范围，再点对应文件格式。',54)
table([['目的','点击位置','得到什么'],['保留多种假设','情景对比 → 保存情景','工作区中的比较项，尚未写入本地文件'],['换电脑继续编辑','顶部 → 保存快照','包含任务、分配、情景与日志的 .lego.json'],['开管理层会议','报告中心 → 管理层简报 PPT','含封面和五个议题的摘要，长文本会节选'],['核对完整数据','报告中心 → Word 或 Excel','当前报告，或全部 14 份报告'],['打印或发只读副本','打印 / PDF → 另存为 PDF','可打印的报告文件'],['单独取图或蓝图','蓝图、流向图与明细','SVG、高清 PNG、CSV 或 Markdown']],[25,32,43])
h('验证保存是否成功')
steps('点「保存快照」，在下载目录确认 .lego.json 文件存在。若刚才改过方案，请同时记下项目名和释放量。','在新的浏览器标签页打开产品。点「导入 JD」，只选刚保存的快照，再点「开始离线拆解」。原版 V1 快照也可用此方式恢复。','检查岗位数、当前情景、底板分配和试点记录。确认后再关闭原页面。')
h('团队项目如何交接')
p('通过第 15 页的协作服务登录后，在「项目与课堂」点「保存为新项目」。所有者打开「历史」，输入已注册的账号，选「仅查看」或「可编辑」，再点「更新权限」。成员需先打开项目，编辑后再点「保存新版本」。')
note('快照可能包含原始 JD、人员档案、成本及历史情景。分享前检查可见范围。报告中没有记录的栏目，请先回到对应模块补充数据。')

page(14,'使用模型辅助拆解 JD（可选）','入口　「岗位解构」选择岗位，点「模型拆解」')
p('不使用模型也能完成前面的全部推演。需要模型帮助时，可手动交换结果，或在单独的 AI 增强版里调用已获准使用的接口。')
h('方式一　用离线版校验已有模型的结果')
steps('在模型拆解窗口逐字检查材料，移除姓名、联系方式、内部项目名及其他不应外发的信息。点「下载提示词」。','如单位允许，把提示词交给获准的模型。复制完整的 JSON 回复，粘贴到「模型返回 JSON」，点「校验并预览」。')
h('方式二　从增强版调用接口')
p('打开 dist 文件夹中的 **技能乐高_V2.0_AI增强版.html**。若要接着处理离线版项目，先导入快照。')
steps('在「模型拆解」中检查拟发送的材料。按需勾选批量处理，每次最多 20 个岗位。务必逐份检查，自动遮盖可能遗漏敏感信息。','输入完整的 HTTPS 接口地址、模型名和专用 API Key。接口需兼容 Chat Completions 并允许浏览器跨域访问。','点「检查并发送」，核对确认框中的接口域名和材料份数。仅在已获准、可接受调用费用的情况下确认。')
h('核验后再替换')
p('对照原文检查任务、证据、风险锁和技能。若接口或格式异常，系统会提示回退离线规则；回退结果须手动勾选。无有效结果时保留原任务。')
p('点「替换所选岗位」会重建这些岗位的积木并移除原分配。建议提前保存快照，替换后回到「岗位解构」逐项确认。')
note('密钥用于本次认证，不随项目快照保存。请勿把密钥填进 JD、备注或网址。联网服务的可用性、费用和数据处理规则取决于所选供应商。')

page(15,'讲师开课与小组提交','入口　解压完整包，在 Windows 双击「启动协作版.cmd」，进入「项目与课堂」')
p('协作版需要 Python 3.10 或更新版本。保持启动窗口开启。第一次使用先注册专用账号。默认地址 http://127.0.0.1:8787/ 仅限本机。')
pic('team','讲师准备页。组码只发给对应组员，公开展示用「投影看板」。',160)
h('讲师准备')
steps('先打开脱敏案例，再到「项目与课堂」点「创建分组课堂」。填写名称和组数，支持 1–20 组。每组默认收到相同内容。','要发不同案例，在准备阶段载入对应快照，再为该组点「分配案例」。旧版本仍可见，不能用此方法清除敏感资料。','点「邀请」，单独发放各组二维码或组码。点「共创计时」开始。建议每组安排一位最终提交人。')
h('学员操作与展示')
p('学员登录后点「输入组码」或「加入邀请中的小组」，确认后点「打开」。修改后回本页点「保存新版本」。点「提交小组成果」会锁定全组，计时内可请讲师退回。')
p('讲师点「投影看板」约每 8 秒查看一次最近保存的数据。点「导出汇总」下载 CSV。展示、结束或超时后无法继续保存。')
note('跨设备上课需在受控教学网络运行 python server.py --host 0.0.0.0，并通过讲师电脑的实际内网 IP 访问。明文 HTTP 只用虚构案例与专用密码。详见完整包内的《专用协作说明》。')

page(16,'遇到问题时先查这里','现场速查　先保护当前工作，再排查数据、参数和权限')
table([['遇到的情况','先检查什么','怎么处理'],['页面刷新后修改消失','是否下载过快照或保存过服务版本','从「导入 JD」恢复快照，或从「项目与课堂 → 历史」打开版本。未保存的内存修改无法找回。'],['导入后只看到 1 人','是否漏填编制','点「岗位资料」核对人数，重新核对任务的工时占比。'],['导入失败或职责错位','格式、表头、文件大小','旧版 DOC、XLS 先另存为 DOCX、XLSX。扫描件先转文字。优先用完整模板测试。'],['调到 40% 却看不到 14.44','当前是否为完整教学案例','先保存自己的方案，再点顶部「示范包」。对应参数见第 7 页。'],['托盘为空或找不到积木','已分配、已接管或仍有筛选','在重组页核对底板，在积木墙清除筛选并查看接收舱。调回 0% 可查看全部人工任务。'],['无法保存或提示版本冲突','当前账号权限、最新版本和课堂时限','先下载本地快照，再打开最新版本逐项合并。撤销或换案例后若已脱离项目，核对项目名再点「关联当前方案」。'],['学员扫码无法连接','是否使用了 127.0.0.1','确认双方在同一获准网络。讲师用本机教学网卡地址打开服务，再生成邀请。无二维码时使用组码。'],['模型结果不能采用','接口、原文证据与占比','检查模型返回的证据是否逐字来自材料，工时是否合计 100%。必要时改用离线拆解。']],[24,26,50])
h('结束前核对三件事')
p('**数据已保存。** 单机快照可重新打开，协作项目可看到最新版本号。')
p('**口径已说明。** 汇报标注了推进强度、使用率、监督和抽检假设，区分了预算、预测和实测。')
p('**资料已检查。** 只交付所需的报告。共用设备先退出账号并关闭标签页，讲师确认各组保存后再按 Ctrl+C 停止服务。')

doc.save(out)
print(out)
