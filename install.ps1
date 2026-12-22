# Installs oc-agy on Windows for OpenCode and OpenChamber.
#
#   irm https://raw.githubusercontent.com/ishrakr/oc-agy/main/install.ps1 | iex
#
# What it does, all inside your user profile (no admin rights):
#   1. Downloads the latest release zip (or the version in $env:OC_AGY_VERSION, such as "v0.9.0")
#      into %USERPROFILE%\.config\opencode\oc-agy, replacing an earlier copy.
#   2. Adds "./oc-agy" to "plugins" in your global opencode.json, keeping every other setting.
#   3. Puts an `oc-agy` command on your user PATH for adding Google accounts.
#   4. If OpenChamber is installed and running, adds its Antigravity quota extension.
#   5. Removes the command and plugin folder of versions before 0.9.0, which were called oc-agy-acp.
# Set OC_AGY_NO_QUOTA=1 to skip step 4.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Repo = 'ishrakr/oc-agy'
$Version = if ($env:OC_AGY_VERSION) { $env:OC_AGY_VERSION } else { 'latest' }
if ($Version -ne 'latest' -and -not $Version.StartsWith('v')) { $Version = "v$Version" }
$ConfigHome = if ($env:XDG_CONFIG_HOME) { $env:XDG_CONFIG_HOME } else { Join-Path $env:USERPROFILE '.config' }
$ConfigDir = Join-Path $ConfigHome 'opencode'
$Target = Join-Path $ConfigDir 'oc-agy'
$BinDir = Join-Path $env:LOCALAPPDATA 'oc-agy\bin'
$OldTarget = Join-Path $ConfigDir 'oc-agy-acp'
$OldCommand = Join-Path $env:LOCALAPPDATA 'oc-agy-acp'

function Say($text) { Write-Host "==> $text" -ForegroundColor Cyan }
function Note($text) { Write-Host "    $text" }
function Warn($text) { Write-Host "    $text" -ForegroundColor Yellow }

# A JavaScript runtime for the `oc-agy` command, so Node.js is not required: Node.js when
# installed, else the Bun inside the OpenCode CLI, else OpenChamber's or OpenCode Desktop's own runtime.
function Find-Runtime {
    $node = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($node) { return @{ Exe = $node.Source; Env = $null } }
    $bun = @()
    $oc = Get-Command opencode.exe -ErrorAction SilentlyContinue
    if ($oc) { $bun += $oc.Source }
    $bun += Join-Path $env:USERPROFILE '.opencode\bin\opencode.exe'
    foreach ($exe in $bun) { if (Test-Path $exe) { return @{ Exe = $exe; Env = 'BUN_BE_BUN' } } }
    $chamber = Join-Path $env:LOCALAPPDATA 'Programs\@openchamberelectron\OpenChamber.exe'
    if (Test-Path $chamber) { return @{ Exe = $chamber; Env = 'ELECTRON_RUN_AS_NODE' } }
    $desktop = Join-Path $env:APPDATA 'ai.opencode.desktop\cli'
    if (Test-Path $desktop) {
        $cli = Get-ChildItem $desktop -Directory -ErrorAction SilentlyContinue |
            Sort-Object { try { [version]$_.Name } catch { [version]'0.0' } } -Descending |
            ForEach-Object { Join-Path $_.FullName 'opencode-cli.exe' } |
            Where-Object { Test-Path $_ } | Select-Object -First 1
        if ($cli) { return @{ Exe = $cli; Env = 'BUN_BE_BUN' } }
    }
    return $null
}

