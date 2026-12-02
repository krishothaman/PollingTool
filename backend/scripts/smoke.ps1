param([string]$Base = "http://localhost:8080")

$ErrorActionPreference = "Stop"
$work = Join-Path $env:TEMP ("smoke-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $work | Out-Null
$script:failed = 0

function New-Jar([string]$name) { Join-Path $work "$name.jar" }

function Invoke-Api([string]$jar, [string]$method, [string]$path, [string]$body) {
    $out = Join-Path $work "body.txt"
    $curlArgs = @("-s", "-o", $out, "-w", "%{http_code}", "-X", $method, "-b", $jar, "-c", $jar, "$Base/api$path")
    if ($body) {
        $tmp = Join-Path $work "req.json"
        [IO.File]::WriteAllText($tmp, $body)
        $curlArgs += @("-H", "Content-Type: application/json", "--data-binary", "@$tmp")
    }
    $code = & curl.exe @curlArgs
    $text = if (Test-Path $out) { Get-Content $out -Raw } else { "" }
    $json = $null
    if ($text) { try { $json = $text | ConvertFrom-Json } catch {} }
    Remove-Item $out -ErrorAction SilentlyContinue
    [pscustomobject]@{ Code = [int]$code; Json = $json; Text = $text }
}

function Check([string]$name, [bool]$ok, $detail) {
    if ($ok) { Write-Host "PASS  $name" -ForegroundColor Green }
    else { Write-Host "FAIL  $name  -> $detail" -ForegroundColor Red; $script:failed++ }
}

function Has-Key($obj, [string]$key) { $null -ne $obj -and ($obj.PSObject.Properties.Name -contains $key) }

$stamp = Get-Random
$owner = New-Jar "owner"
$other = New-Jar "other"
$anon = New-Jar "anon"

$r = Invoke-Api $anon POST "/polls" '{"question":"No login poll?","options":["a","b"]}'
Check "create without login -> 401" ($r.Code -eq 401) $r.Code

$r = Invoke-Api $owner POST "/auth/signup" "{`"name`":`"Smoke Owner`",`"email`":`"owner$stamp@example.com`",`"password`":`"password123`"}"
Check "owner signup -> 201" ($r.Code -eq 201) "$($r.Code) $($r.Text)"
$r = Invoke-Api $other POST "/auth/signup" "{`"name`":`"Smoke Other`",`"email`":`"other$stamp@example.com`",`"password`":`"password123`"}"
Check "other signup -> 201" ($r.Code -eq 201) "$($r.Code) $($r.Text)"

$r = Invoke-Api $owner POST "/polls" '{"question":"Only one option?","options":["Go"]}'
Check "one option -> 400 fields.options" ($r.Code -eq 400 -and $r.Json.fields.options) "$($r.Code) $($r.Text)"

$r = Invoke-Api $owner POST "/polls" '{"question":"Best language?","options":["Go","Rust","Zig"]}'
$ids = ($r.Json.poll.options | ForEach-Object { $_.id }) -join ","
Check "create live poll -> 201 options a,b,c" ($r.Code -eq 201 -and $ids -eq "a,b,c") "$($r.Code) $($r.Text)"
$live = $r.Json.poll.id

$voter1 = New-Jar "voter1"
$r = Invoke-Api $voter1 GET "/polls/$live"
Check "GET poll -> 200 counts.a 0 total 0" ($r.Code -eq 200 -and $r.Json.counts.a -eq 0 -and $r.Json.total -eq 0) "$($r.Code) $($r.Text)"
Check "voter_id cookie set" ((Get-Content $voter1 -Raw) -match "voter_id") "no cookie"

$r = Invoke-Api $anon GET "/polls/abc"
Check "GET /polls/abc -> 404" ($r.Code -eq 404) $r.Code
$r = Invoke-Api $anon GET "/polls/000000000000000000000000"
Check "GET unknown ObjectID -> 404" ($r.Code -eq 404) $r.Code

$r = Invoke-Api $owner GET "/polls/mine"
$mine = $r.Json.polls | Where-Object { $_.id -eq $live }
Check "mine lists poll with total 0" ($r.Code -eq 200 -and $mine -and $mine.total -eq 0) "$($r.Code) $($r.Text)"

$r = Invoke-Api $voter1 POST "/polls/$live/vote" '{"optionId":"a"}'
Check "vote -> 201 total 1" ($r.Code -eq 201 -and $r.Json.total -eq 1 -and $r.Json.myVote.optionId -eq "a") "$($r.Code) $($r.Text)"
$r = Invoke-Api $voter1 POST "/polls/$live/vote" '{"optionId":"b"}'
Check "vote again -> 409" ($r.Code -eq 409) "$($r.Code) $($r.Text)"

$voter2 = New-Jar "voter2"
$r = Invoke-Api $voter2 POST "/polls/$live/vote" '{"optionId":"z"}'
Check "unknown option -> 400 fields.optionId" ($r.Code -eq 400 -and $r.Json.fields.optionId) "$($r.Code) $($r.Text)"
$r = Invoke-Api $voter2 POST "/polls/$live/vote" '{"optionId":"a","predictedOptionId":"b"}'
Check "prediction on live poll -> 400 fields.predictedOptionId" ($r.Code -eq 400 -and $r.Json.fields.predictedOptionId) "$($r.Code) $($r.Text)"

$r = Invoke-Api $other POST "/polls/$live/close"
Check "other user close -> 404" ($r.Code -eq 404) $r.Code
$r = Invoke-Api $owner POST "/polls/$live/close"
Check "owner close -> 200 closed" ($r.Code -eq 200 -and $r.Json.poll.status -eq "closed") "$($r.Code) $($r.Text)"
$r = Invoke-Api $owner POST "/polls/$live/close"
Check "close again -> 200" ($r.Code -eq 200 -and $r.Json.poll.status -eq "closed") $r.Code
$r = Invoke-Api $voter2 POST "/polls/$live/vote" '{"optionId":"a"}'
Check "vote after close -> 403 poll is closed" ($r.Code -eq 403 -and $r.Json.error -eq "poll is closed") "$($r.Code) $($r.Text)"

$r = Invoke-Api $owner POST "/polls" '{"question":"Pizza or pasta?","options":["Pizza","Pasta"],"mode":"reveal","readTheRoom":true}'
Check "create reveal poll -> 201" ($r.Code -eq 201 -and $r.Json.poll.readTheRoom) "$($r.Code) $($r.Text)"
$reveal = $r.Json.poll.id

$r = Invoke-Api $voter1 GET "/polls/$reveal"
Check "open reveal GET has no counts" ($r.Code -eq 200 -and -not (Has-Key $r.Json "counts")) $r.Text
$r = Invoke-Api $voter1 POST "/polls/$reveal/vote" '{"optionId":"a","predictedOptionId":"a"}'
Check "reveal vote with prediction -> 201 no counts" ($r.Code -eq 201 -and -not (Has-Key $r.Json "counts") -and $r.Json.total -eq 1) "$($r.Code) $($r.Text)"
$r = Invoke-Api $voter2 POST "/polls/$reveal/vote" '{"optionId":"a","predictedOptionId":"b"}'
Check "second reveal voter -> total 2" ($r.Code -eq 201 -and $r.Json.total -eq 2) "$($r.Code) $($r.Text)"
$r = Invoke-Api $owner GET "/polls/mine"
$mine = $r.Json.polls | Where-Object { $_.id -eq $reveal }
Check "mine shows reveal total 2" ($mine -and $mine.total -eq 2) $r.Text
$r = Invoke-Api $owner POST "/polls/$reveal/close"
Check "close reveal -> counts + winners + predictions" ($r.Code -eq 200 -and $r.Json.counts.a -eq 2 -and ($r.Json.reveal.winners -contains "a") -and $r.Json.reveal.predictions.a -eq 1) "$($r.Code) $($r.Text)"
$r = Invoke-Api $voter1 GET "/polls/$reveal"
Check "voter sees calledIt after close" ($r.Json.myVote.calledIt -eq $true) $r.Text

$r = Invoke-Api $owner POST "/polls" '{"question":"Rate limit poll?","options":["Yes","No"]}'
$rl = $r.Json.poll.id
$spam = New-Jar "spammer"
$codes = @()
for ($i = 1; $i -le 11; $i++) { $codes += (Invoke-Api $spam POST "/polls/$rl/vote" '{"optionId":"a"}').Code }
Check "11th rapid vote from one voter -> 429" ($codes[10] -eq 429 -and ($codes[0..9] -notcontains 429)) ($codes -join ",")

foreach ($id in @($live, $reveal, $rl)) {
    $r = Invoke-Api $owner DELETE "/polls/$id"
    if ($id -eq $live) { Check "delete -> 204" ($r.Code -eq 204) $r.Code }
}
$r = Invoke-Api $anon GET "/polls/$live"
Check "GET after delete -> 404" ($r.Code -eq 404) $r.Code

Remove-Item -Recurse -Force $work
if ($script:failed -gt 0) { Write-Host "$script:failed check(s) failed" -ForegroundColor Red; exit 1 }
Write-Host "All checks passed" -ForegroundColor Green
exit 0
