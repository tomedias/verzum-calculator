# What the scripts that read the wiki share: the server's data, downloaded from the database, and the SQL that puts a
# settings row back. Dot-source it:  . (Join-Path $PSScriptRoot 'server-file.ps1')
#
# The JSON is read and written with .NET's JavaScriptSerializer: PowerShell's ConvertFrom-Json fails on keys that differ
# only in capitals, and the serializer keeps lists of one as lists.

Add-Type -AssemblyName System.Web.Extensions

function New-JsonSerializer {
  $serializer = New-Object System.Web.Script.Serialization.JavaScriptSerializer
  $serializer.MaxJsonLength = [int]::MaxValue
  $serializer
}

# Runs fetch-server.ps1 (which rewrites tests/fixtures/verzum.json) and returns that file: dictionaries with
# case-sensitive keys, and arrays.
function Get-ServerFile {
  & (Join-Path $PSScriptRoot 'fetch-server.ps1') | Out-Host
  $path = Join-Path (Split-Path -Parent $PSScriptRoot) 'tests/fixtures/verzum.json'
  (New-JsonSerializer).DeserializeObject([IO.File]::ReadAllText($path, [Text.Encoding]::UTF8))
}

# The value of one settings row. With -Optional, nothing when there is no such row.
function Get-SettingValue($server, [string]$key, [switch]$Optional) {
  foreach ($row in $server['settings']) { if ($row['key'] -ceq $key) { return , $row['value'] } }
  if (-not $Optional) { throw "The database has no '$key' settings row" }
}

# Every item's data, in the site's order. An item's highest level is its number of steps.
function Get-ServerItems($server) {
  foreach ($row in $server['items']) { $row['data'] }
}

# Whether a value holds anything: a text, a number or true/false, itself or somewhere inside its lists and objects.
function Test-HasContent($value) {
  if ($null -eq $value) { return $false }
  if ($value -is [string] -or $value -isnot [Collections.IEnumerable]) { return $true }
  $inside = if ($value -is [Collections.IDictionary]) { $value.Values } else { $value }
  foreach ($v in $inside) { if (Test-HasContent $v) { return $true } }
  return $false
}

# The names of the parts that hold something in $current and nothing in $new.
function Get-EmptiedParts($current, $new) {
  foreach ($key in $current.Keys) { if ((Test-HasContent $current[$key]) -and -not (Test-HasContent $new[$key])) { $key } }
}

# How many entries of a part give a bonus (a "gain" that holds something).
function Get-GainCount($entries) {
  $count = 0
  foreach ($entry in $entries) { if ($null -ne $entry -and (Test-HasContent $entry['gain'])) { $count++ } }
  $count
}

# The names among $parts where some entry gives a bonus in $current and none does in $new. Get-EmptiedParts cannot see
# this: the entries' names and numbers count as content.
function Get-PartsWithoutGain($current, $new, [string[]]$parts) {
  foreach ($part in $parts) { if ((Get-GainCount $current[$part]) -and -not (Get-GainCount $new[$part])) { $part } }
}

function ConvertTo-ServerJson($value) { (New-JsonSerializer).Serialize($value) }

# For the start of a script that writes <repo>/<file>: removes the one an earlier run left, so that the file is only
# there after a run that succeeded, and an old one is not run by mistake.
function Remove-OldSql([string]$file) {
  $path = Join-Path (Split-Path -Parent $PSScriptRoot) $file
  if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force; Write-Host "Removed the earlier $file" }
}

# Writes <repo>/<file>: one statement that adds the settings row, or replaces it, for the Supabase SQL Editor.
function Write-SettingSql([string]$key, [string]$json, [string]$file) {
  $tag = '$json$'
  if ($json.Contains($tag)) { throw "The JSON for '$key' contains $tag, the tag the SQL quotes it with: nothing written" }
  $sql = "insert into public.vz_settings (key, value) values ('$key', " + $tag + $json + $tag + "::jsonb)`n" +
    "on conflict (key) do update set value = excluded.value;`n"
  $path = Join-Path (Split-Path -Parent $PSScriptRoot) $file
  [IO.File]::WriteAllText($path, $sql, (New-Object Text.UTF8Encoding($false)))
  Write-Host "Wrote $path"
}
