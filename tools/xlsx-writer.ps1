<#
  Minimal .xlsx writer (no Excel needed). Dot-source this file, then call Write-Xlsx.
  $sheets = @( @{ name = 'Sheet'; rows = <array of arrays>; widths = @(18, 30); validations = @(@{ sqref = 'A2:A20000'; list = 'A,B'; title = '...'; message = '...' }) } )
  Cell = string | number | @{date=[datetime]} | $null
#>
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

function Esc-Xml([string]$s) { [System.Security.SecurityElement]::Escape($s) }
function Get-ColName([int]$i) { $s = ''; $i++; while ($i -gt 0) { $m = ($i - 1) % 26; $s = [char](65 + $m) + $s; $i = [math]::Floor(($i - $m) / 26) }; $s }

function Write-Xlsx([string]$path, $sheets) {
  $sst = New-Object System.Collections.Generic.List[string]
  $sstIdx = New-Object 'System.Collections.Generic.Dictionary[string,int]' ([StringComparer]::Ordinal)  # case-sensitive: "rcv" must stay "rcv"
  $sheetXml = @()
  foreach ($sh in $sheets) {
    $sb = New-Object System.Text.StringBuilder
    [void]$sb.Append('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">')
    if ($sh.widths) {
      [void]$sb.Append('<cols>')
      for ($c = 0; $c -lt $sh.widths.Count; $c++) { [void]$sb.Append("<col min=`"$($c + 1)`" max=`"$($c + 1)`" width=`"$($sh.widths[$c])`" customWidth=`"1`"/>") }
      [void]$sb.Append('</cols>')
    }
    [void]$sb.Append('<sheetData>')
    $rows = $sh.rows
    for ($r = 0; $r -lt $rows.Count; $r++) {
      [void]$sb.Append("<row r=`"$($r + 1)`">")
      $row = $rows[$r]
      for ($c = 0; $c -lt $row.Count; $c++) {
        $v = $row[$c]; $ref = (Get-ColName $c) + ($r + 1)
        if ($null -eq $v -or ($v -is [string] -and $v -eq '')) { continue }
        $style = if ($r -eq 0 -and $sh.boldHeader) { ' s="2"' } else { '' }
        if ($v -is [hashtable]) {
          $serial = ($v.date - [datetime]'1899-12-30').TotalDays
          [void]$sb.Append("<c r=`"$ref`" s=`"1`"><v>$serial</v></c>")
        } elseif ($v -is [string]) {
          if (-not $sstIdx.ContainsKey($v)) { $sstIdx[$v] = $sst.Count; $sst.Add($v) }
          [void]$sb.Append("<c r=`"$ref`" t=`"s`"$style><v>$($sstIdx[$v])</v></c>")
        } else {
          [void]$sb.Append("<c r=`"$ref`"$style><v>$(([double]$v).ToString([Globalization.CultureInfo]::InvariantCulture))</v></c>")
        }
      }
      [void]$sb.Append('</row>')
    }
    [void]$sb.Append('</sheetData>')
    if ($sh.validations) {
      [void]$sb.Append("<dataValidations count=`"$($sh.validations.Count)`">")
      foreach ($dv in $sh.validations) {
        [void]$sb.Append("<dataValidation type=`"list`" allowBlank=`"1`" showInputMessage=`"1`" showErrorMessage=`"1`" errorStyle=`"stop`" errorTitle=`"$(Esc-Xml $dv.title)`" error=`"$(Esc-Xml $dv.message)`" promptTitle=`"$(Esc-Xml $dv.title)`" prompt=`"$(Esc-Xml $dv.prompt)`" sqref=`"$($dv.sqref)`"><formula1>&quot;$(Esc-Xml $dv.list)&quot;</formula1></dataValidation>")
      }
      [void]$sb.Append('</dataValidations>')
    }
    [void]$sb.Append('</worksheet>')
    $sheetXml += $sb.ToString()
  }
  $n = $sheets.Count
  $ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
  for ($i = 1; $i -le $n; $i++) { $ct += "<Override PartName=`"/xl/worksheets/sheet$i.xml`" ContentType=`"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml`"/>" }
  $ct += '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'
  $wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
  $rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
  for ($i = 1; $i -le $n; $i++) {
    $wb += "<sheet name=`"$(Esc-Xml $sheets[$i - 1].name)`" sheetId=`"$i`" r:id=`"rId$i`"/>"
    $rels += "<Relationship Id=`"rId$i`" Type=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet`" Target=`"worksheets/sheet$i.xml`"/>"
  }
  $wb += '</sheets></workbook>'
  $rels += "<Relationship Id=`"rId$($n + 1)`" Type=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings`" Target=`"sharedStrings.xml`"/><Relationship Id=`"rId$($n + 2)`" Type=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles`" Target=`"styles.xml`"/></Relationships>"
  $sstXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' + $sst.Count + '" uniqueCount="' + $sst.Count + '">' + (($sst | ForEach-Object { '<si><t xml:space="preserve">' + (Esc-Xml $_) + '</t></si>' }) -join '') + '</sst>'
  $styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="14" applyNumberFormat="1"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>'
  $files = [ordered]@{
    '[Content_Types].xml' = $ct
    '_rels/.rels' = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
    'xl/workbook.xml' = $wb
    'xl/_rels/workbook.xml.rels' = $rels
    'xl/styles.xml' = $styles
    'xl/sharedStrings.xml' = $sstXml
  }
  for ($i = 1; $i -le $n; $i++) { $files["xl/worksheets/sheet$i.xml"] = $sheetXml[$i - 1] }
  if (Test-Path $path) { Remove-Item $path -Force }
  $zip = [System.IO.Compression.ZipFile]::Open($path, 'Create')
  try {
    foreach ($k in $files.Keys) {
      $e = $zip.CreateEntry($k, [System.IO.Compression.CompressionLevel]::Optimal)
      $w = New-Object System.IO.StreamWriter($e.Open(), (New-Object System.Text.UTF8Encoding($false)))
      $w.Write($files[$k]); $w.Close()
    }
  } finally { $zip.Dispose() }
}
