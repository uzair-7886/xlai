<#
  Records Excel's own answers for every formula cell, for the file as saved (case 0) and for each
  input case in the <name>.cases.json sidecar (cases 1..n). This is the ground truth the engines are
  scored against.

  Output: <name>.expected.tsv next to each workbook, one line per value:
     case <TAB> Sheet!A1 <TAB> kind (f=formula cell, s=spilled cell) <TAB> type (n/s/b/e/z) <TAB> value

  Usage: powershell -NoProfile -ExecutionPolicy Bypass -File excel/compute-expected.ps1 [-Only <name>] [-Force]
#>
param(
  [string[]]$Dirs = @(
    (Join-Path $PSScriptRoot '..\..\fixtures\workbooks\synthetic'),
    (Join-Path $PSScriptRoot '..\..\fixtures\workbooks\private')
  ),
  [string]$Only = '',
  [switch]$Force
)
$ErrorActionPreference = 'Stop'
$xlCalculationManual = -4135
$inv = [Globalization.CultureInfo]::InvariantCulture

$errorCodes = @{
  -2146826288 = '#NULL!'; -2146826281 = '#DIV/0!'; -2146826273 = '#VALUE!'; -2146826265 = '#REF!'
  -2146826259 = '#NAME?'; -2146826252 = '#NUM!'; -2146826246 = '#N/A'; -2146826245 = '#GETTING_DATA'
  -2146826236 = '#SPILL!'; -2146826226 = '#CALC!'; -2146826235 = '#BLOCKED!'; -2146826234 = '#CONNECT!'
  -2146826233 = '#BUSY!'; -2146826232 = '#FIELD!'; -2146826230 = '#UNKNOWN!'; -2146826231 = '#PYTHON!'
}
# Functions whose result can spill; only these anchors are checked for HasSpill (one COM call each).
$spillRe = '(?i)(FILTER|SORT|SORTBY|UNIQUE|SEQUENCE|RANDARRAY|TRANSPOSE|TOCOL|TOROW|VSTACK|HSTACK|TAKE|DROP|CHOOSECOLS|CHOOSEROWS|EXPAND|WRAPROWS|WRAPCOLS|TEXTSPLIT|MMULT|FREQUENCY|MUNIT|LINEST|GROUPBY|PIVOTBY)\(|#'

function ColName([int]$n) {
  $s = ''
  while ($n -gt 0) { $m = ($n - 1) % 26; $s = [char](65 + $m) + $s; $n = [math]::Floor(($n - 1) / 26) }
  return $s
}

