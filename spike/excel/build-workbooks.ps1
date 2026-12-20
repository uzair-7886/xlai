<#
  Builds the synthetic calculator corpus with real Microsoft Excel (COM automation).
  Input : spike/build/specs/*.json   (written by `npm run corpus:specs`)
  Output: fixtures/workbooks/synthetic/<id>.xlsx  (genuine Excel files with Excel-computed cached values)

  Usage: powershell -NoProfile -ExecutionPolicy Bypass -File excel/build-workbooks.ps1 [-Only <id>]
#>
param(
  [string]$SpecDir = (Join-Path $PSScriptRoot '..\build\specs'),
  [string]$OutDir = (Join-Path $PSScriptRoot '..\..\fixtures\workbooks\synthetic'),
  [string]$Only = ''
)
$ErrorActionPreference = 'Stop'
$SpecDir = (Resolve-Path $SpecDir).Path
New-Item -ItemType Directory -Force $OutDir | Out-Null
$OutDir = (Resolve-Path $OutDir).Path

$xlCalculationManual = -4135
$xlCalculationAutomatic = -4105
$xlOpenXMLWorkbook = 51
$Missing = [System.Reflection.Missing]::Value

function Convert-HexToBgr([string]$hex) {
  $r = [Convert]::ToInt32($hex.Substring(0, 2), 16)
  $g = [Convert]::ToInt32($hex.Substring(2, 2), 16)
  $b = [Convert]::ToInt32($hex.Substring(4, 2), 16)
  return $r + 256 * $g + 65536 * $b
}

function Set-Style($rng, $st) {
  if ($null -eq $st) { return }
  if ($st.b) { $rng.Font.Bold = $true }
  if ($st.i) { $rng.Font.Italic = $true }
  if ($st.sz) { $rng.Font.Size = [double]$st.sz }
  if ($st.fill) { $rng.Interior.Color = Convert-HexToBgr ([string]$st.fill) }
  if ($st.fmt) { $rng.NumberFormat = [string]$st.fmt }
  if ($st.unlocked) { $rng.Locked = $false }
  if ($st.border) { [void]$rng.BorderAround(1, 2) }
  if ($st.wrap) { $rng.WrapText = $true }
}

function Set-Cell($ws, $op) {
  $rng = $ws.Range([string]$op.r)
  try {
    switch ([string]$op.k) {
      'f' { $rng.Formula2 = [string]$op.v }
      'n' { $rng.Value2 = [double]$op.v }
      'b' { $rng.Value2 = [bool]$op.v }
      's' {
        $rng.Value2 = [string]$op.v
        # Excel coerces number-/date-looking text; force it back to text with a quote prefix.
        if (-not ($rng.Value2 -is [string])) { $rng.Value2 = "'" + [string]$op.v }
      }
      'null' { }
    }
  } catch {
    throw "Cell $($ws.Name)!$($op.r) <- '$($op.v)': $($_.Exception.Message)"
  }
  Set-Style $rng $op.st
}

$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false
$xl.DisplayAlerts = $false
$xl.ScreenUpdating = $false
"Excel $($xl.Version) build $($xl.Build)"

$built = 0
try {
  foreach ($file in Get-ChildItem $SpecDir -Filter *.json | Sort-Object Name) {
    $spec = Get-Content $file.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($Only -and $spec.id -ne $Only) { continue }
    $sw = [Diagnostics.Stopwatch]::StartNew()
    $wb = $xl.Workbooks.Add()
    $xl.Calculation = $xlCalculationManual
    try {
      $sheets = @($spec.sheets)
      while ($wb.Worksheets.Count -lt $sheets.Count) {
        [void]$wb.Worksheets.Add($Missing, $wb.Worksheets.Item($wb.Worksheets.Count))
      }
      while ($wb.Worksheets.Count -gt $sheets.Count) { $wb.Worksheets.Item($wb.Worksheets.Count).Delete() }
      for ($i = 0; $i -lt $sheets.Count; $i++) { $wb.Worksheets.Item($i + 1).Name = $sheets[$i].name }

      foreach ($n in @($spec.names)) { if ($n) { [void]$wb.Names.Add([string]$n.name, [string]$n.ref) } }

      # Constants first, then formulas, so validation/fill order never matters.
      foreach ($sh in $sheets) {
        $ws = $wb.Worksheets.Item([string]$sh.name)
        foreach ($p in $sh.widths.PSObject.Properties) { $ws.Range("$($p.Name):$($p.Name)").ColumnWidth = [double]$p.Value }
        foreach ($op in @($sh.ops)) { if ($op -and $op.k -ne 'f') { Set-Cell $ws $op } }
      }
      foreach ($sh in $sheets) {
        $ws = $wb.Worksheets.Item([string]$sh.name)
        foreach ($op in @($sh.ops)) { if ($op -and $op.k -eq 'f') { Set-Cell $ws $op } }
        foreach ($fl in @($sh.fills)) {
          if (-not $fl) { continue }
          $rng = $ws.Range([string]$fl.r)
          try { $rng.Formula2 = [string]$fl.f } catch { throw "Fill $($sh.name)!$($fl.r) <- '$($fl.f)': $($_.Exception.Message)" }
          Set-Style $rng $fl.st
        }
        foreach ($m in @($sh.merges)) { if ($m) { [void]$ws.Range([string]$m).Merge() } }
        foreach ($v in @($sh.validations)) {
          if (-not $v) { continue }
          $val = $ws.Range([string]$v.r).Validation
          $val.Delete()
          switch ([string]$v.type) {
            'list' { [void]$val.Add(3, 1, 1, [string]$v.formula1) }
            'whole' { [void]$val.Add(1, 1, 1, [string]$v.min, [string]$v.max) }
            'decimal' { [void]$val.Add(2, 1, 1, [string]$v.min, [string]$v.max) }
          }
          if ($v.prompt) { $val.InputMessage = [string]$v.prompt; $val.ShowInput = $true }
        }
        foreach ($nt in @($sh.notes)) { if ($nt) { [void]$ws.Range([string]$nt.r).AddComment([string]$nt.text) } }
      }

      $xl.Calculation = $xlCalculationAutomatic
      $xl.CalculateFullRebuild()

      # Protection and visibility last (protecting earlier would block the writes above).
      foreach ($sh in $sheets) {
        $ws = $wb.Worksheets.Item([string]$sh.name)
        if ($sh.protect) { $ws.Protect() }
      }
      $wb.Worksheets.Item(1).Activate()
      foreach ($sh in $sheets) { if ($sh.hidden) { $wb.Worksheets.Item([string]$sh.name).Visible = 0 } }

      $out = Join-Path $OutDir ([string]$spec.file)
      if (Test-Path $out) { Remove-Item $out -Force }
      $wb.SaveAs($out, $xlOpenXMLWorkbook)
      $built++
      "{0,-28} built in {1,6:N0} ms" -f $spec.id, $sw.ElapsedMilliseconds
    } catch {
      Write-Host "FAILED $($spec.id): $($_.Exception.Message)" -ForegroundColor Red
      Write-Host $_.ScriptStackTrace
      throw
    } finally {
      try { $wb.Close($false) } catch { Write-Host "Close failed: $($_.Exception.Message)" }
    }
  }
} finally {
  try { $xl.Quit() } catch { Write-Host "Quit failed: $($_.Exception.Message)" }
  [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($xl)
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}
"Built $built workbook(s) into $OutDir"
