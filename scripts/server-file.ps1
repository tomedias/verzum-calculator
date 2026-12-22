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

# The value of one settings row.
function Get-SettingValue($server, [string]$key) {
  foreach ($row in $server['settings']) { if ($row['key'] -ceq $key) { return , $row['value'] } }
  throw "The database has no '$key' settings row"
}

# Every item's data, in the site's order. An item's highest level is its number of steps.
function Get-ServerItems($server) {
  foreach ($row in $server['items']) { $row['data'] }
}

function ConvertTo-ServerJson($value) { (New-JsonSerializer).Serialize($value) }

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
