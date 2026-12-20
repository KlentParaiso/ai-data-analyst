# Puts the database table and the AI proxy on Supabase.
# You confirm each change; your database password and Gemini key are typed hidden and never saved in a file.
param([string]$Ref = 'bojbicbgdldonfayextr')

function Stop-OnError { if ($LASTEXITCODE) { Write-Host 'Stopped: the step above failed.' -ForegroundColor Red; exit 1 } }

Write-Host "`n1/4  Link this folder to your Supabase project. Enter your DATABASE password when asked." -ForegroundColor Cyan
npx supabase link --project-ref $Ref
Stop-OnError

Write-Host "`n2/4  Create the usage table and the quota function." -ForegroundColor Cyan
npx supabase db push --remote
Stop-OnError

Write-Host "`n3/4  Save the proxy settings." -ForegroundColor Cyan
$secure = Read-Host 'Paste your Gemini API key (it stays hidden)' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
$key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$salt = ($bytes | ForEach-Object { $_.ToString('x2') }) -join ''
npx supabase secrets set --project-ref $Ref "GEMINI_API_KEY=$key" "IP_SALT_SECRET=$salt" GEMINI_MODEL=gemini-3.5-flash-lite ALLOWED_ORIGIN=https://klentparaiso.github.io VISITOR_DAILY_LIMIT=30 GLOBAL_DAILY_LIMIT=400 MAX_TOKENS=2048
$failed = $LASTEXITCODE
Remove-Variable key, secure, salt, bytes
if ($failed) { Write-Host 'Stopped: saving the settings failed.' -ForegroundColor Red; exit 1 }

Write-Host "`n4/4  Deploy the AI proxy." -ForegroundColor Cyan
npx supabase functions deploy llm-proxy --no-verify-jwt --project-ref $Ref
Stop-OnError

Write-Host "`nDone. Tell Claude in the chat." -ForegroundColor Green
