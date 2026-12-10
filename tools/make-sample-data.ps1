<#
  Generates FAKE sample files in sample_data\ for the real-data dashboard (Reference Codes v2).
  Use them with the "TEST sample files" mapping profile (dashboard\test-profile.js).
  All headers and location names are made up and marked TEST. Nothing here is Odoo data.

  Run:  powershell -ExecutionPolicy Bypass -File tools\make-sample-data.ps1
#>
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'xlsx-writer.ps1')
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'sample_data'
New-Item -ItemType Directory -Force $out | Out-Null

[long]$script:seed = 20261129
function Rnd([int]$n) { $script:seed = ([long]$script:seed * [long]1103515245 + [long]12345) % [long]2147483648; [int]($script:seed % $n) }

$products = 1..12 | ForEach-Object { [pscustomobject]@{ sku = ('SAMPLE-SKU-{0:D3}' -f $_); name = "Sample Product $_"; cat = @('Sample Category A', 'Sample Category B', 'Sample Category C')[$_ % 3]; cost = [math]::Round(40 + 13.5 * $_, 2) } }
$refs = @('VEN', 'RCV', 'PUT', 'PCK', 'CYC', 'RET', 'INV')
$bins = @('TEST-WH/Stock/A-01', 'TEST-WH/Stock/A-02', 'TEST-WH/Stock/B-01', 'TEST-WH/Stock/C-03')

$hdr = @('TEST Date', 'TEST Reference', 'TEST SKU', 'TEST Product', 'TEST Category', 'TEST Quantity', 'TEST Unit Cost', 'TEST From', 'TEST To', 'TEST Operation Type', 'Operation Reference')
$moves = New-Object System.Collections.Generic.List[object]
$moves.Add($hdr)
$start = [datetime]'2026-10-31'; $n = 0
function Add-Move($date, $p, $qty, $cost, $from, $to, $opType, $ref, $cat = $null) {
  $script:n++
  if ($null -eq $cat) { $cat = $p.cat }
  $script:moves.Add(@($date, ('TEST/ADJ/{0:D5}' -f $script:n), $p.sku, $p.name, $cat, $qty, $cost, $from, $to, $opType, $ref))
}
# Regular lines: 28 days x 5
for ($d = 0; $d -lt 28; $d++) {
  $day = $start.AddDays($d)
  for ($i = 0; $i -lt 5; $i++) {
    $p = $products[(Rnd 12)]
    $qty = [double](1 + (Rnd 9))
    $cost = [object]$p.cost
    $bin = $bins[(Rnd $bins.Count)]
    $isLoss = (Rnd 10) -lt 7
    $from = if ($isLoss) { $bin } else { 'TEST-ADJ' }
    $to = if ($isLoss) { 'TEST-ADJ' } else { $bin }
    if ((($n + 1) % 23) -eq 0) { $cost = '' }   # Missing Cost
    Add-Move ($day.AddHours(8 + $i).ToString('yyyy-MM-dd HH:mm:ss')) $p $qty $cost $from $to 'TEST Inventory Adjustment' $refs[(Rnd 7)]
  }
}
# Deliberate edge cases (all on 2026-11-24, week Sat 21 – Fri 27 Nov)
$e = '2026-11-24 15:00:00'; $p1 = $products[0]; $p2 = $products[4]
Add-Move $e $p1 2 $p1.cost 'TEST-WH/Stock/A-01' 'TEST-ADJ' 'TEST Inventory Adjustment' ''          # blank reference  -> counted, No valid reference
Add-Move $e $p1 3 $p1.cost 'TEST-WH/Stock/A-01' 'TEST-ADJ' 'TEST Inventory Adjustment' 'rcv'       # lowercase        -> counted, invalid value
Add-Move $e $p2 4 $p2.cost 'TEST-ADJ' 'TEST-WH/Stock/B-01' 'TEST Inventory Adjustment' 'RCV-1'     # invalid (gain)   -> counted, invalid value
Add-Move $e $p2 1 $p2.cost 'TEST-WH/Stock/A-02' 'TEST-ADJ' 'TEST Inventory Adjustment' 'RTV'       # "RTV" typed as reference -> NOT an RTV line; counted, invalid value
Add-Move $e $p1 5 $p1.cost 'TEST-WH/Stock/A-01' 'TEST-WH/Stock/B-01' 'TEST Internal Transfer' 'PUT' # WH -> WH        -> excluded
Add-Move $e $p1 5 $p1.cost 'TEST-ADJ' 'TEST-ADJ' 'TEST Inventory Adjustment' 'CYC'                 # ADJ -> ADJ      -> excluded
Add-Move $e $p1 2 $p1.cost 'TEST-WH/Stock/A-01' 'TEST-Partner/Vendor' 'TEST Receipt' 'VEN'         # neither         -> excluded
Add-Move $e $p1 2 $p1.cost '' 'TEST-ADJ' 'TEST Inventory Adjustment' 'PCK'                          # source missing  -> excluded
Add-Move $e $p1 2 $p1.cost 'TEST-WH/ADJ-Temp' 'TEST-WH/Stock/A-01' 'TEST Inventory Adjustment' 'PCK' # ambiguous     -> excluded
Add-Move $e $p2 0 $p2.cost 'TEST-WH/Stock/A-01' 'TEST-ADJ' 'TEST Inventory Adjustment' 'PCK'       # qty 0           -> excluded
Add-Move $e $p2 -3 $p2.cost 'TEST-WH/Stock/A-01' 'TEST-ADJ' 'TEST Inventory Adjustment' 'PCK'      # qty negative    -> excluded
Add-Move $e $p2 '' $p2.cost 'TEST-WH/Stock/A-01' 'TEST-ADJ' 'TEST Inventory Adjustment' 'PCK'      # qty blank       -> excluded
Add-Move $e $p2 6 '' 'TEST-WH/Stock/A-01' 'TEST-ADJ' 'TEST Inventory Adjustment' 'PCK'             # Missing Cost loss -> line counted, no cost
Add-Move $e $p2 2 '' 'TEST-ADJ' 'TEST-WH/Stock/A-01' 'TEST Inventory Adjustment' ''                # Missing Cost gain, no reference
Add-Move $e $p1 7 $p1.cost 'TEST-WH/Stock/A-01' 'TEST-ADJ' 'TEST RTV' 'RCV'                        # RTV with adjustment-like locations -> RTV report only
Add-Move $e $p2 9 $p2.cost 'TEST-WH/Stock/A-01' 'TEST-Partner/Vendor' 'TEST RTV' ''                 # normal RTV
Add-Move $e $p2 0 $p2.cost 'TEST-WH/Stock/A-01' 'TEST-Partner/Vendor' 'TEST RTV' ''                 # RTV qty 0 -> flagged in RTV report
Add-Move $e $p1 12 $p1.cost 'TEST-Store/Returns' 'TEST-WH/Stock/A-02' 'TEST Pull Back' ''          # Pull Back
Add-Move $e $p1 4 '' 'TEST-Store/Returns' 'TEST-WH/Stock/A-02' 'TEST Pull Back' ''                 # Pull Back Missing Cost
Add-Move $e $p2 3 $p2.cost 'TEST-WH/Stock/A-01' 'TEST-ADJ' 'TEST Inventory Adjustment' 'INV'       # INV is Inactive in the TEST master -> counted + flagged
Add-Move $e $p1 2 $p1.cost 'TEST-WH/Stock/A-01' 'TEST-ADJ' 'TEST Inventory Adjustment' 'RET' ''    # missing category
Add-Move '' $p1 2 $p1.cost 'TEST-WH/Stock/A-01' 'TEST-ADJ' 'TEST Inventory Adjustment' 'RCV'       # no date -> cannot be placed
Write-Xlsx (Join-Path $out 'SAMPLE-move-history.xlsx') @(@{ name = 'Moves'; rows = $moves })