Say "Downloading oc-agy ($Version)"
$url = if ($Version -eq 'latest') {
    "https://github.com/$Repo/releases/latest/download/oc-agy.zip"
} else {
    "https://github.com/$Repo/releases/download/$Version/oc-agy.zip"
}
$work = Join-Path ([IO.Path]::GetTempPath()) ("oc-agy-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
try {
    $zip = Join-Path $work 'oc-agy.zip'
    Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
    $sumFile = Join-Path $work 'oc-agy.zip.sha256'
    $haveSum = $true
    try { Invoke-WebRequest -Uri "$url.sha256" -OutFile $sumFile -UseBasicParsing } catch { $haveSum = $false }
    if ($haveSum) {
        $expected = ((Get-Content $sumFile -Raw).Trim() -split '\s+')[0]
        # Get-FileHash is missing in Windows PowerShell started from PowerShell 7.
        $sha256 = [Security.Cryptography.SHA256]::Create()
        $actual = [BitConverter]::ToString($sha256.ComputeHash([IO.File]::ReadAllBytes($zip))) -replace '-', ''
        if ($expected -notmatch '^[0-9a-fA-F]{64}$' -or $expected -ne $actual) { throw "Checksum mismatch for $url" }
    } else {
        Warn 'No checksum published for this release; skipped the check.'
    }
    Expand-Archive -Path $zip -DestinationPath $work -Force
    $staged = Join-Path $work 'oc-agy'
    if (-not (Test-Path (Join-Path $staged 'dist\server\index.js'))) { throw 'The release zip is missing dist\server\index.js.' }

    Say "Installing into $Target"
    New-Item -ItemType Directory -Path $ConfigDir -Force | Out-Null
    if (Test-Path $Target) {
        $old = "$Target.old-" + [guid]::NewGuid().ToString('N').Substring(0, 8)
        Move-Item $Target $old
        Move-Item $staged $Target
        Remove-Item $old -Recurse -Force -ErrorAction SilentlyContinue
    } else {
        Move-Item $staged $Target
    }
} finally {
    Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
}
$version = (Get-Content (Join-Path $Target 'package.json') -Raw | ConvertFrom-Json).version
Note "Installed version $version."

Say 'Adding the oc-agy command'
$runtime = Find-Runtime
$cli = Join-Path $Target 'bin\oc-agy.js'
New-Item -ItemType Directory -Path $BinDir -Force | Out-Null
$shim = Join-Path $BinDir 'oc-agy.cmd'
if ($runtime) {
    $setEnv = if ($runtime.Env) { "set `"$($runtime.Env)=1`"`r`n" } else { '' }
    $shimText = "@echo off`r`nsetlocal`r`n$setEnv`"$($runtime.Exe)`" `"$cli`" %*`r`nexit /b %ERRORLEVEL%`r`n"
    Set-Content -Path $shim -Value $shimText -Encoding ascii -NoNewline
    $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
    $entries = @($userPath -split ';' | Where-Object { $_ })
    if ($entries -notcontains $BinDir) {
        [Environment]::SetEnvironmentVariable('Path', (($entries + $BinDir) -join ';'), 'User')
        Note "Added $BinDir to your user PATH. Open a new terminal to use oc-agy."
    }
    $env:Path = "$env:Path;$BinDir"
} else {
    Warn 'Found no Node.js or OpenCode to run the oc-agy command; skipped it.'
    Warn 'Install Node.js or the OpenCode CLI and run this installer again to add it.'
}

Say 'Turning the plugin on in OpenCode'
$enabled = $true
$config = Join-Path $ConfigDir 'opencode.jsonc'
if (-not (Test-Path $config)) { $config = Join-Path $ConfigDir 'opencode.json' }
if ($runtime) {
    & $shim enable $config
    if ($LASTEXITCODE -ne 0) { throw "Could not update $config." }
} elseif (-not (Test-Path $config)) {
    $json = '{' + "`n" + '  "$schema": "https://opencode.ai/config.json",' + "`n" + '  "plugins": ["./oc-agy"]' + "`n" + '}' + "`n"
    [IO.File]::WriteAllText($config, $json)
    Note "Created $config."
} else {
    $enabled = $false
    Warn "Add `"./oc-agy`" to `"plugins`" in $config."
}

# OpenChamber's local server answers on the port in its settings; the quota extension is
# added through its API the same way Settings > Extensions adds a folder.
if (-not $env:OC_AGY_NO_QUOTA) {
    $settings = Join-Path $env:USERPROFILE '.config\openchamber\settings.json'
    if (Test-Path $settings) {
        Say 'Adding the Antigravity quota extension to OpenChamber'
        $port = $null
        try { $port = (Get-Content $settings -Raw | ConvertFrom-Json).desktopLocalPort } catch {}
        $quota = Join-Path $Target 'openchamber-quota'
        $added = $false
        if ($port) {
            try {
                $base = "http://127.0.0.1:$port/api/guests"
                $installed = (Invoke-RestMethod -Uri $base -TimeoutSec 5).guests | Where-Object { $_.id -eq 'antigravity-quota' }
                $oldQuota = Join-Path $OldTarget 'openchamber-quota'
                if ($installed -and $installed.path -and $installed.path -ne $oldQuota -and (Test-Path $installed.path)) {
                    Note 'Already added.'
                } else {
                    $body = @{ path = $quota; replace = $true } | ConvertTo-Json
                    Invoke-RestMethod -Uri $base -Method Post -ContentType 'application/json' -Body $body -TimeoutSec 15 | Out-Null
                    Note 'Added. Open Settings > Extensions and allow its local service.'
                }
                $added = $true
            } catch {}
        }
        if (-not $added) {
            Note "Couldn't reach OpenChamber. Open it and run this installer again, or add this folder in Settings > Extensions:"
            Note "  $quota"
        }
    }
}

$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
$oldBin = Join-Path $OldCommand 'bin'
$entries = @($userPath -split ';' | Where-Object { $_ })
if ($entries -contains $oldBin) {
    [Environment]::SetEnvironmentVariable('Path', (@($entries | Where-Object { $_ -ne $oldBin }) -join ';'), 'User')
}
if (Test-Path $OldCommand) {
    Say 'Removing the old oc-agy-acp command'
    Remove-Item $OldCommand -Recurse -Force -ErrorAction SilentlyContinue
    if (Test-Path $OldCommand) { Warn "Could not delete $OldCommand. Delete it yourself." }
}
if ($enabled -and (Test-Path $OldTarget)) {
    Say 'Removing the old oc-agy-acp plugin folder'
    if ((Get-Item $OldTarget -Force).LinkType -or (Test-Path (Join-Path $OldTarget '.git'))) {
        Warn "$OldTarget is a link or a Git clone, so it was kept. OpenCode no longer uses it."
    } else {
        Remove-Item $OldTarget -Recurse -Force -ErrorAction SilentlyContinue
        if (Test-Path $OldTarget) { Warn "Could not delete $OldTarget. Quit OpenChamber and OpenCode, then delete it." }
    }
}

Write-Host ''
Write-Host 'Done.' -ForegroundColor Green
Write-Host '  1. Sign in to Antigravity once, if you have not:  agy'
Write-Host '  2. Restart OpenCode or OpenChamber and pick a model under "Antigravity (ACP)".'
Write-Host '  More Google accounts:  oc-agy add "Work"   (in a new terminal)'
