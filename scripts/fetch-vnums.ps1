# Finds the wiki item number (vnum) of every material, scroll and other named thing that has an icon (the database's
# "icons" row) but is not an item with an "id" of its own, using the wiki's search, and writes supabase-vnums.sql, which
# replaces the "vnums" row. Run that in the Supabase SQL Editor.
# The hover card (src/components/WikiTip.jsx) uses these numbers to fetch the wiki's tooltip.
#
# Run from the repo folder:  powershell -ExecutionPolicy Bypass -File scripts\fetch-vnums.ps1
# Names the wiki does not know are listed at the end; add them by hand to the SQL if needed. So are names the row has
# now that this run did not find: running the SQL removes them.

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'server-file.ps1')
$api = 'https://wiki.verzum.to/api/wiki/search?q={0}&lang=en&exact=1'
$delayMs = 200

# --- 1. Names with an icon, minus the equipment that already has an id -----------------------------------------
$server = Get-ServerFile
$withId = New-Object 'System.Collections.Generic.HashSet[string]'
foreach ($it in Get-ServerItems $server) { if ([int]$it['id'] -gt 0) { [void]$withId.Add($it['n']) } }
$cells = (Get-SettingValue $server 'icons')['cells']
$names = @($cells.Keys | Where-Object { -not $withId.Contains($_) } | Sort-Object -Unique -CaseSensitive)
Write-Host "$($names.Count) names to look up"

# --- 2. Ask the wiki -------------------------------------------------------------------------------------------
$found = New-Object System.Collections.Specialized.OrderedDictionary   # unlike [ordered]@{}, capitals count
$missing = New-Object System.Collections.Generic.List[string]
foreach ($n in $names) {
  # "Fishing pole +0" style names: look up the name without the level
  $q = $n -replace ' \+\d+$', ''
  $r = $null
  for ($try = 1; $try -le 3; $try++) {
    try { $r = Invoke-RestMethod -Uri ($api -f [uri]::EscapeDataString($q)) -TimeoutSec 20; break }
    catch { if ($try -eq 3) { Write-Warning "$n : $($_.Exception.Message)" }; Start-Sleep -Seconds (2 * $try) }
  }
  $hit = $null
  if ($r -and $r.ok) {
    foreach ($g in $r.groups) { if ($g.key -ne 'items') { continue }
      foreach ($it in $g.items) { if (-not $hit -and ([string]$it.name).ToLower() -eq $n.ToLower()) { $hit = $it } } }
    if (-not $hit) { foreach ($g in $r.groups) { if ($g.key -ne 'items') { continue }
      foreach ($it in $g.items) { if (-not $hit -and ([string]$it.name).ToLower() -eq $q.ToLower()) { $hit = $it } } } }
  }
  if ($hit) { $found[$n] = [int]$hit.vnum } else { $missing.Add($n) }
  Start-Sleep -Milliseconds $delayMs
}

# --- 3. Write supabase-vnums.sql --------------------------------------------------------------------------------
Write-SettingSql 'vnums' (ConvertTo-ServerJson $found) 'supabase-vnums.sql'
Write-Host "$($found.Count) found"
$dropped = @((Get-SettingValue $server 'vnums').Keys | Where-Object { -not $found.Contains($_) })
if ($dropped.Count) { Write-Warning "In the database now but not in the SQL: $($dropped -join ', ')" }
if ($missing.Count) { Write-Host "Not found on the wiki ($($missing.Count)):"; $missing | ForEach-Object { Write-Host "  $_" } }
