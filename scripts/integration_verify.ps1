$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:8000'
$report = [ordered]@{}

function Redact([string]$s) {
  if (-not $s) { return $s }
  return [regex]::Replace($s, '(hsk_|gsk_|sk-)[A-Za-z0-9_\-]+', '[REDACTED]')
}

$login = Invoke-RestMethod -Method POST "$base/api/auth/login" -ContentType 'application/json' -Body '{"email":"admin@nexora.tech","password":"NexoraDemo!2026","organization_slug":"nexora"}'
$h = @{ Authorization = "Bearer $($login.access_token)" }

$integ = Invoke-RestMethod "$base/api/settings/integrations" -Headers $h
$report.hindsight_connected = [bool]$integ.hindsight.connected
$report.hindsight_mode = $integ.hindsight.mode
$report.hindsight_base_url = $integ.hindsight.base_url
$report.hindsight_api_version = $integ.hindsight.api_version
$report.hindsight_message = Redact ([string]$integ.hindsight.message)
$report.groq_configured = [bool]$integ.groq.configured
$report.groq_model = $integ.groq.model
$report.bank_id = $integ.bank_id

Write-Host 'SYNC...'
$sync = Invoke-RestMethod -Method POST "$base/api/settings/sync-hindsight" -Headers $h
$report.sync_ok = [bool]$sync.ok
$report.sync_synced = $sync.synced
$report.sync_skipped = $sync.skipped_already_retained
$report.sync_failed = $sync.failed
$report.sync_errors = @($sync.errors | ForEach-Object { Redact ([string]$_) })
$report.sync_total_local = $sync.total_local_memories

Write-Host 'RECALL...'
$recall = Invoke-RestMethod -Method POST "$base/api/memories/recall" -Headers $h -ContentType 'application/json' -Body '{"query":"Payment API database connection pool exhaustion unclosed connections"}'
$report.recall_connected = [bool]$recall.hindsight.connected
$report.recall_count = @($recall.results).Count
if ($recall.results -and @($recall.results).Count -gt 0) {
  $t = [string]$recall.results[0].text
  $report.recall_sample = $t.Substring(0, [Math]::Min(160, $t.Length))
} else {
  $report.recall_sample = ''
}
$report.recall_error = Redact ([string]$recall.error)

Write-Host 'PREFLIGHT ON...'
$preOn = Invoke-RestMethod -Method POST "$base/api/preflight" -Headers $h -ContentType 'application/json' -Body '{"title":"Increase Payment API concurrency","proposal":"Raise Payment API concurrency 3x without updating connection management or pool settings.","service":"Payment API","memory_enabled":true}'
$report.preflight_on_risk = $preOn.risk_level
$report.preflight_on_evidence = @($preOn.evidence).Count
$report.preflight_on_risks = @($preOn.risks).Count
$report.preflight_on_checklist = @($preOn.testing_checklist).Count
$report.preflight_on_blocked = [bool]$preOn.execution_blocked
$report.preflight_on_groq = [bool]$preOn.groq_used
$report.preflight_on_mode = $preOn.analysis_mode
$report.preflight_on_hs_err = Redact ([string]$preOn.hindsight_error)
$report.preflight_on_reflect_len = if ($preOn.hindsight_reflect) { ([string]$preOn.hindsight_reflect).Length } else { 0 }
$report.preflight_on_retrieved = @($preOn.retrieved_memories).Count
$aid = $preOn.assessment_id

Write-Host 'PREFLIGHT OFF...'
$preOff = Invoke-RestMethod -Method POST "$base/api/preflight" -Headers $h -ContentType 'application/json' -Body '{"title":"Increase Payment API concurrency","proposal":"Raise Payment API concurrency 3x without updating connection management or pool settings.","service":"Payment API","memory_enabled":false}'
$report.preflight_off_risk = $preOff.risk_level
$report.preflight_off_evidence = @($preOff.evidence).Count
$report.preflight_off_groq = [bool]$preOff.groq_used
$report.preflight_off_mode = $preOff.analysis_mode