# Snapshots (unchanged design): one row per category per day; 2026-11-12 and 2026-11-19 missing
$script:seed = 77
$snaps = New-Object System.Collections.Generic.List[object]
$snaps.Add(@('Date', 'Product Category', 'Total Value'))
for ($d = 0; $d -lt 28; $d++) {
  $day = $start.AddDays($d)
  if ($day.ToString('yyyy-MM-dd') -in @('2026-11-12', '2026-11-19')) { continue }
  foreach ($c in @('Sample Category A', 'Sample Category B', 'Sample Category C')) { $snaps.Add(@(@{ date = $day }, $c, [double](400000 + 2500 * $d + 1000 * (Rnd 50)))) }
}
Write-Xlsx (Join-Path $out 'SAMPLE-stock-snapshots.xlsx') @(@{ name = 'Valuation'; rows = $snaps })

# TEST-ONLY Reference Masters
$utf8 = New-Object System.Text.UTF8Encoding($true)
[IO.File]::WriteAllLines((Join-Path $out 'TEST-ONLY-reference-master.csv'), @(
  'Reference Code,Description,Status',
  'VEN,TEST - Vendors,Active', 'RCV,TEST - Receiving,Active', 'PUT,TEST - Putaway,Active', 'PCK,TEST - Picking,Active',
  'CYC,TEST - Cycle Count,Active', 'RET,TEST - Returns,Active', 'INV,TEST - Inventory (Inactive to test history rule),Inactive'), $utf8)
[IO.File]::WriteAllLines((Join-Path $out 'TEST-ONLY-reference-master-BROKEN.csv'), @(
  'Reference Code,Description,Status',
  'VEN,,Active',                      # empty description -> warning only
  'RCV,TEST - Receiving,Active',
  'PCK,TEST - Picking,Active',
  'PCK,TEST - Picking duplicate,Active', # duplicate -> PCK unavailable
  'CYC,TEST - Cycle Count,Retired',   # invalid status -> CYC unavailable
  'RET,TEST - Returns,Active',
  'INV,TEST - Inventory,Active',
  'ABC,TEST - not a valid code,Active'), $utf8) # extra code -> row ignored; PUT missing
Write-Output "Sample files written to $out"
