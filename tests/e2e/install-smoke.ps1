param(
  [string] $Installer
)

$ErrorActionPreference = 'Stop'
$workspace = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
if (-not $Installer) {
  $version = (Get-Content -Raw -LiteralPath (Join-Path $workspace 'src-tauri\tauri.conf.json') | ConvertFrom-Json).version
  $Installer = "src-tauri\target\debug\bundle\nsis\Scriba_${version}_x64-setup.exe"
}
$package = (Resolve-Path -LiteralPath (Join-Path $workspace $Installer)).Path
$existing = Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue |
  Where-Object DisplayName -eq 'Scriba'
if ($existing) {
  throw 'Ya existe una instalación de Scriba. La prueba requiere otro perfil de Windows.'
}

$parent = [System.IO.Path]::TrimEndingDirectorySeparator((Resolve-Path -LiteralPath ([System.IO.Path]::GetTempPath())).Path)
$destination = Join-Path $parent ('scriba-install-' + [guid]::NewGuid().ToString('N'))
if (([System.IO.Path]::GetDirectoryName($destination)) -ne $parent) {
  throw 'El destino de prueba no es temporal.'
}

try {
  $install = Start-Process -FilePath $package -ArgumentList @('/S', "/D=$destination") -WindowStyle Hidden -Wait -PassThru
  if ($install.ExitCode -ne 0) { throw "El instalador terminó con código $($install.ExitCode)." }
  $binary = Join-Path $destination 'scriba.exe'
  if (-not (Test-Path -LiteralPath $binary -PathType Leaf)) { throw 'Falta el ejecutable instalado.' }
  & node (Join-Path $PSScriptRoot 'windows-smoke.mjs') $binary
  if ($LASTEXITCODE -ne 0) { throw 'Falló la prueba de Scriba instalado.' }
} finally {
  $uninstaller = Join-Path $destination 'uninstall.exe'
  if (Test-Path -LiteralPath $uninstaller -PathType Leaf) {
    $cleanup = Start-Process -FilePath $uninstaller -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
    if ($cleanup.ExitCode -ne 0) { Write-Warning 'El desinstalador de prueba requiere revisión.' }
  }
}
