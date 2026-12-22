# Adds missing item icons to the icon sheet (the picture the database's "icons" row names). It writes the new sheet to
# scripts/out/sprite-<date>-<time>.png and supabase-icons.sql, which points the row at it and says where each icon sits.
# First upload the picture to the vz-icons bucket, folder "site", then run the SQL in the Supabase SQL Editor.
# The icons come from the Verzum wiki: every item picture there has the item's English name as its alt text.
#
# Run from the project folder, with the names to add and the wiki system pages to look on:
#   & .\scripts\fetch-icons.ps1 -Names "Rank Token","Love bracelet" -Pages rank,buffi_system
# A page is a system page (rank) or any wiki path with a slash (items/item_fish).
# Names that already have an icon, or that no page shows, are skipped (and reported).

param(
  [Parameter(Mandatory = $true)][string[]]$Names,
  [hashtable]$Vnums = @{},   # name = wiki item number, for items no page or search shows by that name
  [string[]]$Pages = @('passive_skills', 'rank', 'buffi_system', 'mission_board', 'gaya_system')
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
. (Join-Path $PSScriptRoot 'server-file.ps1')
Remove-OldSql 'supabase-icons.sql'
$root = Split-Path -Parent $PSScriptRoot
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$server = Get-ServerFile
$icons = Get-SettingValue $server 'icons'
$cells = $icons['cells']
# the sheet's grid: cells of 32 x 96, "cols" to a row. PowerShell names ignore case: keep these distinct
$COLS = [int]$icons['cols']; $CELLW = 32; $CELLH = 96

# the sheet as it is now
$answer = Invoke-WebRequest -UseBasicParsing $icons['sheet']
$old = [System.Drawing.Image]::FromStream((New-Object IO.MemoryStream (, $answer.RawContentStream.ToArray())))
Write-Host "Current sheet: $($old.Width) x $($old.Height), $($cells.Count) icons"

# capitals count here: the page looks an icon up by the exact name
$Names | Where-Object { $cells.ContainsKey($_) } | ForEach-Object { "Skipped, it already has an icon: $_" }
$Names = @($Names | Where-Object { -not $cells.ContainsKey($_) })
if (-not $Names.Count) { 'Nothing to add.'; return }

# picture address per name, from the pages' <img ... src="…" alt="name">
$src = @{}
foreach ($p in $Pages) {
  $url = if ($p -match '/') { 'https://wiki.verzum.to/en/' + $p } else { 'https://wiki.verzum.to/en/systems/' + $p }
  $r = Invoke-WebRequest -UseBasicParsing $url
  $page = [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray())
  foreach ($m in [regex]::Matches($page, '<img[^>]*\ssrc="([^"]+)"[^>]*\salt="([^"]+)"')) {
    $alt = [System.Net.WebUtility]::HtmlDecode($m.Groups[2].Value)
    if ($Names -contains $alt -and -not $src.ContainsKey($alt)) { $src[$alt] = $m.Groups[1].Value }
  }
  # item list pages: cards with the picture (empty alt) followed by the name
  foreach ($m in [regex]::Matches($page, '<img src="([^"]+)" alt=""[^>]*></span><span class="wk-card__name">([^<]+)<')) {
    $alt = [System.Net.WebUtility]::HtmlDecode($m.Groups[2].Value)
    if ($Names -contains $alt -and -not $src.ContainsKey($alt)) { $src[$alt] = $m.Groups[1].Value }
  }
}

foreach ($n in $Vnums.Keys) { if ($Names -contains $n -and -not $src.ContainsKey($n)) { $src[$n] = 'https://images.verzum.to/item/' + $Vnums[$n] + '.png' } }
# names no page showed: ask the wiki's search for an item with exactly that name
foreach ($n in $Names | Where-Object { -not $src.ContainsKey($_) }) {
  try {
    $r = Invoke-WebRequest -UseBasicParsing ('https://wiki.verzum.to/api/wiki/search?lang=en&q=' + [uri]::EscapeDataString($n))
    $j = [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) | ConvertFrom-Json
    $hit = @($j.groups | ForEach-Object { $_.items }) | Where-Object { $_.name -eq $n -and $_.icon } | Select-Object -First 1
    if ($hit) { $src[$n] = $hit.icon }
  } catch { }
}

# the next free cell: one past the highest [column, row, height] in the row
$last = -1
foreach ($cell in $cells.Values) { $i = [int]$cell[1] * $COLS + [int]$cell[0]; if ($i -gt $last) { $last = $i } }
$next = $last + 1

$need = [Math]::Ceiling(($next + $Names.Count) / $COLS) * $CELLH
$sheet = New-Object System.Drawing.Bitmap $old.Width, ([Math]::Max($old.Height, $need)), ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($sheet)
$g.DrawImage($old, 0, 0, $old.Width, $old.Height)
$old.Dispose()

$added = 0
foreach ($n in $Names) {
  if (-not $src.ContainsKey($n)) { "No picture found for: $n"; continue }
  $bytes = (Invoke-WebRequest -UseBasicParsing $src[$n]).Content
  $img = [System.Drawing.Image]::FromStream((New-Object IO.MemoryStream (, $bytes)))
  $col = $next % $COLS; $row = [Math]::Floor($next / $COLS)
  $ih = [Math]::Min($img.Height, $CELLH); $iw = [Math]::Min($img.Width, $CELLW)
  $g.DrawImage($img, $col * $CELLW + [Math]::Floor(($CELLW - $iw) / 2), $row * $CELLH, $iw, $ih)
  $img.Dispose()
  $cells[[string]$n] = @([int]$col, [int]$row, [int]$ih)
  $added++
  $next++
}
$g.Dispose()
if (-not $added) { $sheet.Dispose(); 'Nothing added.'; return }

$name = 'sprite-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.png'
$outDir = Join-Path $PSScriptRoot 'out'
New-Item -ItemType Directory -Force $outDir | Out-Null
$spriteFile = Join-Path $outDir $name
$sheet.Save($spriteFile, [System.Drawing.Imaging.ImageFormat]::Png)
$sheet.Dispose()

$config = [IO.File]::ReadAllText((Join-Path $root 'src/config.js'), [Text.Encoding]::UTF8)
$database = [regex]::Match($config, 'url:\s*"([^"]*)"').Groups[1].Value.TrimEnd('/')
$icons['sheet'] = "$database/storage/v1/object/public/vz-icons/site/$name"
Write-SettingSql 'icons' (ConvertTo-ServerJson $icons) 'supabase-icons.sql'
if ((Get-Item $spriteFile).Length -gt 2MB) { Write-Warning 'The picture is over 2 MB, the most the vz-icons bucket takes.' }
"Added $added icon(s)."
"First upload $spriteFile to the vz-icons bucket, folder site. Only then run supabase-icons.sql."
