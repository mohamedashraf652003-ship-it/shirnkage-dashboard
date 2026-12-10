<#
  Builds templates\adjustment-import-template.xlsx and templates\reference-master-template.csv.
  The Operation Reference dropdown is a CONVENIENCE ONLY: the dashboard validates every value itself.

  Run:  powershell -ExecutionPolicy Bypass -File tools\make-import-template.ps1
#>
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'xlsx-writer.ps1')
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'templates'
New-Item -ItemType Directory -Force $out | Out-Null

$codes = @(@('VEN', 'Vendors'), @('RCV', 'Receiving'), @('PUT', 'Putaway'), @('PCK', 'Picking'), @('CYC', 'Cycle Count'), @('RET', 'Returns'), @('INV', 'Inventory'))

$adjust = @(, @('Operation Reference'))
$instr = @(
  @('Adjustment import template - Warehouse Shrinkage Dashboard (Reference Codes v2)'),
  @('STATUS: The 7 Reference Codes are PROPOSED and pending management approval.'),
  @(''),
  @('How to use'),
  @('1. Export the adjustment / move history from Odoo as XLSX (exact export columns still to be confirmed - H1).'),
  @('2. Paste the whole Odoo export, including its header row, into the Adjustments sheet next to the Operation Reference column. Do not rename the Odoo headers.'),
  @('   Column position does not matter: the dashboard finds every column by its header. The only requirement is a column headed exactly "Operation Reference".'),
  @('3. In the Operation Reference column, choose the Reference Code for each adjustment line (a dropdown is provided in this template).'),
  @('   Assign the code of the operational process responsible for the adjustment (R3). Never guess: if unknown, leave it blank; it is flagged for follow-up (R3, R4).'),
  @('4. Save as .xlsx and load it in the dashboard as file 1 (Adjustment / move history).'),
  @(''),
  @('Important rules'),
  @('- Operation Reference is used for grouping only. It never decides Loss or Gain.'),
  @('- Loss / Gain is decided only by the Odoo Source and Destination locations: Warehouse -> ADJ = Loss, ADJ -> Warehouse = Gain.'),
  @('- The dropdown is a convenience only. Pasted or typed values are validated again by the dashboard on import.'),
  @('- Allowed values are exactly VEN, RCV, PUT, PCK, CYC, RET, INV (upper case). Anything else, including blanks, is flagged "No valid reference".'),
  @('- Lines with no valid reference still count in the KPIs when their direction is valid, and are listed under Unclassified Adjustments for correction.'),
  @('- RTV and Pull Back are not Reference Codes. They are recognised from Odoo data and reported separately.'),
  @('- Do not change quantities, costs or locations exported from Odoo (owner rule: do not modify historical adjustment records).'),
  @(''),
  @('DEMO example (not real data):'),
  @('Operation Reference', '[Odoo columns as exported ...]'),
  @('PCK', '[a line moved from a warehouse location to the ADJ location -> Loss, grouped under PCK]'),
  @(''),
  @('Note: in this template the Operation Reference column is placed in column A for convenience only. Any position works.')
)
$refSheet = @(, @('Reference Code', 'Description')) + ($codes | ForEach-Object { , @($_[0], $_[1]) })

Write-Xlsx (Join-Path $out 'adjustment-import-template.xlsx') @(
  @{ name = 'Adjustments'; rows = $adjust; widths = @(22); boldHeader = $true
     validations = @(@{ sqref = 'A2:A50000'; list = 'VEN,RCV,PUT,PCK,CYC,RET,INV'; title = 'Operation Reference'; prompt = 'Choose one of the 7 Reference Codes.'; message = 'Only VEN, RCV, PUT, PCK, CYC, RET or INV are allowed.' }) },
  @{ name = 'Instructions'; rows = $instr; widths = @(130) },
  @{ name = 'Reference Codes'; rows = $refSheet; widths = @(18, 24); boldHeader = $true }
)

$csv = @('Reference Code,Description,Status') + ($codes | ForEach-Object { "$($_[0]),$($_[1]),Active" })
[IO.File]::WriteAllLines((Join-Path $out 'reference-master-template.csv'), $csv, (New-Object System.Text.UTF8Encoding($true)))
Write-Output "Templates written to $out"
