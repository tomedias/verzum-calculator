# Reads the damage bonuses that only the wiki has (passive skill tables, passive sets, rank, Buffi love items,
# guild skills, Dragon God Elixirs) and writes src/data/damage.js for the Damage tab.
#
# Run from the project folder:  powershell -ExecutionPolicy Bypass -File scripts/fetch-damage.ps1
# Then check the result with tests/damage.html and push. Re-run whenever the wiki's numbers change.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$outFile = Join-Path $root 'src/data/damage.js'
$base = 'https://wiki.verzum.to/en/systems/'

function Get-Page($name) {
  $r = Invoke-WebRequest -UseBasicParsing ($base + $name)
  [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray())
}
function Clean($s) {
  $s = $s -replace '<br\s*/?>', ' / ' -replace '<[^>]+>', ' '
  ([System.Net.WebUtility]::HtmlDecode($s) -replace '\s+', ' ').Trim()
}
# Every table after the page's title, as { before = text just above it, rows = @(@(cell, ...), ...) }.
function Get-Tables($html) {
  $start = [Math]::Max(0, $html.IndexOf('Copy link'))
  foreach ($m in [regex]::Matches($html, '(?s)<table.*?</table>')) {
    if ($m.Index -lt $start) { continue }
    $before = Clean($html.Substring([Math]::Max(0, $m.Index - 600), [Math]::Min(600, $m.Index)))
    $rows = @()
    foreach ($r in [regex]::Matches($m.Value, '(?s)<tr.*?</tr>')) {
      $cells = @([regex]::Matches($r.Value, '(?s)<t[hd][^>]*>(.*?)</t[hd]>') | ForEach-Object { Clean $_.Groups[1].Value })
      $rows += , $cells
    }
    [pscustomobject]@{ before = $before; rows = $rows; html = $m.Value }
  }
}
# The same rules as sectionOf in src/lib/damage/steps.js.
function Get-Section($text) {
  if ($text -match '(?i)all races|magic/melee|half|element|razador|nemere|defen') { return $null }
  if ($text -match '(?i)against monsters|monster power') { return 'monsters' }
  if ($text -match '(?i)against metin') { return 'metins' }
  if ($text -match '(?i)against (open-world )?bosses|boss power') { return 'bosses' }
  if ($text -match '(?i)in dungeons') { return 'dungeons' }
  return $null
}
function Get-Pct($text) { if ($text -match '([\d.]+)\s*%') { [double]$Matches[1] } else { 0 } }
function Get-Num($text) { [double](($text -replace '[^\d]', '')) }
# Position of a passive level label in PASSIVE_LEVELS (src/lib/bills.js): 1-20, M1-M10, G1-G10, P.
function Get-LevelIndex($label) {
  if ($label -eq 'P') { return 40 }
  if ($label -match '^M(\d+)$') { return 19 + [int]$Matches[1] }
  if ($label -match '^G(\d+)$') { return 29 + [int]$Matches[1] }
  return [int]$label - 1
}
# One bonus line spread over all 41 levels: the value of the highest listed level at or below each level.
function Expand-Levels($labels, $values) {
  $at = @{}
  for ($i = 0; $i -lt $labels.Count; $i++) { $at[(Get-LevelIndex $labels[$i])] = Get-Pct $values[$i] }
  $cur = 0; $out = @()
  for ($i = 0; $i -le 40; $i++) { if ($at.ContainsKey($i)) { $cur = $at[$i] }; $out += $cur }
  , $out
}
function Get-Gain($text) {
  $g = [ordered]@{}
  foreach ($part in ($text -split ' / | , ')) { $s = Get-Section $part; if ($s) { $g[$s] = Get-Pct $part } }
  $g
}

