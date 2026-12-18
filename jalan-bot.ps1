# Menyalakan bot JagaLive untuk situs online (jagalive.qurne.com):
#   1. model AI judol + Cloudflare Tunnel (ml/judol/jalan-tunnel.ps1), bila belum menyala;
#   2. worker YouTube mode multi-channel yang tersambung ke database Neon (sama dengan situs online).
# Jalankan:  powershell -ExecutionPolicy Bypass -File D:\Codingan\venture\jalan-bot.ps1
# Sekali saja: isi apps/worker/.env.neon dengan  DATABASE_URL=<connection string Neon tanpa -pooler>
# (file ini tidak ikut ke git). Biarkan jendela ini terbuka selama live; tutup jendela untuk berhenti.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$neonFile = Join-Path $root "apps\worker\.env.neon"

if (-not (Test-Path $neonFile)) {
  Set-Content -Path $neonFile -Encoding utf8 -Value "DATABASE_URL="
  Write-Host "File $neonFile dibuat. Isi DATABASE_URL dengan connection string Neon (tanpa -pooler), simpan, lalu jalankan skrip ini lagi." -ForegroundColor Yellow
  notepad $neonFile
  exit 1
}
$dbLine = Get-Content $neonFile | Where-Object { $_ -match "^\s*DATABASE_URL\s*=" } | Select-Object -First 1
$db = if ($dbLine) { ($dbLine -replace "^\s*DATABASE_URL\s*=\s*", "").Trim().Trim('"').Trim("'") } else { "" }
if ($db -notmatch "^postgres(ql)?://") {
  Write-Host "DATABASE_URL di $neonFile belum diisi atau tidak valid (harus diawali postgresql://)." -ForegroundColor Red
  notepad $neonFile
  exit 1
}
if ($db -match "localhost|127\.0\.0\.1") {
  Write-Host "DATABASE_URL masih menunjuk database lokal. Pakai connection string Neon." -ForegroundColor Red
  exit 1
}

# Model AI: nyalakan bila port 8765 belum dipakai.
$modelUp = Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue
if (-not $modelUp) {
  & (Join-Path $root "ml\judol\jalan-tunnel.ps1")
} else {
  Write-Host "Model AI sudah menyala di port 8765."
}

# Worker memakai model lokal yang sama, dengan token dari .env.tunnel.
$tokenLine = Get-Content (Join-Path $root "ml\judol\.env.tunnel") | Where-Object { $_ -like "JUDOL_TOKEN=*" } | Select-Object -First 1
if ($tokenLine) { $env:JUDOL_ML_TOKEN = $tokenLine.Substring("JUDOL_TOKEN=".Length) }
$env:JUDOL_ML_URL = "http://127.0.0.1:8765"
$env:DATABASE_URL = $db
$env:DIRECT_URL = $db

Write-Host "Bot JagaLive menyala (database Neon). Mulai live di YouTube lalu buka Live Monitor di jagalive.qurne.com." -ForegroundColor Green
Write-Host "Tekan Ctrl+C atau tutup jendela ini untuk menghentikan bot."
Set-Location $root
npm run worker
