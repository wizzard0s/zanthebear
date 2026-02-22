# ZantheBear FTP Deployment Script — EXAMPLE
# Copy to deploy.ps1 and fill in your FTP credentials.
# deploy.ps1 is excluded from version control (.gitignore).

$FTP_HOST   = "ftp.yourdomain.co.za"
$FTP_USER   = "ftpuser@yourdomain.co.za"
$FTP_PASS   = 'your_ftp_password'
$FTP_ROOT   = ""   # FTP home is already public_html

$LOCAL_OUT  = Join-Path $PSScriptRoot "out"
$LOCAL_API  = Join-Path $PSScriptRoot "api"

# --- rest of deploy logic (see deploy.ps1) ---