# ----- passive skills: bonus tables and set bonuses
$html = Get-Page 'passive_skills'
$tables = @(Get-Tables $html)
$keys = @{ "Brave warrior" = 'brave'; "Champion of the dungeons" = 'champ'; "Dragon God's Warrior" = 'dragon'; "Leadership" = 'lead' }
$passives = [ordered]@{}
foreach ($t in $tables) {
  $name = $keys.Keys | Where-Object { $t.before.EndsWith($_) } | Select-Object -First 1
  if (-not $name -or $t.rows.Count -lt 2) { continue }
  $labels = $t.rows[0][1..($t.rows[0].Count - 1)]
  foreach ($row in $t.rows[1..($t.rows.Count - 1)]) {
    $sec = Get-Section $row[0]
    if (-not $sec) { continue }
    $k = $keys[$name]
    if (-not $passives.Contains($k)) { $passives[$k] = [ordered]@{} }
    $passives[$k][$sec] = Expand-Levels $labels $row[1..($row.Count - 1)]
  }
}
# set bonuses: section 4 of the page; "Set bonus: ..." follows each set's table
$setText = Clean($html.Substring($html.IndexOf('4. Passive set bonuses')))
$sets = @()
$setDefs = @(
  @{ name = 'Skill Master'; needsText = 'all six class skills at Perfect Master' },
  @{ name = 'Passive Master'; needs = [ordered]@{ lead = 40; brave = 40; dragon = 40; champ = 40 } },
  @{ name = 'Herbalist'; table = 'permanent potions' },
  @{ name = 'Blessing of the Sea'; table = 'permanent fish' }
)
foreach ($d in $setDefs) {
  $i = $setText.IndexOf($d.name)
  $j = $setText.IndexOf('Set bonus:', $i)
  $k = $setText.IndexOf('4.', $j); if ($k -lt 0) { $k = $setText.IndexOf('5.', $j) }
  $bonus = $setText.Substring($j + 10, $k - $j - 10)
  $set = [ordered]@{ name = $d.name; gain = (Get-Gain $bonus) }
  if ($d.needs) { $set.needs = $d.needs }
  if ($d.needsText) { $set.needsText = $d.needsText }
  if ($d.table) {
    $t = $tables | Where-Object { $_.before -match $d.table } | Select-Object -First 1
    $set.items = @($t.rows[1..($t.rows.Count - 1)] | ForEach-Object { $_[-1] })
  }
  $sets += $set
}

# ----- rank
$tables = @(Get-Tables (Get-Page 'rank'))
$rankRows = $tables[0].rows[1..2]
$fruitRows = $tables[1].rows[1..2]
$rank = @()
$prevPoints = 20000
for ($i = 0; $i -lt 2; $i++) {
  $r = $rankRows[$i]
  $points = Get-Num (($r[0] -split ' / ')[1])
  $priceParts = $fruitRows[$i][3] -split ' / '
  $items = @(); $yang = 0
  foreach ($p in $priceParts) {
    if ($p -match 'Yang') { $yang = Get-Num $p }
    elseif ($p -match '^(\d+)\s*\S\s*(.+)$') { $items += , @($Matches[2].Trim(), [int]$Matches[1]) }
  }
  $rank += [ordered]@{
    name = ($r[0] -split ' / ')[0].Trim()
    fruit = [ordered]@{ yang = $yang; items = $items }
    fruits = [int](($points - $prevPoints) / 500)
    gain = (Get-Gain $r[2])
  }
  $prevPoints = $points
}

# ----- Buffi love items: only the Gaya versions (the full ones need marriage, which the guide leaves out)
$buffi = @()
foreach ($t in (Get-Tables (Get-Page 'buffi_system'))) {
  if ($t.before -notmatch 'Love items|Gaya love items|without a Buffi') { continue }
  foreach ($row in $t.rows[1..($t.rows.Count - 1)]) {
    $sec = Get-Section $row[2]
    if ($sec -and $row[1] -match 'Gaya') { $buffi += [ordered]@{ name = $row[1]; section = $sec; pct = (Get-Pct $row[2]); gaya = $true } }
  }
}

# Gaya versions are bought with Gaya: their price is in the Gaya shop table
$gayaShop = @{}
foreach ($t in (Get-Tables (Get-Page 'gaya_system'))) { foreach ($row in $t.rows) { foreach ($b in $buffi) { if ($b.gaya -and $row -contains $b.name) { $n = $row | Where-Object { $_ -match '^\d[\d,.]*$' } | Select-Object -First 1; if ($n) { $gayaShop[$b.name] = [int](Get-Num $n) } } } } }
foreach ($b in $buffi) { if ($b.gaya -and $gayaShop.ContainsKey($b.name)) { $b.gayaCost = $gayaShop[$b.name] } }

# ----- guild skills: total % at levels 1..5
$guild = [ordered]@{}
foreach ($t in (Get-Tables (Get-Page 'guild_system'))) {
  if ($t.rows.Count -lt 6 -or $t.rows[0][0] -ne 'Level') { continue }
  $sec = Get-Section $t.rows[1][3]
  if ($sec -and -not $guild.Contains($sec)) { $guild[$sec] = @($t.rows[1..5] | ForEach-Object { Get-Pct $_[3] }) }
}

