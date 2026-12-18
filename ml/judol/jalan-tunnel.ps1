# Menyalakan layanan model judol + Cloudflare Tunnel (model-jagalive.qurne.com) supaya situs JagaLive di Vercel
# bisa memakai model. Jalankan:  powershell -ExecutionPolicy Bypass -File D:\Codingan\venture\ml\judol\jalan-tunnel.ps1
# Butuh: .venv (lihat README), .env.tunnel berisi JUDOL_TOKEN=..., dan ~/.cloudflared/jagalive-model.yml.
# Laptop harus tetap menyala dan tidak tidur; bila mati, situs otomatis kembali ke penilai bawaan.
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$line = Get-Content (Join-Path $here ".env.tunnel") | Where-Object { $_ -like "JUDOL_TOKEN=*" } | Select-Object -First 1
if (-not $line) { Write-Error "JUDOL_TOKEN tidak ada di .env.tunnel"; exit 1 }
$env:JUDOL_TOKEN = $line.Substring("JUDOL_TOKEN=".Length)
Start-Process -FilePath (Join-Path $here ".venv\Scripts\python.exe") -ArgumentList "server.py", "--port", "8765" -WorkingDirectory $here
Start-Process -FilePath "cloudflared" -ArgumentList "tunnel", "--config", "$HOME\.cloudflared\jagalive-model.yml", "run", "jagalive-model"
Write-Host "Model dan tunnel dinyalakan (dua jendela baru). Tunggu +-30 detik sampai model siap."
