param([Parameter(Mandatory = $true)][ValidatePattern('^[a-z0-9]+$')][string]$Token)

$ErrorActionPreference = 'Stop'
$leasePath = Join-Path (Get-Location) 'data/istanbul-lofi/rain.lease'
$soundPath = Join-Path $PSScriptRoot 'rain.wav'

function Test-RainLease {
    try { $lease = [IO.File]::ReadAllText($leasePath) } catch { return $false }
    if ($lease -notmatch ('^' + $Token + ' (\d+)$')) { return $false }
    return [long]$Matches[1] -gt [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
}

if (-not (Test-RainLease)) { exit 0 }
$player = New-Object System.Media.SoundPlayer $soundPath
$uptime = [Diagnostics.Stopwatch]::StartNew()
try {
    $player.Load()
    if (-not (Test-RainLease)) { exit 0 }
    $player.PlayLooping()
    while ($uptime.Elapsed.TotalMinutes -lt 9 -and (Test-RainLease)) {
        Start-Sleep -Milliseconds 300
    }
} finally {
    $player.Stop()
    $player.Dispose()
}