# ----- Dragon God Elixirs (mission board rewards): hours from the item's wiki tooltip when it has one
$mb = Get-Page 'mission_board'
$temporary = @()
foreach ($m in [regex]::Matches($mb, 'Dragon God Elixir \(5% Strength against (Metins|Monsters|Bosses)\)')) {
  $name = $m.Value
  if ($temporary | Where-Object { $_.name -eq $name }) { continue }
  $hours = 0
  $near = $mb.Substring([Math]::Max(0, $m.Index - 800), 800)
  $tips = [regex]::Matches($near, 'data-tip="(\d+)"')
  if ($tips.Count) {
    try {
      $tip = Invoke-WebRequest -UseBasicParsing ('https://wiki.verzum.to/api/wiki/tip/' + $tips[$tips.Count - 1].Groups[1].Value + '?lang=en')
      $tt = [Text.Encoding]::UTF8.GetString($tip.RawContentStream.ToArray())
      if ($tt -match [regex]::Escape($name) -and $tt -match '(\d+)\s*(hour|Hour|Stunde|min)') { $hours = if ($Matches[2] -match 'min') { [double]$Matches[1] / 60 } else { [double]$Matches[1] } }
    } catch { }
  }
  $temporary += [ordered]@{ name = $name; section = (Get-Section $name.Replace('Metins', 'Metin stones')); pct = 5; hours = $hours }
}

# ----- permanent boost items (item pages): dragon god potions, permanent dews and fish (the namers are left out).
# Read from each item's wiki tooltip. Only permanent ones; the Bronze versions are free for every character, so an
# item counts what it adds over its Bronze version. "Magic/melee attack" helps everywhere: it counts in all four.
# Rings and amulets are not marked permanent; the love items are covered by the Buffi part.
function Get-Tip($vnum) {
  $t = Invoke-WebRequest -UseBasicParsing ('https://wiki.verzum.to/api/wiki/tip/' + $vnum + '?lang=en')
  ([Text.Encoding]::UTF8.GetString($t.RawContentStream.ToArray()) | ConvertFrom-Json).tip
}
function Get-ItemGain($tip) {
  $g = [ordered]@{}
  foreach ($a in @($tip.applies) + @($tip.attributes)) {
    if (-not $a) { continue }
    if ($a.text -match '(?i)^magic/melee attack') { foreach ($sec in 'monsters', 'metins', 'bosses', 'dungeons') { $g[$sec] = [double]$a.value } }
    else { $sec = Get-Section $a.text; if ($sec) { $g[$sec] = [double]$a.value } }
  }
  $g
}
$cards = @()
foreach ($p in 'item_boost_potions', 'item_boost_items', 'item_fish') {
  $r = Invoke-WebRequest -UseBasicParsing ('https://wiki.verzum.to/en/items/' + $p)
  $h = [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray())
  foreach ($m in [regex]::Matches($h, 'href="/en/item/(\d+)"[^>]*>.*?wk-card__name">([^<]+)<')) {
    $cards += [pscustomobject]@{ vnum = $m.Groups[1].Value; name = [System.Net.WebUtility]::HtmlDecode($m.Groups[2].Value) }
  }
}
$bronze = @{}
foreach ($c in $cards | Where-Object { $_.name -match '\(Bronze\)$' }) { $bronze[($c.name -replace '\s*\(Bronze\)$', '')] = Get-ItemGain (Get-Tip $c.vnum) }
$permanent = @()
foreach ($c in $cards) {
  if ($c.name -match '(?i)\(Bronze\)|ring|amulet|love|harmony|namer') { continue }
  $tip = Get-Tip $c.vnum
  if (-not ($c.name -match '\(Permanent\)' -or $tip.summary -match '(?i)permanent')) { continue }
  $g = Get-ItemGain $tip
  if ($bronze.ContainsKey($c.name)) { foreach ($sec in @($g.Keys)) { if ($bronze[$c.name].Contains($sec)) { $g[$sec] = $g[$sec] - $bronze[$c.name][$sec] } } }
  foreach ($sec in @($g.Keys)) { if ($g[$sec] -le 0) { $g.Remove($sec) } }
  if ($g.Count) { $permanent += [ordered]@{ name = $c.name; vnum = [int]$c.vnum; gain = $g } }
}

$data = [ordered]@{
  fetched = (Get-Date -Format 'yyyy-MM-dd')
  passives = $passives; sets = $sets; rank = $rank; buffi = $buffi; guild = $guild; temporary = $temporary; permanent = $permanent
}
$json = $data | ConvertTo-Json -Depth 8 -Compress
$text = "// Generated by scripts/fetch-damage.ps1 from wiki.verzum.to: do not edit by hand, re-run the script.`n" +
  "// passives[key][section]: one value per level index (as settings.ext[key][0], the position in PASSIVE_LEVELS).`n" +
  "export const damage = $json;`n"
[IO.File]::WriteAllText($outFile, $text, (New-Object Text.UTF8Encoding $false))
"Wrote $outFile"
