# Downloads the whole server from the database (prices, settings, items, guarantee numbers) into one server file,
# the format of src/lib/serverFile.js. It only reads, with the publishable key in src/config.js.
# tests/fixtures/verzum.json, the data the checks run against, is made this way.
#
# Run from the repo folder:  powershell -ExecutionPolicy Bypass -File scripts\fetch-server.ps1
# -Site is the name written into the file. -Out is where to write it, from the repo folder unless it is a full path.

param([string]$Site = 'Verzum', [string]$Out = 'tests/fixtures/verzum.json')

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object Text.UTF8Encoding($false)
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$config = [IO.File]::ReadAllText((Join-Path $root 'src\config.js'), $utf8)
$url = [regex]::Match($config, 'url:\s*"([^"]*)"').Groups[1].Value
$key = [regex]::Match($config, 'key:\s*"([^"]*)"').Groups[1].Value
if (-not $url -or -not $key) { throw 'No database address and key in src/config.js' }

# All rows of one table as the text of a JSON array. The server's own text is joined page by page: rewriting it with
# ConvertTo-Json would turn one-element lists into plain values. It is never parsed either (ConvertFrom-Json fails on
# keys that differ only in capitals): the Content-Range header ("0-999/*", or "*/*" for none) says how many rows came.
# It asks until a page comes back empty, because the server may hand out fewer rows at a time than asked for.
function Get-Table([string]$table, [string]$columns, [string]$order) {
  $pages = New-Object System.Collections.Generic.List[string]
  $offset = 0
  do {
    $address = "$url/rest/v1/${table}?select=$columns&order=$order&limit=1000&offset=$offset"
    $answer = Invoke-WebRequest -UseBasicParsing -Uri $address -Headers @{ apikey = $key; Authorization = "Bearer $key" } -TimeoutSec 60
    # Decoded here as UTF-8: .Content guesses the encoding and can spoil accented names.
    $text = $utf8.GetString($answer.RawContentStream.ToArray()).Trim()
    $range = [regex]::Match([string]$answer.Headers['Content-Range'], '^(?:(\d+)-(\d+)|\*)/')
    if (-not $range.Success) { throw "No Content-Range in the answer for $table" }
    $count = if ($range.Groups[1].Success) { [int]$range.Groups[2].Value - [int]$range.Groups[1].Value + 1 } else { 0 }
    if ($count) { $pages.Add($text.Substring(1, $text.Length - 2)) }
    $offset += $count
  } while ($count)
  Write-Host "${table}: $offset rows"
  return '[' + ($pages -join ',') + ']'
}

$prices   = Get-Table 'vz_prices' 'name,price,updated_at,by_editor' 'name'
$settings = Get-Table 'vz_settings' 'key,value' 'key'
$items    = Get-Table 'vz_items' 'name,sort,data' 'sort,name'
$pity     = Get-Table 'vz_pity' 'item,level,fails' 'item,level'

$exportedAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", [Globalization.CultureInfo]::InvariantCulture)
$json = '{"format":"metin2-calculator-server","v":1,"site":' + (ConvertTo-Json $Site) + ',"exportedAt":"' + $exportedAt + '",' +
  '"prices":' + $prices + ',"settings":' + $settings + ',"items":' + $items + ',"pity":' + $pity + "}`n"

$path = if ([IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path $root $Out }
New-Item -ItemType Directory -Force (Split-Path -Parent $path) | Out-Null
[IO.File]::WriteAllText($path, $json, $utf8)
Write-Host "Wrote $path ($([Math]::Round((Get-Item $path).Length / 1KB)) KB)"
