# Puts the demo database and its demo-sql function on Supabase. You confirm each change.
param([string]$Ref = 'bojbicbgdldonfayextr')

Write-Host "`n1/2  Create the demo tables and the read-only login." -ForegroundColor Cyan
npx supabase db push --remote
if ($LASTEXITCODE) { Write-Host 'Stopped: the step above failed.' -ForegroundColor Red; exit 1 }

Write-Host "`n2/2  Deploy the demo-sql function." -ForegroundColor Cyan
npx supabase functions deploy demo-sql --no-verify-jwt --project-ref $Ref
if ($LASTEXITCODE) { Write-Host 'Stopped: the step above failed.' -ForegroundColor Red; exit 1 }

Write-Host "`nDone. Tell Claude in the chat." -ForegroundColor Green
