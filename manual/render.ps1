$ErrorActionPreference='Stop'
$base=Split-Path $PSScriptRoot -Parent
$src=Join-Path $base 'dist\技能乐高_V2.0_使用手册.docx'
$pdf=Join-Path $base 'dist\技能乐高_V2.0_使用手册.pdf'
$word=New-Object -ComObject Word.Application
try{
 $word.Visible=$false
 $word.DisplayAlerts=0
 $doc=$word.Documents.Open($src,$false,$true,$false)
 $doc.Repaginate()
 $count=$doc.ComputeStatistics(2)
 $doc.ExportAsFixedFormat($pdf,17,$false,0,0,1,$count,0,$true,$true,1,$true,$true,$false)
 Write-Output "Word pages=$count"
}finally{
 if($doc){$doc.Close($false)}
 $word.Quit()
}
