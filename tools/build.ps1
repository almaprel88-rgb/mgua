param([string]$Version = (Get-Content -LiteralPath (Join-Path $PSScriptRoot '..\VERSION') -Raw).Trim())
$ErrorActionPreference = 'Stop'
if (!$env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT = Join-Path $env:USERPROFILE 'android-build\sdk' }
if (!$env:JAVA_HOME) { $env:JAVA_HOME = Join-Path $env:USERPROFILE 'android-build\jdk' }
$keyDir = Join-Path $env:LOCALAPPDATA 'MGUA\signing'
if (!$env:MGUA_KEYSTORE) { $env:MGUA_KEYSTORE = Join-Path $keyDir 'mgua.jks' }
if (!$env:MGUA_SIGN_PASSWORD) {
    $passwordFile = Join-Path $keyDir 'password.dpapi'
    if (!(Test-Path -LiteralPath $passwordFile)) { throw 'Configure the release signing key and MGUA_SIGN_PASSWORD first.' }
    $secure = ConvertTo-SecureString ((Get-Content -Raw -LiteralPath $passwordFile).Trim())
    $env:MGUA_SIGN_PASSWORD = [Net.NetworkCredential]::new('', $secure).Password
}
try {
    python (Join-Path $PSScriptRoot 'build.py') --version $Version
    if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }
} finally { Remove-Item Env:\MGUA_SIGN_PASSWORD -ErrorAction SilentlyContinue }
