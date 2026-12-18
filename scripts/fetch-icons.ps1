# Adds missing item icons to the sprite sheet (src/assets/sprite.png) and their places to src/data/icons.js.
# The icons come from the Verzum wiki: every item picture there has the item's English name as its alt text.
#
# Run from the project folder, with the names to add and the wiki system pages to look on:
#   powershell -ExecutionPolicy Bypass -File scripts/fetch-icons.ps1 -Names "Rank Token","Love bracelet" -Pages rank,buffi_system
# Names that already have an icon, or that no page shows, are skipped (and reported).

param(
  [Parameter(Mandatory = $true)][string[]]$Names,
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
  $r = Invoke-WebRequest -UseBasicParsing ('https://wiki.verzum.to/en/systems/' + $p)
  $page = [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray())
  foreach ($m in [regex]::Matches($page, '<img[^>]*\ssrc="([^"]+)"[^>]*\salt="([^"]+)"')) {
    $alt = [System.Net.WebUtility]::HtmlDecode($m.Groups[2].Value)
    if ($Names -contains $alt -and -not $src.ContainsKey($alt)) { $src[$alt] = $m.Groups[1].Value }
  }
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
