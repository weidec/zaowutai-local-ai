#requires -Version 5.1
<#
Downloads the two large runtime files that are intentionally kept out of Git:
  * llama.cpp b13368 Windows x64 CPU runtime (~27 MB zip)
  * Qwen3-0.6B-Q8_0.gguf (~639 MB)

Usage (from the repository root):
  powershell -ExecutionPolicy Bypass -File .\setup.ps1

The script is idempotent: existing verified files are left alone. The browser-only
tools work without this script; it is only needed for the bundled local AI.
#>
param([switch]$SkipModel)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$engine = Join-Path $root 'engine'
New-Item -ItemType Directory -Force -Path $engine | Out-Null

$engineZipUrl = 'https://github.com/ggml-org/llama.cpp/releases/download/b13368/llama-b13368-bin-win-cpu-x64.zip'
$engineZipHash = '6ddc1b22f4d41c191097cb1474e6ccc64d76f006c2b178cb04c61e64cddc103f'
$modelUrls = @(
    'https://modelscope.cn/models/Qwen/Qwen3-0.6B-GGUF/resolve/master/Qwen3-0.6B-Q8_0.gguf',
    'https://www.modelscope.cn/models/Qwen/Qwen3-0.6B-GGUF/resolve/master/Qwen3-0.6B-Q8_0.gguf',
    'https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q8_0.gguf'
)
$modelHash = '9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031'
$modelName = 'Qwen3-0.6B-Q8_0.gguf'

function Get-Hash([string]$path) {
    return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Invoke-Download([string]$url, [string]$destination) {
    Write-Host ("  GET " + $url)
    $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
    if ($curl) {
        & $curl.Source --location --fail --retry 3 --retry-delay 2 --connect-timeout 25 --output $destination $url
        if ($LASTEXITCODE -ne 0) { throw ("curl failed with exit code " + $LASTEXITCODE) }
    } else {
        $old = $ProgressPreference
        $ProgressPreference = 'SilentlyContinue'
        try { Invoke-WebRequest -Uri $url -OutFile $destination -UseBasicParsing }
        finally { $ProgressPreference = $old }
    }
}

$server = Join-Path $engine 'llama-server.exe'
if (-not (Test-Path -LiteralPath $server)) {
    Write-Host '1/2 Downloading the llama.cpp runtime...'
    $zip = Join-Path $env:TEMP 'zaowutai-llama-b13368.zip'
    Invoke-Download $engineZipUrl $zip
    $actual = Get-Hash $zip
    if ($actual -ne $engineZipHash) {
        Remove-Item -LiteralPath $zip -Force -ErrorAction SilentlyContinue
        throw ("Engine zip checksum mismatch. Expected " + $engineZipHash + " but got " + $actual)
    }
    Expand-Archive -LiteralPath $zip -DestinationPath $engine -Force
    Remove-Item -LiteralPath $zip -Force -ErrorAction SilentlyContinue
} else {
    Write-Host '1/2 llama.cpp runtime already present.'
}
if (-not (Test-Path -LiteralPath $server)) { throw 'llama-server.exe is missing after extraction.' }

$model = Join-Path $engine $modelName
if ($SkipModel) {
    Write-Host '2/2 Skipping the model (SkipModel). Browser-only tools remain usable.'
} elseif ((Test-Path -LiteralPath $model) -and ((Get-Hash $model) -eq $modelHash)) {
    Write-Host '2/2 Model already present and verified.'
} else {
    Write-Host '2/2 Downloading Qwen3-0.6B-Q8_0.gguf (~639 MB). This can take a while...'
    $ok = $false
    $lastError = ''
    foreach ($url in $modelUrls) {
        try {
            Invoke-Download $url $model
            $actual = Get-Hash $model
            if ($actual -eq $modelHash) { $ok = $true; break }
            $lastError = 'checksum mismatch: ' + $actual
        } catch {
            $lastError = $_.Exception.Message
        }
        if (Test-Path -LiteralPath $model) { Remove-Item -LiteralPath $model -Force -ErrorAction SilentlyContinue }
    }
    if (-not $ok) { throw ('Could not download a verified model: ' + $lastError) }
}

Write-Host ''
Write-Host 'Done. Double-click the Windows launcher (the .cmd file next to this script).'
Write-Host 'The app opens at http://127.0.0.1:19387/ and binds to localhost only.'
