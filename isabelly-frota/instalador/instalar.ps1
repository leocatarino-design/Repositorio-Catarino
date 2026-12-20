# Instalador do sistema Isabelly Frota (Windows 10/11). Não precisa de administrador.
# Copia o sistema para a pasta do usuário e cria os atalhos na Área de Trabalho e no menu Iniciar.
$ErrorActionPreference = 'Stop'
$nome    = 'Isabelly Frota'
$origem  = Split-Path -Parent $MyInvocation.MyCommand.Path
$destino = Join-Path $env:LOCALAPPDATA $nome
$dados   = Join-Path $destino 'dados'      # perfil próprio do navegador: os dados do sistema ficam aqui

function Titulo($t) { Write-Host ''; Write-Host "  $t" -ForegroundColor White }
function Ok($t)     { Write-Host "  [OK] $t" -ForegroundColor Green }

try {
  Clear-Host
  Write-Host ''
  Write-Host '  ==============================================' -ForegroundColor Red
  Write-Host "     Instalando o sistema $nome" -ForegroundColor White
  Write-Host '  ==============================================' -ForegroundColor Red

  # 1. Copiar os arquivos (reinstalar por cima NÃO apaga os dados lançados)
  Titulo 'Copiando os arquivos...'
  New-Item -ItemType Directory -Force -Path $destino, $dados, (Join-Path $destino 'Manuais') | Out-Null
  Copy-Item (Join-Path $origem 'Isabelly-Frota.html') $destino -Force
  Copy-Item (Join-Path $origem 'isabelly-frota.ico')  $destino -Force
  Get-ChildItem $origem -Filter '*.pdf' | Copy-Item -Destination (Join-Path $destino 'Manuais') -Force
  Get-ChildItem $destino -Recurse -File | Unblock-File -ErrorAction SilentlyContinue
  Ok "Sistema copiado para $destino"

  # 2. Achar o navegador (Edge vem em todo Windows 10/11; Chrome como alternativa)
  $nav = $null
  foreach ($exe in 'msedge.exe', 'chrome.exe') {
    foreach ($raiz in 'HKCU:', 'HKLM:') {
      $chave = "$raiz\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\$exe"
      if (-not $nav -and (Test-Path $chave)) {
        $p = (Get-ItemProperty $chave).'(default)'
        if ($p -and (Test-Path $p)) { $nav = $p }
      }
    }
  }
  if (-not $nav) {
    $comuns = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
                "$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
                "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe")
    $nav = $comuns | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  }

  # 3. Criar os atalhos
  Titulo 'Criando os atalhos...'
  $html = Join-Path $destino 'Isabelly-Frota.html'
  $url  = ([System.Uri]$html).AbsoluteUri
  # Código deste computador (para a licença): tirado da identificação do Windows, sempre o mesmo nesta máquina
  try {
    $guid = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Cryptography' -ErrorAction Stop).MachineGuid
    $sha  = [System.Security.Cryptography.SHA256]::Create()
    $hash = $sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes("isabelly-frota|$guid"))
    $alf  = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    $maq  = 'W' + (-join (1..11 | ForEach-Object { $alf[$hash[$_] % 32] }))
    $url  = "$url`?maq=$maq"
    $codFmt = ($maq -replace '(.{4})(?=.)', '$1-')
  } catch { $codFmt = $null }
  $ico  = Join-Path $destino 'isabelly-frota.ico'
  $sh   = New-Object -ComObject WScript.Shell
  $menu = Join-Path ([Environment]::GetFolderPath('Programs')) $nome
  New-Item -ItemType Directory -Force -Path $menu | Out-Null

  function Atalho($arquivo, $alvo, $argumentos, $icone, $desc) {
    $s = $sh.CreateShortcut($arquivo)
    $s.TargetPath = $alvo
    if ($argumentos) { $s.Arguments = $argumentos }
    $s.WorkingDirectory = $destino
    if ($icone) { $s.IconLocation = "$icone,0" }
    $s.Description = $desc
    $s.Save()
  }
  if ($nav) {
    # Abre numa janela própria, sem barra de endereço, com um perfil só do sistema
    $argNav = "--app=`"$url`" --user-data-dir=`"$dados`" --no-first-run --no-default-browser-check --start-maximized"
  } else {
    $nav = $html; $argNav = $null
    Write-Host '  Aviso: Edge/Chrome não encontrado. O atalho vai abrir no navegador padrão.' -ForegroundColor Yellow
  }
  $desc = 'Gestão de frota e serviços'
  Atalho (Join-Path ([Environment]::GetFolderPath('Desktop')) "$nome.lnk") $nav $argNav $ico $desc
  Atalho (Join-Path $menu "$nome.lnk") $nav $argNav $ico $desc
  Get-ChildItem (Join-Path $destino 'Manuais') -Filter '*.pdf' | ForEach-Object {
    Atalho (Join-Path $menu ($_.BaseName + '.lnk')) $_.FullName $null $null $_.BaseName
  }
  Ok 'Atalho criado na Área de Trabalho'
  Ok 'Atalho criado no menu Iniciar (com os manuais)'
  if ($codFmt) { Write-Host ''; Write-Host "  Código deste computador (para a ativação): $codFmt" -ForegroundColor Yellow }

  Write-Host ''
  Write-Host '  ==============================================' -ForegroundColor Green
  Write-Host '     Pronto! Sistema instalado.' -ForegroundColor White
  Write-Host "     Para abrir: dois cliques em '$nome'" -ForegroundColor White
  Write-Host '     na Área de Trabalho.' -ForegroundColor White
  Write-Host '  ==============================================' -ForegroundColor Green
  Write-Host ''
  $r = Read-Host '  Abrir o sistema agora? (S/N)'
  if ($r -match '^[sS]') { Start-Process -FilePath (Join-Path ([Environment]::GetFolderPath('Desktop')) "$nome.lnk") }
}
catch {
  Write-Host ''
  Write-Host '  Não foi possível concluir a instalação:' -ForegroundColor Red
  Write-Host "  $($_.Exception.Message)" -ForegroundColor Red
  Write-Host '  Tire uma foto desta tela e envie para quem instalou o sistema.' -ForegroundColor Yellow
  Read-Host '  Aperte ENTER para fechar'
}
