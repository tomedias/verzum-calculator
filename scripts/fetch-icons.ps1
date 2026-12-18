# Adds missing item icons to the sprite sheet (src/assets/sprite.png) and their places to src/data/icons.js.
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
$root = Split-Path -Parent $PSScriptRoot
$spriteFile = Join-Path $root 'src/assets/sprite.png'
$iconsFile = Join-Path $root 'src/data/icons.js'
$COLS = 20; $CELLW = 32; $CELLH = 96   # the sprite's grid: 20 columns of 32 x 96 cells (see icons.js). PowerShell names ignore case: keep these distinct

$iconsText = [IO.File]::ReadAllText($iconsFile)
$Names = @($Names | Where-Object { $iconsText -notmatch ('"' + [regex]::Escape($_) + '":') })
if (-not $Names.Count) { 'Every name already has an icon.'; return }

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

# the next free cell: one past the highest [column, row] in icons.js
$last = -1
foreach ($m in [regex]::Matches($iconsText, '\[(\d+), (\d+), \d+\]')) { $i = [int]$m.Groups[2].Value * $COLS + [int]$m.Groups[1].Value; if ($i -gt $last) { $last = $i } }
$next = $last + 1

$old = [System.Drawing.Image]::FromFile($spriteFile)
$need = [Math]::Ceiling(($next + $Names.Count) / $COLS) * $CELLH
$sheet = New-Object System.Drawing.Bitmap $old.Width, ([Math]::Max($old.Height, $need)), ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($sheet)
$g.DrawImage($old, 0, 0, $old.Width, $old.Height)
$old.Dispose()

$added = @()
foreach ($n in $Names) {
  if (-not $src.ContainsKey($n)) { "No picture found for: $n"; continue }
  $bytes = (Invoke-WebRequest -UseBasicParsing $src[$n]).Content
  $img = [System.Drawing.Image]::FromStream((New-Object IO.MemoryStream (, $bytes)))
  $col = $next % $COLS; $row = [Math]::Floor($next / $COLS)
  $ih = [Math]::Min($img.Height, $CELLH); $iw = [Math]::Min($img.Width, $CELLW)
  $g.DrawImage($img, $col * $CELLW + [Math]::Floor(($CELLW - $iw) / 2), $row * $CELLH, $iw, $ih)
  $img.Dispose()
  $added += '  "' + $n + '": [' + $col + ', ' + $row + ', ' + $ih + ']'
  $next++
}
$g.Dispose()
$tmp = $spriteFile + '.new.png'
$sheet.Save($tmp, [System.Drawing.Imaging.ImageFormat]::Png)
$sheet.Dispose()
Move-Item -Force $tmp $spriteFile

if ($added.Count) {
  $iconsText = $iconsText -replace '\]\s*\r?\n\};\s*$', ("],`n" + ($added -join ",`n") + "`n};`n")
  [IO.File]::WriteAllText($iconsFile, $iconsText, (New-Object Text.UTF8Encoding $false))
}
"Added $($added.Count) icon(s)."
