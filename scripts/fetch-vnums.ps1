# Finds the wiki item number (vnum) of every material, scroll and other named thing that has an icon in
# src/data/icons.js but no "id" in src/data/items.js, using the wiki's search, and writes src/data/vnums.js.
# The hover card (src/components/WikiTip.jsx) uses these numbers to fetch the wiki's tooltip.
#
# Run from the repo folder:  powershell -ExecutionPolicy Bypass -File scripts\fetch-vnums.ps1
# Names the wiki does not know are listed at the end; add them by hand to src/data/vnums.js if needed.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$api = 'https://wiki.verzum.to/api/wiki/search?q={0}&lang=en&exact=1'
$delayMs = 200

# --- 1. Names with an icon, minus the equipment that already has an id -----------------------------------------
$names = foreach ($line in Get-Content -Encoding UTF8 (Join-Path $root 'src\data\icons.js')) {
  $m = [regex]::Match($line, '^\s*"(?<n>(?:[^"\\]|\\.)*)":\s*\[')
  if ($m.Success) { $m.Groups['n'].Value -replace '\\(.)', '$1' }
}
$withId = @{}
foreach ($line in Get-Content -Encoding UTF8 (Join-Path $root 'src\data\items.js')) {
  $m = [regex]::Match($line, '"n": "(?<n>(?:[^"\\]|\\.)*)", "id": (?<id>\d+)')
  if ($m.Success -and [int]$m.Groups['id'].Value -gt 0) { $withId[$m.Groups['n'].Value -replace '\\(.)', '$1'] = $true }
}
$names = @($names | Where-Object { -not $withId.ContainsKey($_) } | Sort-Object -Unique)
Write-Host "$($names.Count) names to look up"

# --- 2. Ask the wiki -------------------------------------------------------------------------------------------
$found = [ordered]@{}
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

# --- 3. Write src/data/vnums.js ---------------------------------------------------------------------------------
$lines = foreach ($k in $found.Keys) { '  "{0}": {1},' -f ($k -replace '\\', '\\' -replace '"', '\"'), $found[$k] }
$out = @(
  '// Wiki item numbers (vnums) for names that have no "id" in items.js: materials, scrolls, books and the like.',
  '// Made by scripts/fetch-vnums.ps1 from the wiki''s search. Equipment uses its own "id" plus the upgrade level instead.',
  'export const vnums = {'
) + $lines + @('};', '')
[IO.File]::WriteAllText((Join-Path $root 'src\data\vnums.js'), ($out -join "`n"), (New-Object Text.UTF8Encoding $false))
Write-Host "$($found.Count) found, written to src\data\vnums.js"
if ($missing.Count) { Write-Host "Not found on the wiki ($($missing.Count)):"; $missing | ForEach-Object { Write-Host "  $_" } }