function Escape([string]$s) { return $s.Replace('\', '\\').Replace("`t", '\t').Replace("`r", '\r').Replace("`n", '\n') }

function Format-Value($v) {
  if ($null -eq $v) { return @('z', '') }
  if ($v -is [string]) { return @('s', (Escape $v)) }
  if ($v -is [bool]) { return @('b', $(if ($v) { '1' } else { '0' })) }
  if ($v -is [int]) {
    $code = $errorCodes[$v]
    if (-not $code) { $code = "#ERR$v" }
    return @('e', $code)
  }
  if ($v -is [double]) { return @('n', $v.ToString('R', $inv)) }
  return @('s', (Escape ([string]$v)))
}

function Collect($wb, [int]$caseIdx, $sb) {
  foreach ($ws in $wb.Worksheets) {
    $ur = $ws.UsedRange
    $r0 = $ur.Row; $c0 = $ur.Column; $nr = $ur.Rows.Count; $nc = $ur.Columns.Count
    $f = $ur.Formula2; $v = $ur.Value2
    if ($nr * $nc -eq 1) {
      $f1 = New-Object 'object[,]' 2, 2; $f1[1, 1] = $f; $f = $f1
      $v1 = New-Object 'object[,]' 2, 2; $v1[1, 1] = $v; $v = $v1
    }
    $seen = New-Object 'System.Collections.Generic.HashSet[string]'
    for ($i = 1; $i -le $nr; $i++) {
      for ($j = 1; $j -le $nc; $j++) {
        $fx = $f[$i, $j]
        if (-not (($fx -is [string]) -and $fx.StartsWith('='))) { continue }
        $addr = (ColName ($c0 + $j - 1)) + ($r0 + $i - 1)
        if ($seen.Add($addr)) {
          $tv = Format-Value $v[$i, $j]
          [void]$sb.Append("$caseIdx`t$($ws.Name)!$addr`tf`t$($tv[0])`t$($tv[1])`n")
        }
        if ($fx -match $spillRe) {
          $cell = $ws.Cells.Item($r0 + $i - 1, $c0 + $j - 1)
          if ($cell.HasSpill) {
            foreach ($sc in $cell.SpillingToRange.Cells) {
              $saddr = (ColName $sc.Column) + $sc.Row
              if ($saddr -eq $addr) { continue }
              if ($seen.Add($saddr)) {
                $tv = Format-Value $sc.Value2
                [void]$sb.Append("$caseIdx`t$($ws.Name)!$saddr`ts`t$($tv[0])`t$($tv[1])`n")
              }
            }
          }
        }
      }
    }
  }
}

function Set-Input($wb, [string]$ref, $value) {
  $k = $ref.LastIndexOf('!')
  $ws = $wb.Worksheets.Item($ref.Substring(0, $k))
  $rng = $ws.Range($ref.Substring($k + 1))
  if ($null -eq $value) { [void]$rng.ClearContents(); return }
  if ($value -is [string]) { $rng.Value2 = "'" + $value; return }   # quote prefix: always stored as text
  if ($value -is [bool]) { $rng.Value2 = $value; return }
  $rng.Value2 = [double]$value
}

$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false
$xl.DisplayAlerts = $false
$xl.ScreenUpdating = $false
$xl.AskToUpdateLinks = $false
$header = "# excel $($xl.Version) build $($xl.Build)`n# generated $((Get-Date).ToString('s'))`n"
"Excel $($xl.Version) build $($xl.Build)"

$done = 0
try {
  foreach ($dir in $Dirs) {
    if (-not (Test-Path $dir)) { continue }
    foreach ($x in Get-ChildItem $dir -Filter *.xlsx | Where-Object { -not $_.Name.StartsWith('~$') } | Sort-Object Name) {
      $base = [IO.Path]::GetFileNameWithoutExtension($x.Name)
      if ($Only -and $base -ne $Only) { continue }
      $casesPath = Join-Path $x.DirectoryName "$base.cases.json"
      $outPath = Join-Path $x.DirectoryName "$base.expected.tsv"
      if (-not (Test-Path $casesPath)) { Write-Host "SKIP $($x.Name): no $base.cases.json (run npm run corpus:cases)" -ForegroundColor Yellow; continue }
      if (-not $Force -and (Test-Path $outPath)) {
        $outTime = (Get-Item $outPath).LastWriteTime
        if ($outTime -gt $x.LastWriteTime -and $outTime -gt (Get-Item $casesPath).LastWriteTime) { "{0,-28} up to date" -f $base; continue }
      }
      $sidecar = Get-Content $casesPath -Raw -Encoding UTF8 | ConvertFrom-Json
      $sw = [Diagnostics.Stopwatch]::StartNew()
      $wb = $xl.Workbooks.Open($x.FullName, 0, $true)
      try {
        $xl.Calculation = $xlCalculationManual
        foreach ($ws in $wb.Worksheets) { try { $ws.Unprotect() } catch { } }
        $sb = New-Object System.Text.StringBuilder
        [void]$sb.Append($header)
        $xl.CalculateFull()
        Collect $wb 0 $sb
        $ci = 0
        foreach ($case in @($sidecar.cases)) {
          $ci++
          foreach ($p in $case.PSObject.Properties) { Set-Input $wb $p.Name $p.Value }
          $xl.CalculateFull()
          Collect $wb $ci $sb
        }
        [IO.File]::WriteAllText($outPath, $sb.ToString(), (New-Object System.Text.UTF8Encoding $false))
        $done++
        "{0,-28} {1} case(s) in {2,6:N0} ms" -f $base, $ci, $sw.ElapsedMilliseconds
      } catch {
        Write-Host "FAILED $($x.Name): $($_.Exception.Message)" -ForegroundColor Red
        Write-Host $_.ScriptStackTrace
      } finally {
        try { $wb.Close($false) } catch { }
      }
    }
  }
} finally {
  try { $xl.Quit() } catch { Write-Host "Quit failed: $($_.Exception.Message)" }
  [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($xl)
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}
"Wrote expected values for $done workbook(s)"
