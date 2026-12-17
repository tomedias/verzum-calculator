# Reads the wiki's "Fails for Verzum blessing" number for every level of every item in src/data/items.js
# and writes:
#   scripts/out/blessing-raw.csv        one line per item and level, as the wiki gives it
#   supabase-pity-from-wiki.sql         rows for public.vz_pity, ready for the Supabase SQL Editor
#
# Mapping: step L (+L to +L+1) takes the number shown on the +L+1 item, the level you are trying to reach.
# For example the Soul crystal bracelet +9 shows 4, so +8 to +9 is guaranteed after 4 fails. The number on +0 is not used.
#
# Run from the repo folder:  powershell -ExecutionPolicy Bypass -File scripts\fetch-blessing.ps1
# Add -FromCsv to rebuild the SQL from scripts/out/blessing-raw.csv without asking the wiki again.

param([switch]$FromCsv)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$api = 'https://wiki.verzum.to/api/wiki/tip/{0}?lang=en'
$delayMs = 200

# --- 1. Items from items.js -------------------------------------------------------------------------------
$pattern = '"n": "(?<n>(?:[^"\\]|\\.)*)", "id": (?<id>\d+), "cat": "(?<cat>[^"]*)", "cls": "(?<cls>[^"]*)",.*?"mx": (?<mx>\d+)'
$items = foreach ($line in Get-Content -Encoding UTF8 (Join-Path $root 'src\data\items.js')) {
  $m = [regex]::Match($line, $pattern)
  if (-not $m.Success) { continue }
  [pscustomobject]@{
    Name = $m.Groups['n'].Value -replace '\\(.)', '$1'
    Id   = [int]$m.Groups['id'].Value
    Cat  = $m.Groups['cat'].Value
    Cls  = $m.Groups['cls'].Value
    Max  = [int]$m.Groups['mx'].Value
  }
}
$skipped = @($items | Where-Object { $_.Id -le 0 })
$items = @($items | Where-Object { $_.Id -gt 0 })
Write-Host "$($items.Count) items to read ($($skipped.Count) without a vnum skipped: $(($skipped.Name) -join ', '))"

# --- 2. Read the wiki -------------------------------------------------------------------------------------
function Get-Tip([int]$vnum) {
  for ($try = 1; $try -le 3; $try++) {
    try { return Invoke-RestMethod -Uri ($api -f $vnum) -TimeoutSec 20 }
    catch { if ($try -eq 3) { throw }; Start-Sleep -Seconds (2 * $try) }
  }
}

$rows = New-Object System.Collections.Generic.List[object]
$problems = New-Object System.Collections.Generic.List[string]
$outDir = Join-Path $PSScriptRoot 'out'
$n = 0
if ($FromCsv) {
  foreach ($r in Import-Csv -Encoding UTF8 (Join-Path $outDir 'blessing-raw.csv')) {
    $r.wiki_level = [int]$r.wiki_level
    $r.blessing_need = if ($r.blessing_need -eq '') { $null } else { [int]$r.blessing_need }
    $rows.Add($r)
  }
  Write-Host "$($rows.Count) wiki answers read from blessing-raw.csv"
}
foreach ($it in $(if ($FromCsv) { @() } else { $items })) {
  $n++
  Write-Host ("[{0}/{1}] {2}" -f $n, $items.Count, $it.Name)
  for ($lv = 0; $lv -le $it.Max; $lv++) {
    $vnum = $it.Id + $lv
    $need = $null; $wikiName = ''
    try {
      $r = Get-Tip $vnum
      if ($r.ok -and $r.tip) { $need = [int]$r.tip.blessing_need; $wikiName = [string]$r.tip.name }
      else { $problems.Add("$($it.Name) +$lv (vnum $vnum): wiki has no such item") }
    } catch { $problems.Add("$($it.Name) +$lv (vnum $vnum): request failed: $($_.Exception.Message)") }
    if ($wikiName -and $wikiName -ne "$($it.Name) +$lv") {
      $problems.Add("$($it.Name) +$lv (vnum $vnum): wiki calls it '$wikiName'")
    }
    $rows.Add([pscustomobject]@{
      item = $it.Name; category = $it.Cat; class = $it.Cls; vnum = $vnum; wiki_level = $lv
      wiki_name = $wikiName; blessing_need = $need
    })
    Start-Sleep -Milliseconds $delayMs
  }
}

New-Item -ItemType Directory -Force $outDir | Out-Null
if (-not $FromCsv) { $rows | Export-Csv -NoTypeInformation -Encoding UTF8 (Join-Path $outDir 'blessing-raw.csv') }

# --- 3. SQL ---------------------------------------------------------------------------------------------
$values = New-Object System.Collections.Generic.List[string]
$nonZero = 0; $missing = 0
foreach ($it in $items) {
  for ($lv = 0; $lv -lt $it.Max; $lv++) {   # steps 0 .. max-1, each read from the level it reaches
    $r = $rows | Where-Object { $_.item -eq $it.Name -and $_.wiki_level -eq ($lv + 1) } | Select-Object -First 1
    if ($null -eq $r -or $null -eq $r.blessing_need) { $missing++; continue }
    if ($r.blessing_need -gt 0) { $nonZero++ }
    $values.Add(("  ('{0}', {1}, {2})" -f ($it.Name -replace "'", "''"), $lv, $r.blessing_need))
  }
}

$stamp = (Get-Date).ToString('yyyy-MM-dd HH:mm')
$probText = if ($problems.Count) { ($problems | ForEach-Object { "--   $_" }) -join "`n" } else { '--   none' }
$sql = @"
-- "Fails until guaranteed" numbers read from the wiki's "Fails for Verzum blessing" tooltips.
-- Made by scripts/fetch-blessing.ps1 on $stamp. Run it in the Supabase SQL Editor, after supabase-admin-pity.sql.
-- Step L (+L to +L+1) takes the number shown on the +L+1 item (the level being reached).
--
-- $($items.Count) items, $($values.Count) rows, $nonZero of them with a guarantee (above 0), $missing steps the wiki did not answer.
-- Rows an admin has changed on the page (updated_by is filled in) are left alone.
--
-- Problems found while reading the wiki:
$probText

-- The first version of supabase-admin-pity.sql only allowed 1 or more. Allow 0 (no guarantee) as well.
alter table public.vz_pity drop constraint if exists vz_pity_fails_check;
alter table public.vz_pity add constraint vz_pity_fails_check check (fails >= 0);

insert into public.vz_pity (item, level, fails) values
$($values -join ",`n")
on conflict (item, level) do update set fails = excluded.fails
where public.vz_pity.updated_by is null;

-- Rows kept as an admin set them. Check each one against the wiki by hand.
select item, level, fails, updated_by from public.vz_pity where updated_by is not null order by item, level;
"@
[IO.File]::WriteAllText((Join-Path $root 'supabase-pity-from-wiki.sql'), $sql + "`n", (New-Object Text.UTF8Encoding($false)))

Write-Host ""
Write-Host "$($values.Count) rows, $nonZero with a guarantee, $missing missing, $($problems.Count) problems."
$problems | ForEach-Object { Write-Host "  $_" }
