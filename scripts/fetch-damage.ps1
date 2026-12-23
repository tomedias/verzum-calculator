# Reads the damage bonuses that only the wiki has (passive skill tables, passive sets, the game's bonus conversions,
# rank, permanent boost items) and writes supabase-damage.sql, which replaces the database's "damage" row (the Damage tab).
# The shop recipes of the boost items (the "damageRecipes" row) are kept by hand and are not touched.
#
# Run from the project folder:  powershell -ExecutionPolicy Bypass -File scripts/fetch-damage.ps1
# Safe order: run this script, read the summary it ends with, and only then run the SQL in the Supabase SQL Editor.
# After that, scripts/fetch-server.ps1 refreshes the checks' data, for tests/damage.html. When a part the row has now
# comes out empty, or its sets or ranks come out without any bonus (the wiki's pages may have changed), nothing is
# written.
# Re-run whenever the wiki's numbers change.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'server-file.ps1')
Remove-OldSql 'supabase-damage.sql'
$server = Get-ServerFile   # first, so a database that cannot be read stops the script before the wiki is asked
$current = Get-SettingValue $server 'damage' -Optional   # the row as it is now
$base = 'https://wiki.verzum.to/en/systems/'

# Every wiki request goes through here. The wiki limits how fast it may be asked: a short pause before each request,
# and when it answers "too many" (429) the script waits a minute and tries again.
function Get-Wiki($url) {
  for ($try = 1; ; $try++) {
    Start-Sleep -Milliseconds 400
    try { $r = Invoke-WebRequest -UseBasicParsing $url; return [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) }
    catch {
      if ($try -ge 10 -or "$_" -notmatch 'Too many|429') { throw }
      Write-Host "The wiki asks to wait; trying again in 60 s ($try/10)"
      Start-Sleep -Seconds 60
    }
  }
}
function Get-Page($name) { Get-Wiki ($base + $name) }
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
# mm (magic/melee attack) and avg (average damage) help against every target, so they are stats of their own
function Get-Section($text) {
  if ($text -match '(?i)all races|half|element|razador|nemere|defen') { return $null }
  if ($text -match '(?i)magic/melee attack') { return 'mm' }
  if ($text -match '(?i)^average damage') { return 'avg' }
  # what only the damage view counts: an attack value as a plain number ("Attack Value +50", "Attack value (PvM) +50"),
  # a percentage of it, attack speed (the game turns it into attack value), critical chance and critical attack bonus
  if ($text -match '(?i)^attack value(\s*\(pvm\))?\s*\+?\s*\d+(\.\d+)?\s*$') { return 'attack' }
  if ($text -match '(?i)^attack value\s*\+?\s*\d+(\.\d+)?\s*%') { return 'atkPct' }
  if ($text -match '(?i)^attack speed\b') { return 'speed' }
  if ($text -match '(?i)^chance of critical hit\b') { return 'crit' }
  if ($text -match '(?i)^critical attack bonus\b') { return 'critDmg' }
  # the four stats as points (str/int/dex/vit), never the "Strength against …" bonuses
  if ($text -match '(?i)^strength\s*[+-]?\s*\d') { return 'str' }
  if ($text -match '(?i)^intelligence\s*[+-]?\s*\d') { return 'int' }
  if ($text -match '(?i)^dexterity\s*[+-]?\s*\d') { return 'dex' }
  if ($text -match '(?i)^vitality\s*[+-]?\s*\d') { return 'vit' }
  if ($text -match '(?i)against monsters|monster power') { return 'monsters' }
  if ($text -match '(?i)against metin') { return 'metins' }
  if ($text -match '(?i)against (open-world )?bosses|boss power') { return 'bosses' }
  if ($text -match '(?i)in dungeons') { return 'dungeons' }
  return $null
}
# The section of a table row, which names its bonus without a value ("Strength", "Attack value (PvM)").
function Get-RowSection($name) {
  $s = Get-Section $name
  if ($s) { return $s }
  Get-Section ($name + ' +1')
}
# a percentage; failing that a plain number (the stat points: "Strength +12")
function Get-Pct($text) { if ($text -match '([\d.]+)\s*%') { [double]$Matches[1] } elseif ($text -match '([\d.]+)') { [double]$Matches[1] } else { 0 } }
function Get-Num($text) { [double](($text -replace '[^\d]', '')) }
# Position of a passive level label in PASSIVE_LEVELS (src/lib/bills.js): 1-20, M1-M10, G1-G10, P.
function Get-LevelIndex($label) {
  if ($label -eq 'P') { return 40 }
  if ($label -match '^M(\d+)$') { return 19 + [int]$Matches[1] }
  if ($label -match '^G(\d+)$') { return 29 + [int]$Matches[1] }
  return [int]$label - 1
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
# every bonus of every passive at the levels the wiki lists, for the Passives tab. The Portuguese page has the same
# tables in the same order, and gives the bonuses' Portuguese names.
function Get-LevelTables($all) { @($all | Where-Object { $_.rows.Count -ge 2 -and $_.rows[0].Count -ge 3 -and $_.rows[0][1] -eq '1' -and $_.rows[0][-1] -eq 'P' }) }
$levelTables = Get-LevelTables $tables
$levelTablesPt = Get-LevelTables @(Get-Tables (Get-Wiki 'https://wiki.verzum.to/pt/systems/passive_skills'))
if ($levelTablesPt.Count -ne $levelTables.Count) { throw "The Portuguese passive page has $($levelTablesPt.Count) tables, the English one $($levelTables.Count)." }
$passiveTables = @()
for ($i = 0; $i -lt $levelTables.Count; $i++) {
  $t = $levelTables[$i]; $pt = $levelTablesPt[$i]
  $name = $keys.Keys | Where-Object { $t.before -match ([regex]::Escape($_) + '( In a group)?$') } | Select-Object -First 1
  $solo = $t.before.EndsWith('Solo')
  if ($solo) { $name = 'Leadership' }
  if (-not $name) { throw "No passive found for the table after: $($t.before)" }
  $cols = $t.rows[0].Count - 1
  if ($pt.rows.Count -ne $t.rows.Count) { throw "The Portuguese table of $name has other rows than the English one." }
  $rows = @()
  for ($r = 1; $r -lt $t.rows.Count; $r++) {
    $cells = $t.rows[$r][1..$cols]
    # "+1.239" is 1239: the wiki writes thousands with a point
    $values = @($cells | ForEach-Object { $x = $_ -replace '[+%\s]', ''; if ($x -match '^\d+(\.\d{3})+$') { $x = $x -replace '\.', '' }; [double]$x })
    $rows += [ordered]@{ name = $t.rows[$r][0]; names = @{ pt = $pt.rows[$r][0] }; pct = [bool]($cells[0] -match '%'); values = $values }
  }
  $entry = [ordered]@{ key = $keys[$name]; levels = @($t.rows[0][1..$cols] | ForEach-Object { Get-LevelIndex $_ }); rows = $rows }
  if ($name -eq 'Leadership') { $entry.solo = $solo }
  $passiveTables += $entry
}
# what each passive gives at each of the 41 levels, for the Damage tab: the rows the tab counts, each spread over the
# levels (the value of the highest listed level at or below each). Of Leadership's two tables the "Solo" one counts:
# it is what the player has alone.
$passives = [ordered]@{}
foreach ($e in $passiveTables) {
  if ($e.key -eq 'lead' -and -not $e.solo) { continue }
  foreach ($r in $e.rows) {
    $sec = Get-RowSection $r.name
    if (-not $sec) { continue }
    $at = @{}
    for ($i = 0; $i -lt $e.levels.Count; $i++) { $at[[int]$e.levels[$i]] = $r.values[$i] }
    $cur = 0; $spread = @()
    for ($i = 0; $i -le 40; $i++) { if ($at.ContainsKey($i)) { $cur = $at[$i] }; $spread += $cur }
    if (-not $passives.Contains($e.key)) { $passives[$e.key] = [ordered]@{} }
    $passives[$e.key][$sec] = $spread
  }
}
# Leadership grows between the levels the wiki lists (the other passives do not: their tables list every level that
# changes something). The row's attack values between them were worked out by hand along the game's skill curve:
# they are kept as long as they agree with the wiki at the levels it lists.
if ($null -ne $current -and $passives.Contains('lead') -and $passives['lead'].Contains('attack')) {
  $mine = $null
  try { $mine = @($current['passives']['lead']['attack']) } catch { }
  $lead = $passiveTables | Where-Object { $_.key -eq 'lead' -and $_.solo } | Select-Object -First 1
  $row = $lead.rows | Where-Object { (Get-RowSection $_.name) -eq 'attack' } | Select-Object -First 1
  $agrees = $mine -and $mine.Count -eq 41
  if ($agrees) {
    for ($i = 0; $i -lt $lead.levels.Count; $i++) { if ([double]$mine[[int]$lead.levels[$i]] -ne [double]$row.values[$i]) { $agrees = $false } }
    for ($i = 1; $i -le 40; $i++) { if ([double]$mine[$i] -lt [double]$mine[$i - 1]) { $agrees = $false } }
  }
  if ($agrees) { $passives['lead']['attack'] = @($mine | ForEach-Object { [double]$_ }) }
  else { Write-Host "Leadership's attack values between the wiki's levels were NOT kept: the wiki's own numbers changed, or the row had none." }
}
# the game's conversions (section 5 of the page), as the Damage tab uses them: attack speed above its cap becomes
# attack value, critical chance above its cap becomes critical attack bonus
$conversions = [ordered]@{}
$convAt = $html.IndexOf('5. Passive bonus conversions')
if ($convAt -ge 0) {
  $convText = Clean($html.Substring($convAt))
  if ($convText -match '(?i)Every (\d+) attack speed above (\d+): \+(\d+) attack value') { $conversions['speed'] = [ordered]@{ per = [int]$Matches[1]; over = [int]$Matches[2]; attack = [int]$Matches[3] } }
  if ($convText -match '(?i)Every (\d+)% critical chance above (\d+)%: \+(\d+)% critical damage') { $conversions['crit'] = [ordered]@{ per = [int]$Matches[1]; over = [int]$Matches[2]; critDmg = [int]$Matches[3] } }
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

# ----- temporary buffs: none at the moment (the Dragon God Elixirs are left out: they cannot be bought). The page
# still lists any added here, as { name, section, pct, hours }.
$temporary = @()

# ----- permanent boost items (item pages): dragon god potions, permanent dews and fish (the namers are left out).
# Read from each item's wiki tooltip. Only permanent ones; the Bronze versions are free for every character, so an
# item counts what it adds over its Bronze version, and a permanent dew over its normal version. "Magic/melee attack" helps everywhere: it counts in all four.
# Rings and amulets are not marked permanent; the Buffi love items are left out (not up to the player alone).
# An item that has no icon on the site's sheet yet is left out and named at the end: add its icon with
# fetch-icons.ps1 first, then run this again (the page would show it as an empty tile).
# Tooltips are kept in scripts/out/tips (git-ignored), so a re-run only asks the wiki for new ones.
$tipDir = Join-Path $root 'scripts/out/tips'
New-Item -ItemType Directory -Force $tipDir | Out-Null
function Get-Tip($vnum) {
  $file = Join-Path $tipDir ("$vnum.json")
  if (Test-Path $file) { return ([IO.File]::ReadAllText($file) | ConvertFrom-Json).tip }
  $text = Get-Wiki ('https://wiki.verzum.to/api/wiki/tip/' + $vnum + '?lang=en')
  [IO.File]::WriteAllText($file, $text, (New-Object Text.UTF8Encoding $false))
  ($text | ConvertFrom-Json).tip
}
# -AttackEverywhere: kept for the callers; magic/melee attack is now its own stat (mm) everywhere;
# elsewhere, as on equipment, it is ignored like in the rest of the guide.
function Get-ItemGain($tip, [switch]$AttackEverywhere) {
  $g = [ordered]@{}
  $add = { param($sec, $v) if ($g.Contains($sec)) { $g[$sec] += $v } else { $g[$sec] = $v } }
  foreach ($a in @($tip.applies) + @($tip.attributes)) {
    if (-not $a) { continue }
    $sec = Get-Section $a.text; if ($sec) { & $add $sec ([double]$a.value) }
  }
  $g
}
$cards = @()
foreach ($p in 'item_boost_potions', 'item_boost_items', 'item_fish') {
  $h = Get-Wiki ('https://wiki.verzum.to/en/items/' + $p)
  foreach ($m in [regex]::Matches($h, 'href="/en/item/(\d+)"[^>]*>.*?wk-card__name">([^<]+)<')) {
    $cards += [pscustomobject]@{ vnum = $m.Groups[1].Value; name = [System.Net.WebUtility]::HtmlDecode($m.Groups[2].Value) }
  }
}
$bronze = @{}
foreach ($c in $cards | Where-Object { $_.name -match '\(Bronze\)$' }) { $bronze[($c.name -replace '\s*\(Bronze\)$', '')] = Get-ItemGain (Get-Tip $c.vnum) -AttackEverywhere }
$permanent = @()
$iconCells = (Get-SettingValue $server 'icons')['cells']
$noIcon = @()
foreach ($c in $cards) {
  if ($c.name -match '(?i)\(Bronze\)|ring|amulet|love|harmony|namer') { continue }
  $tip = Get-Tip $c.vnum
  if (-not ($c.name -match '\(Permanent\)' -or $tip.summary -match '(?i)permanent')) { continue }
  $g = Get-ItemGain $tip -AttackEverywhere
  # "Green potion (Permanent)" is over "Green potion (Bronze)", "Dragon god attack" over "Dragon god attack (Bronze)"
  $free = $bronze[($c.name -replace '\s*\(Permanent\)$', '')]
  if ($free) { foreach ($sec in @($g.Keys)) { if ($free.Contains($sec)) { $g[$sec] = $g[$sec] - $free[$sec] } } }
  # the normal dew is used anyway: a permanent dew adds only the difference (fish are not: they count in full)
  $normal = if ($c.name -match '(?i)dew') { $cards | Where-Object { $_.name -eq ($c.name -replace '\s*\(Permanent\)$', '') -and $_.name -ne $c.name } | Select-Object -First 1 }
  if ($normal) { $ng = Get-ItemGain (Get-Tip $normal.vnum) -AttackEverywhere; foreach ($sec in @($g.Keys)) { if ($ng.Contains($sec)) { $g[$sec] = $g[$sec] - $ng[$sec] } } }
  foreach ($sec in @($g.Keys)) { if ($g[$sec] -le 0) { $g.Remove($sec) } }
  if (-not $g.Count) { continue }
  if (-not $iconCells.ContainsKey($c.name)) { $noIcon += $c.name; continue }
  $permanent += [ordered]@{ name = $c.name; vnum = [int]$c.vnum; gain = $g }
}

# ----- equipment (helmet, armour, shield, earrings, bracelet, necklace, belt, shoes): the section bonus at every level,
# from each level's tooltip (item id + level). Jewellery has 3 ore sockets: the ores are free, so they count as filled;
# the tooltip shows their total bonus once (it grows with the level: +3% at +0, +4% at +9 for Soul crystal) and it is
# added to the level's bonus. Also who can wear each item (the tooltip's classes: Warrior, Ninja, Sura, Shaman).
function Get-EquipGain($tip) {
  $g = Get-ItemGain $tip
  foreach ($so in @($tip.sockets)) { if ($so -and @($so.applies).Count) {
    foreach ($a in @($so.applies)) { $sec = Get-Section $a.text; if ($sec) { if ($g.Contains($sec)) { $g[$sec] += [double]$a.value } else { $g[$sec] = [double]$a.value } } }
  } }
  $g
}
$itemList = @(Get-ServerItems $server)
$slots = 'Armour', 'Helmet', 'Shield', 'Belts', 'Earrings', 'Necklace', 'Bracelet', 'Shoes'
$equipment = [ordered]@{}
$equipClasses = [ordered]@{}
foreach ($it in $itemList | Where-Object { $slots -contains $_.cat -and [int]$_.id -gt 0 }) {
  $mx = $it.steps.Count
  $tip0 = Get-Tip ([int]$it.id)
  if ($tip0.classes) { $equipClasses[$it.n] = @($tip0.classes | ForEach-Object { [bool]$_ }) }
  $first = Get-EquipGain $tip0; $last = Get-EquipGain (Get-Tip ([int]$it.id + $mx))
  if (-not $first.Count -and -not $last.Count) { continue }
  $levels = @()
  for ($l = 0; $l -le $mx; $l++) {
    $levels += , $(if ($l -eq 0) { $first } elseif ($l -eq $mx) { $last } else { Get-EquipGain (Get-Tip ([int]$it.id + $l)) })
  }
  $equipment[$it.n] = $levels
}

# ----- dragon stone alchemy: per stone, the section bonus at each of the six grades the wiki lists (legendary matt,
# mythic matt, clear, flawless, brilliant, excellent), at the top level of that grade; all bonuses (rotatable too),
# the attack value, stat points, attack speed and critical chance with them.
$alchemy = [ordered]@{}
foreach ($t in (Get-Tables (Get-Page 'alchemy'))) {
  if ($t.before -notmatch 'Dragon (diamond|ruby|jade|sapphire|garnet|onyx)\s*$') { continue }
  $key = $Matches[1]
  $alchemy[$key] = [ordered]@{}
  foreach ($row in $t.rows) {
    $sec = Get-RowSection $row[0]
    if ($sec -and $row.Count -ge 7) { $alchemy[$key][$sec] = @($row[1..6] | ForEach-Object { Get-Pct $_ }) }
  }
}

# ----- weapon stones: the +4 stones a weapon's sockets take, from each stone's wiki tooltip (item numbers 28430 to
# 28443; no wiki page lists them). Only those that give a section bonus (Stone of monsters +4).
$stones = @()
foreach ($v in 28430..28443) {
  # some numbers in the range are no item: the wiki answers "not found" for those
  $tip = $null
  try { $tip = Get-Tip $v } catch { if ("$_" -notmatch '(?i)not found|404') { throw }; continue }
  if (-not $tip -or -not $tip.name) { continue }
  $g = Get-ItemGain $tip
  if ($g.Count) { $stones += [ordered]@{ name = [string]$tip.name; vnum = $v; gain = $g } }
}

# ----- talismans: which item is each element's (the server's own Talisman items, by the element in the name), and
# the set bonuses by set level (the page's "Set level | Bonus" table; levels with no damage bonus keep an empty one).
$talismanItems = [ordered]@{}
$elementWords = [ordered]@{ fire = 'fire'; ice = 'ice'; lightning = 'lightning'; wind = 'wind'; dark = 'dark'; earth = 'earth' }
foreach ($k in $elementWords.Keys) {
  $it = $itemList | Where-Object { $_.cat -eq 'Talisman' -and $_.n -match ('(?i)^' + $elementWords[$k] + '\b') } | Select-Object -First 1
  if ($it) { $talismanItems[$k] = [string]$it.n }
}
$talismanSets = @()
foreach ($t in (Get-Tables (Get-Page 'talisman_system'))) {
  if (-not ($t.rows.Count -ge 2 -and $t.rows[0].Count -ge 2 -and $t.rows[0][0] -match '(?i)^set level')) { continue }
  foreach ($row in $t.rows[1..($t.rows.Count - 1)]) {
    if ($row[0] -notmatch '^\+?(\d+)$') { continue }
    $talismanSets += [ordered]@{ level = [int]$Matches[1]; gain = (Get-Gain $row[1]) }
  }
}
$talismans = [ordered]@{ items = $talismanItems; sets = $talismanSets }

# wiki item numbers of every set item (for the page's icons and tooltips)
$itemVnums = [ordered]@{}
foreach ($set in $sets) { foreach ($n in @($set.items)) { $c = $cards | Where-Object { $_.name -eq $n } | Select-Object -First 1; if ($c) { $itemVnums[$n] = [int]$c.vnum } } }

$data = [ordered]@{
  fetched = (Get-Date -Format 'yyyy-MM-dd')
  passives = $passives; passiveTables = $passiveTables; conversions = $conversions; sets = $sets; rank = $rank; temporary = $temporary; permanent = $permanent; equipment = $equipment; equipClasses = $equipClasses; alchemy = $alchemy; itemVnums = $itemVnums; stones = $stones; talismans = $talismans
}
if ($null -ne $current) {
  $emptied = @(Get-EmptiedParts $current $data)
  if ($emptied.Count) { throw "Nothing came out for: $($emptied -join ', '). The wiki's pages may have changed. supabase-damage.sql was NOT written." }
  $gainless = @(Get-PartsWithoutGain $current $data 'sets', 'rank')
  if ($gainless.Count) { throw "No bonus came out for any entry of: $($gainless -join ', '). The wiki's pages may have changed. supabase-damage.sql was NOT written." }
}
Write-Host "Summary (entries in each part; in brackets, in the row now):"
foreach ($part in $data.Keys) {
  if ($part -eq 'fetched') { continue }
  $now = if ($null -ne $current -and $null -ne $current[$part]) { $current[$part].Count } else { 0 }
  $line = "  ${part}: $($data[$part].Count) ($now)"
  if ($part -in 'sets', 'rank', 'permanent') {
    $gainNow = if ($null -ne $current) { Get-GainCount $current[$part] } else { 0 }
    $line += ", with a bonus: $(Get-GainCount $data[$part]) ($gainNow)"
  }
  Write-Host $line
}
if ($noIcon.Count) { Write-Host "Left out of the permanent items, no icon yet (add it with fetch-icons.ps1, then run this again): $($noIcon -join ', ')" }
$json = $data | ConvertTo-Json -Depth 8 -Compress
Write-SettingSql 'damage' $json 'supabase-damage.sql'