Write-Host 'LEARNING LAB...'
$lab = Invoke-RestMethod -Method POST "$base/api/learning-lab/compare" -Headers $h -ContentType 'application/json' -Body '{"title":"Increase Payment API concurrency","proposal":"Increase concurrency without updating connection management.","service":"Payment API"}'
$report.lab_evidence_with = $lab.delta.evidence_with
$report.lab_evidence_without = $lab.delta.evidence_without
$report.lab_risks_with = $lab.delta.risks_with
$report.lab_risks_without = $lab.delta.risks_without
$report.lab_with_groq = [bool]$lab.with_memory.groq_used
$report.lab_without_groq = [bool]$lab.without_memory.groq_used

$stamp = Get-Date -Format 'yyyyMMddHHmmss'
Write-Host "OUTCOME $stamp..."
$outcomeBodyObj = @{
  assessment_id = $aid
  title = "Verified retry-handler leak ${stamp}"
  outcome = "Verified outcome ${stamp}: concurrent load testing found Payment API retry handler leaves DB connections unclosed when retries exhaust. Must fix retry finally-release before concurrency increases."
  was_recommendation_useful = $true
  correction_notes = 'Always audit retry paths for connection lifecycle.'
  verified = $true
  retain_to_hindsight = $true
  service = 'Payment API'
  team = 'Development'
}
$outcome = Invoke-RestMethod -Method POST "$base/api/outcomes" -Headers $h -ContentType 'application/json' -Body ($outcomeBodyObj | ConvertTo-Json)
$report.outcome_memory_id = $outcome.memory_id
$report.outcome_retained_hindsight = [bool]$outcome.retained_in_hindsight
$report.outcome_hs_err = Redact ([string]$outcome.hindsight_error)

Write-Host 'WAIT INDEX...'
Start-Sleep -Seconds 5

Write-Host 'REASSESS...'
$pre2Body = @{
  title = "Reassess after retry leak ${stamp}"
  proposal = "Increase Payment API concurrency after discovering retry handler connection leak ${stamp}. Check retry handler risks."
  service = 'Payment API'
  memory_enabled = $true
} | ConvertTo-Json
$pre2 = Invoke-RestMethod -Method POST "$base/api/preflight" -Headers $h -ContentType 'application/json' -Body $pre2Body
$blob = ($pre2 | ConvertTo-Json -Depth 8).ToLower()
$report.post_retry_mentioned = ($blob -match 'retry')
$report.post_risk = $pre2.risk_level
$report.post_evidence = @($pre2.evidence).Count
$report.post_retrieved = @($pre2.retrieved_memories).Count
$report.post_groq = [bool]$pre2.groq_used
$report.post_reflect_len = if ($pre2.hindsight_reflect) { ([string]$pre2.hindsight_reflect).Length } else { 0 }

$an = Invoke-RestMethod "$base/api/analytics/overview" -Headers $h
$report.analytics_memory_count = $an.memory_count
$report.analytics_retained = $an.retained_in_hindsight

$suffix = [guid]::NewGuid().ToString().Substring(0, 8)
$signup = Invoke-RestMethod -Method POST "$base/api/auth/signup" -ContentType 'application/json' -Body (@{
  email = "iso${suffix}@gmail.com"
  password = 'IsoPass!2026'
  full_name = 'Iso User'
  organization_name = "Iso Org ${suffix}"
  team = 'QA'
  role = 'admin'
} | ConvertTo-Json)
$h2 = @{ Authorization = "Bearer $($signup.access_token)" }
$other = Invoke-RestMethod "$base/api/memories" -Headers $h2
$report.org_isolation_other_count = @($other).Count

Write-Host 'RESYNC...'
$sync2 = Invoke-RestMethod -Method POST "$base/api/settings/sync-hindsight" -Headers $h
$report.resync_synced = $sync2.synced
$report.resync_skipped = $sync2.skipped_already_retained
$report.resync_failed = $sync2.failed

$outPath = Join-Path $PSScriptRoot '..\docs\INTEGRATION_LIVE_EVIDENCE.json'
($report | ConvertTo-Json -Depth 6) | Set-Content -Path $outPath -Encoding utf8
Write-Host 'SAVED'
$report | ConvertTo-Json -Depth 6
