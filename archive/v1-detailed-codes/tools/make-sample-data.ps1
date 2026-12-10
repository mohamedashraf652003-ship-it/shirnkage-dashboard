<#
  Generates FAKE, placeholder-shaped sample files in sample_data\ so the dashboard can be
  tried before real Odoo exports exist (H1 pending). Nothing in these files is real data,
  and the TEST-ONLY code master contains test codes only (sequence 99) — they are NOT
  shrinkage codes and must never be copied into docs\code-master-template.csv.

  Run:  powershell -ExecutionPolicy Bypass -File tools\make-sample-data.ps1
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'sample_data'
New-Item -ItemType Directory -Force $out | Out-Null

function Esc([string]$s) { [System.Security.SecurityElement]::Escape($s) }
function ColName([int]$i) { $s = ''; $i++; while ($i -gt 0) { $m = ($i - 1) % 26; $s = [char](65 + $m) + $s; $i = [math]::Floor(($i - $m) / 26) }; $s }

# Writes an .xlsx. $rows: array of arrays. Cell = string | double | @{date=[datetime]} | $null
function Write-Xlsx([string]$path, [string]$sheetName, $rows) {
  $sst = New-Object System.Collections.Generic.List[string]
  $sstIdx = @{}
  $sb = New-Object System.Text.StringBuilder
  [void]$sb.Append('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>')
  for ($r = 0; $r -lt $rows.Count; $r++) {
    [void]$sb.Append("<row r=`"$($r + 1)`">")
    $row = $rows[$r]
    for ($c = 0; $c -lt $row.Count; $c++) {
      $v = $row[$c]; $ref = (ColName $c) + ($r + 1)
      if ($null -eq $v -or ($v -is [string] -and $v -eq '')) { continue }
      if ($v -is [hashtable]) {
        $serial = ($v.date - [datetime]'1899-12-30').TotalDays
        [void]$sb.Append("<c r=`"$ref`" s=`"1`"><v>$serial</v></c>")
      } elseif ($v -is [string]) {
        if (-not $sstIdx.ContainsKey($v)) { $sstIdx[$v] = $sst.Count; $sst.Add($v) }
        [void]$sb.Append("<c r=`"$ref`" t=`"s`"><v>$($sstIdx[$v])</v></c>")
      } else {
        [void]$sb.Append("<c r=`"$ref`"><v>$(([double]$v).ToString([Globalization.CultureInfo]::InvariantCulture))</v></c>")
      }
    }
    [void]$sb.Append('</row>')
  }
  [void]$sb.Append('</sheetData></worksheet>')
  $sstXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' + $sst.Count + '" uniqueCount="' + $sst.Count + '">' + (($sst | ForEach-Object { '<si><t xml:space="preserve">' + (Esc $_) + '</t></si>' }) -join '') + '</sst>'
  $files = [ordered]@{
    '[Content_Types].xml' = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'
    '_rels/.rels' = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
    'xl/workbook.xml' = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + (Esc $sheetName) + '" sheetId="1" r:id="rId1"/></sheets></workbook>'
    'xl/_rels/workbook.xml.rels' = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'
    'xl/styles.xml' = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>'
    'xl/worksheets/sheet1.xml' = $sb.ToString()
    'xl/sharedStrings.xml' = $sstXml
  }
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

# Deterministic pseudo-random numbers
[long]$script:seed = 20261129
function Rnd([int]$n) { $script:seed = ([long]$script:seed * [long]1103515245 + [long]12345) % [long]2147483648; [int]($script:seed % $n) }

$products = 1..12 | ForEach-Object { [pscustomobject]@{ sku = ('SAMPLE-SKU-{0:D3}' -f $_); name = "Sample Product $_"; cat = @('Sample Category A', 'Sample Category B', 'Sample Category C')[$_ % 3]; cost = [math]::Round(40 + 13.5 * $_, 2) } }
# TEST-ONLY code IDs (sequence 99). Plus deliberately bad cases: empty, unknown code, RTV, Pull Back.
$codePool = @('RCV-L99', 'RCV-L99', 'PCK-L99', 'PCK-L99', 'CYC-L99', 'CYC-G99', 'CYC-G99', 'INV-L99', 'RET-G99', 'VEN-L99', '', 'XYZ-L01', 'RTV', 'Pull Back')

$moves = New-Object System.Collections.Generic.List[object]
$moves.Add(@('Date', 'Reference', 'Internal Reference', 'Product', 'Product Category', 'Quantity', 'Unit Cost', 'Shrinkage Code'))
$start = [datetime]'2026-10-31'; $n = 0
for ($d = 0; $d -lt 28; $d++) {
  $day = $start.AddDays($d)
  for ($i = 0; $i -lt 5; $i++) {
    $n++
    $p = $products[(Rnd 12)]
    $code = $codePool[(Rnd $codePool.Count)]
    $qty = [double](1 + (Rnd 9))
    $cost = [object]$p.cost
    $cat = $p.cat
    if ($n % 23 -eq 0) { $cost = '' }        # Missing Cost cases
    if ($n % 37 -eq 0) { $cat = '' }         # Missing category case
    $moves.Add(@($day.AddHours(8 + $i).ToString('yyyy-MM-dd HH:mm:ss'), ('SAMPLE/ADJ/{0:D5}' -f $n), $p.sku, $p.name, $cat, $qty, $cost, $code))
  }
}
$moves.Add(@('', 'SAMPLE/ADJ/BAD-DATE', 'SAMPLE-SKU-001', 'Sample Product 1', 'Sample Category B', 2.0, 53.5, 'RCV-L99'))   # cannot be placed
Write-Xlsx (Join-Path $out 'SAMPLE-move-history.xlsx') 'Moves' $moves

$snaps = New-Object System.Collections.Generic.List[object]
$snaps.Add(@('Date', 'Product Category', 'Total Value'))
for ($d = 0; $d -lt 28; $d++) {
  $day = $start.AddDays($d)
  if ($day.ToString('yyyy-MM-dd') -in @('2026-11-12', '2026-11-19')) { continue }   # deliberately missing snapshots
  foreach ($c in @('Sample Category A', 'Sample Category B', 'Sample Category C')) {
    $snaps.Add(@(@{ date = $day }, $c, [double](400000 + 2500 * $d + 1000 * (Rnd 50))))
  }
}
Write-Xlsx (Join-Path $out 'SAMPLE-stock-snapshots.xlsx') 'Valuation' $snaps

$hdr = 'Code ID,Operation Group,Code Description,Detailed Explanation,How to Use This Code,Responsible Department,Adjustment Type,Approval Required,Status'
$t = 'TEST ONLY - not a shrinkage code'
$cm = @($hdr,
  "RCV-L99,Receiving,$t (test loss),$t,$t,Receiving,Loss,No,Active",
  "PCK-L99,Picking,$t (test loss),$t,$t,Warehouse Operations,Loss,No,Active",
  "CYC-L99,Cycle Count,$t (test loss),$t,$t,Inventory Control,Loss,Yes,Active",
  "CYC-G99,Cycle Count,$t (test gain),$t,$t,Inventory Control,Gain,Yes,Active",
  "INV-L99,Inventory,$t (test loss),$t,$t,Inventory Control,Loss,No,Inactive",
  "RET-G99,Returns,$t (test gain),$t,$t,Returns,Gain,No,Active",
  "VEN-L99,Receiving,$t (deliberately INVALID: prefix/group mismatch),$t,$t,Purchasing,Loss,No,Active")
[System.IO.File]::WriteAllLines((Join-Path $out 'TEST-ONLY-code-master.csv'), $cm, (New-Object System.Text.UTF8Encoding($true)))
Write-Output "Sample files written to $out"
