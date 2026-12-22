# Finds the wiki item number (vnum) of every material, scroll and other named thing that has an icon (the database's
# "icons" row) but is not an item with an "id" of its own, using the wiki's search, and writes supabase-vnums.sql, which
# replaces the "vnums" row. Run that in the Supabase SQL Editor.
# The hover card (src/components/WikiTip.jsx) uses these numbers to fetch the wiki's tooltip.
#
# Run from the repo folder:  powershell -ExecutionPolicy Bypass -File scripts\fetch-vnums.ps1
# The SQL never drops a name: one the wiki does not return keeps the number the row has now. If any request to the wiki
# fails, nothing is written. Read the summary at the end before running the SQL. Names the wiki does not know and the row
# does not have are listed above it; add them by hand to the SQL if needed.

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'server-file.ps1')
Remove-OldSql 'supabase-vnums.sql'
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
$missing = New-Object System.Collections.Generic.List[string]   # the wiki answered and has no such item
$failed = New-Object System.Collections.Generic.List[string]    # the request failed
foreach ($n in $names) {
  # "Fishing pole +0" style names: look up the name without the level
  $q = $n -replace ' \+\d+$', ''
  $r = $null
  for ($try = 1; $try -le 3; $try++) {
    try {
      $answer = Invoke-RestMethod -Uri ($api -f [uri]::EscapeDataString($q)) -TimeoutSec 20
      # anything else, such as an error page, does not say that there is no such item
      if ($answer.ok -ne $true -or $null -eq $answer.groups) { throw 'The answer is not a search result' }
      $r = $answer
      break
    }
    catch {
      if ($try -eq 3) { Write-Warning "$n : $($_.Exception.Message)" } else { Start-Sleep -Seconds (2 * $try) }
    }
  }
  if (-not $r) { $failed.Add($n); continue }
  $hit = $null
  foreach ($g in $r.groups) { if ($g.key -ne 'items') { continue }
    foreach ($it in $g.items) { if (-not $hit -and ([string]$it.name).ToLower() -eq $n.ToLower()) { $hit = $it } } }
  if (-not $hit) { foreach ($g in $r.groups) { if ($g.key -ne 'items') { continue }
    foreach ($it in $g.items) { if (-not $hit -and ([string]$it.name).ToLower() -eq $q.ToLower()) { $hit = $it } } } }
  if ($hit) { $found[$n] = [int]$hit.vnum } else { $missing.Add($n) }
  Start-Sleep -Milliseconds $delayMs
}

# --- 3. Write supabase-vnums.sql --------------------------------------------------------------------------------
if ($failed.Count) { throw "$($failed.Count) of $($names.Count) requests to the wiki failed: supabase-vnums.sql was NOT written. Run the script again later." }

# what the row holds now is the starting point: the wiki can add to it and correct it
$current = Get-SettingValue $server 'vnums' -Optional
if ($null -eq $current) { $current = New-Object 'System.Collections.Generic.Dictionary[string,object]' }
$unchanged = 0; $new = @(); $changed = @()
foreach ($n in $found.Keys) {
  if (-not $current.ContainsKey($n)) { $new += $n }
  elseif ($current[$n] -ne $found[$n]) { $changed += "${n}: $($current[$n]) -> $($found[$n])" }
  else { $unchanged++ }
}
$kept = @($current.Keys | Where-Object { -not $found.Contains($_) } | Sort-Object -CaseSensitive)
foreach ($n in $kept) { $found[[string]$n] = $current[$n] }

$unknown = @($missing | Where-Object { -not $current.ContainsKey($_) })
if ($unknown.Count) { Write-Host "Not found on the wiki and not in the row ($($unknown.Count)):"; $unknown | ForEach-Object { Write-Host "  $_" } }
Write-Host ""
Write-Host "Summary: $($found.Count) numbers for the row"
Write-Host "  Unchanged: $unchanged"
Write-Host "  New: $($new.Count)"; $new | ForEach-Object { Write-Host "    $_" }
Write-Host "  Changed: $($changed.Count)"; $changed | ForEach-Object { Write-Host "    $_" }
Write-Host "  Kept from the row, the wiki did not return them: $($kept.Count)"; $kept | ForEach-Object { Write-Host "    $_" }
Write-SettingSql 'vnums' (ConvertTo-ServerJson $found) 'supabase-vnums.sql'
