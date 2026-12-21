;(() => {
  'use strict'
  const costNote='工作量为模拟值，实绩来自手工登记。节省工时并不意味着能减少相应编制或现金支出。'
  const pad=x=>String(x).padStart(2,'0')
  const today=()=>{const n=new Date();return `${n.getFullYear()}-${pad(n.getMonth()+1)}-${pad(n.getDate())}`}
  const state=()=>`${S.project?S.project+'    ·    ':''}${today()}    ·    AI 推进 ${S.p}%    ·    总编制 ${Math.round(H)} 人    ·    预计释放 ${fmt(R)} FTE`
  const asText=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu,'').replace(/\r\n?/g,'\n')
  const esc=v=>E(asText(v))
  function data(){
    return reportData().map((r,i)=>{
      const headers=r.headers.map(asText)
      return {idx:i+1,title:asText(r.title),summary:asText(r.summary),headers,rows:r.rows.map(row=>headers.map((_,k)=>asText(row[k])))}
    })
  }
  const limit=15
  let current=0,page=0,all=false
  const info=r=>`<div class="rpt-info"><div class="rpt-head"><small>技能乐高　/　报告 ${pad(r.idx)}　·　${r.rows.length} 条</small><small>${esc(state())}</small></div><h3>${esc(r.title)}</h3><p>${esc(r.summary)}</p><small>${costNote}</small></div>`
  function table(r,rows,print=false){
    return `<table class="rpt-table">${print?'<colgroup>'+proportions(r,1000).map(w=>`<col style="width:${w/10}%">`).join('')+'</colgroup>':''}<thead><tr>${r.headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${r.headers.length}">暂无记录，请先在对应模块补充数据。</td></tr>`}</tbody></table>`
  }
  function reportsPage(){
    const list=data()
    if(!list.length)return '<p>当前没有可生成的报告。</p>'
    current=Math.min(current,list.length-1)
    const r=list[current], pages=Math.max(1,Math.ceil(r.rows.length/limit))
    page=Math.min(page,pages-1)
    const buttons=[['docx','Word'],['xlsx','Excel'],['pptx','PowerPoint'],['print','打印 / PDF']].map(([k,n])=>`<button onclick="reportExport('${k}')">${n}</button>`).join('')
    return `<div class="rpt-hub">
      <div class="rpt-tools"><div><h2>报告与导出</h2><small>每次导出包含所选范围的完整记录。演示文稿提炼要点，长文用省略号标注。</small></div><button onclick="exportsBox()">蓝图、流向图与明细 ↗</button></div>
      <div class="rpt-toolbar"><button class="primary" onclick="briefPPT()">管理层简报 PPT</button><select aria-label="导出范围" onchange="rptSelect('scope',this.value)"><option value="one">仅当前报告</option><option value="all" ${all?'selected':''}>全部 ${list.length} 份报告</option></select>${buttons}</div>
      <div class="rpt-layout">
        <div class="rpt-index" aria-label="选择报告">${list.map((x,i)=>`<button aria-current="${current===i}" onclick="rptSelect('report',${i})"><b>${pad(i+1)}</b>${esc(x.title)}</button>`).join('')}</div>
        <select class="rpt-mob" aria-label="选择报告" onchange="rptSelect('report',this.value)">${list.map((x,i)=>`<option value="${i}" ${i===current?'selected':''}>${pad(i+1)}　${esc(x.title)}</option>`).join('')}</select>
        <div>
          <div class="rpt-body">${info(r)}
            <div class="rpt-over">${table(r,r.rows.slice(page*limit,(page+1)*limit))}</div>
            <div class="rpt-pager"><small>第 ${page+1} / ${pages} 页 · 每页最多 ${limit} 条</small>
              <div><button ${page?'':'disabled'} onclick="rptSelect('page',-1)">上一页</button> <button ${page<pages-1?'':'disabled'} onclick="rptSelect('page',1)">下一页</button></div></div>
          </div>
          <div class="rpt-foot"><small>本机生成 · ${today()}</small><small>打印时可在打印机列表中选择「另存为 PDF」。对外分享前请核对敏感字段。</small></div>
        </div>
      </div></div>`
  }
  window.reportsPage=reportsPage
  window.rptSelect=(action,v)=>{
    if(action==='scope'){all=v==='all';return}
    const wrap=document.querySelector('.rpt-hub'), y=wrap?.querySelector('.rpt-index')?.scrollTop||0
    if(action==='report'){current=Number(v);page=0}
    if(action==='page')page=Math.max(0,page+Number(v))
    if(wrap){wrap.outerHTML=reportsPage();const idx=document.querySelector('.rpt-index');if(idx)idx.scrollTop=y}
  }
  function printReport(list){
    const node=document.createElement('div')
    node.id='rpt-paper'
    node.innerHTML=list.map(r=>`<article>${info(r)}${table(r,r.rows,true)}</article>`).join('')
    const restore=()=>{document.body.classList.remove('rpt-print');node.remove();window.removeEventListener('afterprint',restore)}
    document.body.append(node)
    document.body.classList.add('rpt-print')
    window.addEventListener('afterprint',restore)
    try{window.print()}catch(e){restore();throw e}
  }
  window.briefPPT=()=>download('管理层简报_'+today()+'.pptx',slides(executiveRows(),true))
  window.reportExport=(kind,whole=all)=>{
    try{
      const list=data().filter((_,i)=>whole||i===current)
      if(!list.length)throw new Error('没有可导出的记录')
      if(kind==='print'){printReport(list);return}
      const name=whole?'组织人机协同报告集':list[0].title.replace(/[\\/:*?"<>|]/g,'_').slice(0,60)
      const archive={docx:word,xlsx:excel,pptx:slides}[kind](list)
      download(`技能乐高_${name}_${today()}.${kind}`,archive)
    }catch(e){toast('导出失败，请检查内容或改为单份导出。'+e.message)}
  }

  // Self-contained ZIP writer. Files are stored without compression, UTF-8 names and payloads.
  const utf8=new TextEncoder()
  const crcTable=Uint32Array.from({length:256},(_,n)=>{
    for(let i=0;i<8;i++)n=n&1?(n>>>1)^0xedb88320:n>>>1
    return n
  })
  function archive(files,mime){
    const items=[],index=[]
    let offset=0,central=0
    const header=(size,entries)=>{
      const dv=new DataView(new ArrayBuffer(size))
      for(const [at,v,bytes] of entries) bytes===4?dv.setUint32(at,v,true):dv.setUint16(at,v,true)
      return dv.buffer
    }
    if(files.size>=65535)throw Error('报告页数超限')
    for(const [name,xml] of files){
      const key=utf8.encode(name),raw=utf8.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+xml)
      let crc=0xffffffff
      for(const b of raw)crc=(crc>>>8)^crcTable[(crc^b)&255]
      const cell=[[4,20],[6,2048],[12,33],[14,~crc,4],[18,raw.length,4],[22,raw.length,4],[26,key.length]]
      items.push(header(30,[[0,0x04034b50,4],...cell]),key,raw)
      index.push(header(46,[[0,0x02014b50,4],[4,20],...cell.map(([k,v,l])=>[k+2,v,l]),[42,offset,4]]),key)
      offset+=30+key.length+raw.length
      central+=46+key.length
      if(offset+central>0xffffff00)throw Error('报告过大')
    }
    return new Blob([...items,...index,header(22,[[0,0x06054b50,4],[8,files.size],[10,files.size],[12,central,4],[16,offset,4]])],{type:mime})
  }
  const standard='http://schemas.openxmlformats.org/',off=standard+'officeDocument/2006/relationships',pkg=standard+'package/2006/'
  const mimes='application/vnd.openxmlformats-officedocument.'
  function docPackage(main,kind){
    const files=new Map(),types=[]
    function add(path,xml,type){
      files.set(path,xml)
      if(type)types.push(`<Override PartName="/${path}" ContentType="${mimes}${type}+xml"/>`)
    }
    function links(path,rels){
      add(path,`<Relationships xmlns="${pkg}relationships">${rels.map(([type,target],i)=>`<Relationship Id="rId${i+1}" Type="${off}/${type}" Target="${target}"/>`).join('')}</Relationships>`)
    }
    function build(){
      links('_rels/.rels',[['officeDocument',main]])
      add('[Content_Types].xml',`<Types xmlns="${pkg}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${types.join('')}</Types>`)
      return archive(files,mimes+kind)
    }
    return {add,links,build}
  }
  const width=(v)=>Array.from(v).reduce((n,c)=>n+(c.charCodeAt(0)>255?2:1),0)
  const lines=(v,w)=>v.split('\n').reduce((n,s)=>n+Math.max(1,Math.ceil(width(s)/w)),0)
  function proportions(r,total){
    const raw=r.headers.map((h,i)=>Math.max(10,Math.min(26,width(h)+3),Math.min(40,r.rows.reduce((m,row)=>Math.max(m,width(row[i])),0))))
    const sum=raw.reduce((a,b)=>a+b,0)
    const vals=raw.map(n=>Math.round(total*(.4/raw.length+.6*n/sum)))
    vals[0]+=total-vals.reduce((a,b)=>a+b,0)
    return vals
  }


  // Editable landscape Word tables, repeating headers and paragraph spacing.
  function word(list){
    const doc=docPackage('word/document.xml','wordprocessingml.document')
    const dark='173B3B'
    function p(s,size,color,bold=false,before=0,after=0,extra=''){
      return `<w:p><w:pPr>${extra}<w:spacing w:before="${before}" w:after="${after}" w:line="290" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft YaHei"/>${bold?'<w:b/>':''}<w:color w:val="${color}"/><w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${esc(s).replaceAll('\n','</w:t><w:br/><w:t xml:space="preserve">')}</w:t></w:r></w:p>`
    }
    function pageXML(r,index){
      const cols=proportions(r,15150)
      const title=p(`技能乐高    /    报告 ${pad(r.idx)}     ·     ${state()}`,18,'317466',true,0,120,'<w:keepNext/>'+(index?'<w:pageBreakBefore/>':''))
        +p(r.title,36,dark,true,0,140,'<w:keepNext/>')
        +p(r.summary,21,'254F4B',false,0,60,'<w:keepNext/>')
        +p(costNote,17,'52716B',false,0,180,'<w:keepNext/>')
      const rows=r.rows.length?r.rows:[r.headers.map((_,i)=>i?'':'暂无记录')]
      const cellMargins=['top','left','bottom','right'].map(side=>`<w:${side} w:w="85" w:type="dxa"/>`).join('')
      const table=[r.headers,...rows].map((row,i)=>{
        const shade=i?(i%2?'F2F7F6':'E5F0EC'):dark
        return `<w:tr><w:trPr>${i?'':'<w:tblHeader/>'}</w:trPr>${row.map((v,j)=>`<w:tc><w:tcPr><w:tcW w:w="${cols[j]}" w:type="dxa"/><w:shd w:val="clear" w:fill="${shade}"/></w:tcPr>${p(v,19,i?'173C39':'FFFFFF',!i)}</w:tc>`).join('')}</w:tr>`
      }).join('')
      return title+`<w:tbl><w:tblPr><w:tblW w:w="15150" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar>${cellMargins}</w:tblCellMar></w:tblPr><w:tblGrid>${cols.map(w=>`<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${table}</w:tbl>`
    }
    doc.add('word/document.xml',`<w:document xmlns:w="${standard}wordprocessingml/2006/main"><w:body>${list.map(pageXML).join('')}<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="850" w:right="840" w:bottom="850" w:left="840" w:header="380" w:footer="380" w:gutter="0"/></w:sectPr></w:body></w:document>`,'wordprocessingml.document.main')
    return doc.build()
  }

  // Excel workbooks contain typed numbers and inline text only, with no calculated formula elements.
  function excel(list){
    const doc=docPackage('xl/workbook.xml','spreadsheetml.sheet'), ns=standard+'spreadsheetml/2006/main'
    const letter=n=>n<26?String.fromCharCode(n+65):letter(Math.floor(n/26)-1)+letter(n%26)
    const sheetNames=list.map(r=>`${pad(r.idx)} ${Array.from(r.title.replace(/[\\/:*?\[\]']/g,' ')).slice(0,25).join('')}`.slice(0,31))
    const names=sheetNames.map((n,i)=>`<sheet name="${esc(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')
    doc.add('xl/workbook.xml',`<workbook xmlns="${ns}" xmlns:r="${off}"><bookViews><workbookView/></bookViews><sheets>${names}</sheets></workbook>`,'spreadsheetml.sheet.main')
    doc.links('xl/_rels/workbook.xml.rels',[...list.map((_,i)=>['worksheet',`worksheets/sheet${i+1}.xml`]),['styles','styles.xml']])
    const fonts=[['263D3A',10],['FFFFFF',15,1],['285546',10],['FFFFFF',10,1]].map(([fg,sz,bold])=>`<font>${bold?'<b/>':''}<sz val="${sz}"/><color rgb="FF${fg}"/><name val="Microsoft YaHei"/></font>`).join('')
    const fills=['173B3B','E8F3EE','256958','F1F6F5'].map(c=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`).join('')
    const styles=[[0,0],[1,2],[2,3],[3,4],[0,5]].map(([f,b])=>`<xf numFmtId="0" fontId="${f}" fillId="${b}" borderId="0" xfId="0" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`).join('')
    doc.add('xl/styles.xml',`<styleSheet xmlns="${ns}"><fonts count="4">${fonts}</fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fills}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5">${styles}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,'spreadsheetml.styles')
    list.forEach((r,index)=>{
      const columns=r.headers.map((name,i)=>Math.max(16,Math.min(58,r.rows.reduce((w,row)=>Math.max(w,width(row[i])+5),width(name)+5))))
      const size=columns.reduce((a,b)=>a+b,0)
      if(size<96)columns.forEach((_,i)=>columns[i]+=Math.ceil((96-size)/columns.length))
      const last=letter(columns.length-1)
      const intro=[r.title,`${state()}　·　${costNote}`,r.summary]
      const formatted=(arr,n,s,ht)=>`<row r="${n}" ht="${Math.min(409,ht)}" customHeight="1">${arr.map((x,j)=>{
        const pos=`r="${letter(j)}${n}" s="${s}"`
        if(n>4&&/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(x)&&x.length<16)return `<c ${pos}><v>${x}</v></c>`
        if(x.length>32767)throw Error('单元格超过 32,767 字符，请改用 Word 导出。')
        return `<c ${pos} t="inlineStr"><is><t xml:space="preserve">${esc(x).replace(/_x([0-9a-f]{4})_/gi,'_x005F_x$1_')}</t></is></c>`
      }).join('')}</row>`
      const rows=intro.map((v,i)=>formatted([v],i+1,i?2:1,i?Math.max(35,20*lines(v,Math.max(size,96)*.84)+10):39)).join('')
        +formatted(r.headers,4,3,34)+r.rows.map((row,j)=>formatted(row,j+5,j%2?0:4,Math.max(29,19*Math.max(...row.map((x,i)=>lines(x,columns[i]*.83)))+8))).join('')
      const merged=columns.length<2?'':`<mergeCells count="3">${[1,2,3].map(n=>`<mergeCell ref="A${n}:${last}${n}"/>`).join('')}</mergeCells>`
      const colDefs=columns.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')
      doc.add(`xl/worksheets/sheet${index+1}.xml`,`<worksheet xmlns="${ns}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${colDefs}</cols><sheetData>${rows}</sheetData><autoFilter ref="A4:${last}${4+r.rows.length}"/>${merged}<pageMargins left="0.3" right="0.3" top="0.55" bottom="0.55" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`,'spreadsheetml.worksheet')
    })
    return doc.build()
  }


  // 16:9 deck. Native text boxes, shapes and tables remain editable in PowerPoint.
  function slides(list,short=false){
    const doc=docPackage('ppt/presentation.xml','presentationml.presentation')
    const namespaces=`xmlns:p="${standard}presentationml/2006/main" xmlns:a="${standard}drawingml/2006/main" xmlns:r="${off}"`
    const units=v=>Math.round(v*12700)
    const tree=objects=>`<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${objects}</p:spTree>`
    const color=c=>`<a:solidFill><a:srgbClr val="${c}"/></a:solidFill>`
    const fill='<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'
    const face='<a:latin typeface="Calibri"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface="Arial"/>'
    const ink='173B3B', teal='216A5E', mint='79E1C1', lime='B7F279', dark='102D2F', light='FFFFFF'
    const scheme=Object.entries({dk1:'0E292D',lt1:light,dk2:ink,lt2:'E8F3EE',accent1:teal,accent2:'51BFA4',accent3:'86A8BC',accent4:'F2B689',accent5:'91B25F',accent6:'AB8FBB',hlink:'15726A',folHlink:'754683'}).map(([k,v])=>`<a:${k}><a:srgbClr val="${v}"/></a:${k}>`).join('')
    const theme=`<a:theme xmlns:a="${standard}drawingml/2006/main" name="技能乐高"><a:themeElements><a:clrScheme name="青竹">${scheme}</a:clrScheme><a:fontScheme name="中文"><a:majorFont>${face}</a:majorFont><a:minorFont>${face}</a:minorFont></a:fontScheme><a:fmtScheme name="简约"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${[6350,12700,19050].map(w=>`<a:ln w="${w}">${fill}<a:prstDash val="solid"/></a:ln>`).join('')}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`
    doc.add('ppt/theme/theme1.xml',theme,'theme')
    doc.add('ppt/slideMasters/slideMaster1.xml',`<p:sldMaster ${namespaces}><p:cSld>${tree('')}</p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`,'presentationml.slideMaster')
    doc.links('ppt/slideMasters/_rels/slideMaster1.xml.rels',[['slideLayout','../slideLayouts/slideLayout1.xml'],['theme','../theme/theme1.xml']])
    const cls='<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>'
    doc.add('ppt/slideLayouts/slideLayout1.xml',`<p:sldLayout ${namespaces} type="blank" preserve="1"><p:cSld name="空白">${tree('')}</p:cSld>${cls}</p:sldLayout>`,'presentationml.slideLayout')
    doc.links('ppt/slideLayouts/_rels/slideLayout1.xml.rels',[['slideMaster','../slideMasters/slideMaster1.xml']])
    let n=0,nextId=2
    const transform=(x,y,w,h,ns='a')=>`<${ns}:xfrm><a:off x="${units(x)}" y="${units(y)}"/><a:ext cx="${units(w)}" cy="${units(h)}"/></${ns}:xfrm>`
    function wrap(s,w,size,maxLines){
      const res=['']
      let filled=0
      for(const c of s){
        const px=size*(c.charCodeAt(0)>255?1.1:/[MW@%#]/.test(c)?.98:.64)
        if(c==='\n'||filled+px>w){
          if(res.length>=maxLines){res[maxLines-1]=Array.from(res[maxLines-1]).slice(0,-2).join('')+'…';break}
          res.push('');filled=0
          if(c==='\n')continue
        }
        res[res.length-1]+=c
        filled+=px
      }
      return res
    }
    function textBody(lines,size,fg,bold,ns){
      const paras=lines.map(v=>`<a:p><a:pPr algn="l"><a:lnSpc><a:spcPts val="${Math.round(size*134)}"/></a:lnSpc><a:spcBef><a:spcPts val="0"/></a:spcBef><a:spcAft><a:spcPts val="0"/></a:spcAft><a:buNone/></a:pPr><a:r><a:rPr lang="zh-CN" sz="${Math.round(size*100)}" b="${bold?1:0}">${color(fg)}${face}</a:rPr><a:t>${esc(v)}</a:t></a:r></a:p>`).join('')
      return `<${ns}:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"><a:noAutofit/></a:bodyPr><a:lstStyle/>${paras}</${ns}:txBody>`
    }
    function box(x,y,w,h,s,sz,fg,bold=false,bg='',lines=1){
      const id=nextId++
      return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${s?'文本':'色块'} ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${transform(x,y,w,h)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${bg?color(bg):'<a:noFill/>'}<a:ln><a:noFill/></a:ln></p:spPr>${s?textBody(wrap(s,w,sz,lines),sz,fg,bold,'p'):''}</p:sp>`
    }
    const rect=(x,y,w,h,c)=>box(x,y,w,h,'',10,c,false,c)
    function slide(objects,bg){
      n++;nextId=2
      doc.add(`ppt/slides/slide${n}.xml`,`<p:sld ${namespaces}><p:cSld><p:bg><p:bgPr>${color(bg)}<a:effectLst/></p:bgPr></p:bg>${tree(objects)}</p:cSld>${cls}</p:sld>`,'presentationml.slide')
      doc.links(`ppt/slides/_rels/slide${n}.xml.rels`,[['slideLayout','../slideLayouts/slideLayout1.xml']])
    }
    const ratio=H?R/H:0
    const coverTitle=short?'组织人机协同决策简报':list.length>1?'组织人机协同设计报告':list[0].title
    let cover=box(45,33,860,24,`技能乐高    /    ${today()}    ·    ${S.project||'组织洞察'}`,14,mint,true)
      +box(43,72,870,102,coverTitle,35,light,true,'',2)
      +box(45,180,860,25,`当前推演强度 ${S.p}%    ·    ${list.length} 份报告    ·    ${list.reduce((a,r)=>a+r.rows.length,0)} 条记录`,15,'D1EBE5')
    const kpis=[['总编制 / 人',String(Math.round(H)),light],['预计释放 / FTE',fmt(R),lime],['保留人工 / FTE',fmt(H-R),mint],['预计释放率',(ratio*100).toFixed(1)+'%',lime]]
    kpis.forEach(([label,value,c],i)=>{
      const x=45+i*220
      cover+=box(x,264,208,22,label,13,'CFDED8')+box(x,296,206,57,value,Math.min(35,278/value.length),c,true)
    })
    cover+=rect(45,375,870,12,mint)+(ratio>0?rect(45,375,870*ratio,12,lime):'')
      +box(45,399,870,26,'绿色表示释放工时，青色表示仍需人工承担的工时。',12,'D1EBE5')
      +box(45,478,872,23,costNote,11,'BFDBD5')
    slide(cover,dark)
    for(const r of list){
      const col=proportions(r,876)
      const row=(cells,head=false)=>{
        const data=cells.map((v,j)=>wrap(v,col[j]-17,12,head?2:3))
        return {cells:data,height:Math.max(33,Math.max(...data.map(c=>c.length))*17+14)}
      }
      const header=row(r.headers,true)
      const source=r.rows.length?r.rows:[r.headers.map((_,j)=>j?'':'暂无记录')]
      const pages=[{rows:[],height:header.height}]
      for(const x of source){
        const item=row(x)
        let last=pages[pages.length-1]
        if(last.height+item.height>328){last={rows:[],height:header.height};pages.push(last)}
        last.rows.push(item);last.height+=item.height
      }
      pages.forEach(({rows,height},index)=>{
        const tableRows=[header,...rows].map(({cells,height},i)=>{
          const ct=cells.map(c=>`<a:tc>${textBody(c,12,i?ink:light,!i,'a')}<a:tcPr marL="${units(8)}" marR="${units(8)}" marT="${units(4)}" marB="${units(4)}" anchor="ctr">${['L','R','T','B'].map(edge=>`<a:ln${edge} w="0"><a:noFill/></a:ln${edge}>`).join('')}${color(i?(i%2?'E8F1EE':'F4F8F7'):ink)}</a:tcPr></a:tc>`).join('')
          return `<a:tr h="${units(height)}">${ct}</a:tr>`
        }).join('')
        const table=`<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${nextId++}" name="报告明细"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>${transform(42,148,876,height,'p')}<a:graphic><a:graphicData uri="${standard}drawingml/2006/table"><a:tbl><a:tblPr firstRow="1"/><a:tblGrid>${col.map(w=>`<a:gridCol w="${units(w)}"/>`).join('')}</a:tblGrid>${tableRows}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`
        const content=rect(42,22,6,14,teal)
          +box(56,17,660,24,`技能乐高    /    报告 ${pad(r.idx)}    ·    ${r.rows.length} 条记录    ·    ${index+1} / ${pages.length}`,11,teal,true)
          +box(835,17,85,24,today(),11,teal)
          +box(42,45,876,40,r.title,25,ink,true)
          +box(42,89,876,44,r.summary,13,teal,false,'',2)
          +table+rect(42,488,876,1,'CBD8D3')
          +box(42,496,794,22,`推进 ${S.p}%　·　推演与实绩分列。长文已节选，详见 Word 或 Excel 报告。`,10,'42655E')
          +box(867,496,50,22,pad(n+1),11,teal,true)
        slide(content,light)
      })
    }
    const rels=Array.from({length:n},(_,i)=>['slide',`slides/slide${i+1}.xml`])
    doc.links('ppt/_rels/presentation.xml.rels',[['slideMaster','slideMasters/slideMaster1.xml'],...rels])
    doc.add('ppt/presentation.xml',`<p:presentation ${namespaces}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${rels.map((_,i)=>`<p:sldId id="${256+i}" r:id="rId${i+2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${units(960)}" cy="${units(540)}" type="screen16x9"/><p:notesSz cx="${units(540)}" cy="${units(720)}"/></p:presentation>`,'presentationml.presentation.main')
    return doc.build()
  }

})()
