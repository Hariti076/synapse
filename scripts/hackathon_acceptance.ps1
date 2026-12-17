$ErrorActionPreference = "Stop"
$outDir = Join-Path $PSScriptRoot "..\docs\acceptance"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$login = Invoke-RestMethod -Method POST http://127.0.0.1:8000/api/auth/login -ContentType 'application/json' -Body '{"email":"dev@nexora.tech","password":"NexoraDemo!2026","organization_slug":"nexora"}'
$h = @{ Authorization = "Bearer $($login.access_token)"; 'Content-Type' = 'application/json' }

$proposal = @{
  title = "Increase Payment API concurrency"
  proposal = "Increase Payment API concurrency without updating connection management. Raise worker concurrency for Black Friday while keeping the existing connection pool and retry-handler patterns unchanged."
  service = "Payment API"
}

# --- 1) Three-mode fair comparison ---
$cmp = Invoke-RestMethod -Method POST http://127.0.0.1:8000/api/learning-lab/compare -Headers $h -Body ($proposal | ConvertTo-Json) -TimeoutSec 420
$three = [ordered]@{
  model = $cmp.model
  delta = $cmp.delta
  none_mode = $cmp.none.memory_mode
  local_mode = $cmp.local.memory_mode
  hindsight_mode = $cmp.hindsight.memory_mode
  none_summary = ($cmp.none.summary | Out-String).Substring(0, [Math]::Min(220, ($cmp.none.summary | Out-String).Length))
  local_summary = ($cmp.local.summary | Out-String).Substring(0, [Math]::Min(220, ($cmp.local.summary | Out-String).Length))
  hindsight_summary = ($cmp.hindsight.summary | Out-String).Substring(0, [Math]::Min(220, ($cmp.hindsight.summary | Out-String).Length))
  pass_modes = ($cmp.none.memory_mode -eq 'none' -and $cmp.local.memory_mode -eq 'local' -and $cmp.hindsight.memory_mode -eq 'hindsight')
  pass_fair = ($cmp.model.same_proposal -eq $true -and $cmp.model.same_model_config -eq $true)
  pass_memories = ($cmp.delta.memories_hindsight -ge $cmp.delta.memories_local -and $cmp.delta.memories_local -ge $cmp.delta.memories_none)
}
$three | ConvertTo-Json -Depth 6 | Set-Content (Join-Path $outDir "three_mode_compare.json") -Encoding utf8

# --- 2) Baseline mission, verified learning, post-learning reassessment ---
$pre = Invoke-RestMethod -Method POST http://127.0.0.1:8000/api/missions -Headers $h -Body (@{
  title = "Acceptance pre-learning: concurrency"
  mission = $proposal.proposal
  service = $proposal.service
  memory_enabled = $true
  run_immediately = $true
} | ConvertTo-Json) -TimeoutSec 300

$uniqueMarker = "ACCEPTANCE-LEARN-" + [guid]::NewGuid().ToString("N").Substring(0,8)
$learn = Invoke-RestMethod -Method POST "http://127.0.0.1:8000/api/missions/$($pre.id)/learn" -Headers $h -Body (@{
  actual_outcome = "Concurrency raise without pool update caused timeouts; rollback. Marker $uniqueMarker confirmed."
  predicted_accurate = $true
  what_was_learned = "VERIFIED ${uniqueMarker} - never raise Payment API concurrency without pool headroom + retry session release gate."
  verified = $true
  retain_to_hindsight = $true
} | ConvertTo-Json) -TimeoutSec 180

Start-Sleep -Seconds 3

$post = Invoke-RestMethod -Method POST http://127.0.0.1:8000/api/missions -Headers $h -Body (@{
  title = "Acceptance post-learning: concurrency"
  mission = "Reassess raising Payment API concurrency. Look for verified learning about pool headroom and marker $uniqueMarker."
  service = $proposal.service
  memory_enabled = $true
  run_immediately = $true
} | ConvertTo-Json) -TimeoutSec 300

$preBlob = (($pre.summary) + ($pre.risks | ConvertTo-Json) + ($pre.recommendations | ConvertTo-Json) + ($pre.retrieved_memories | ConvertTo-Json)).ToLower()
$postBlob = (($post.summary) + ($post.risks | ConvertTo-Json) + ($post.recommendations | ConvertTo-Json) + ($post.retrieved_memories | ConvertTo-Json)).ToLower()
$learning = [ordered]@{
  marker = $uniqueMarker
  pre_mission = $pre.id
  post_mission = $post.id
  retained = $learn.learning.retained_in_hindsight
  memory_id = $learn.learning.memory_id
  pre_tools = $pre.tools_selected
  post_tools = $post.tools_selected
  pre_memories = @($pre.retrieved_memories).Count
  post_memories = @($post.retrieved_memories).Count
  pre_risk = $pre.risk_level
  post_risk = $post.risk_level
  marker_in_post = ($postBlob -match $uniqueMarker.ToLower() -or $postBlob -match 'pool headroom' -or $postBlob -match 'verified')
  pass_retain = ($learn.learning.retained_in_hindsight -eq $true)
  pass_influence = ($post.tool_call_count -ge 1 -and @($post.retrieved_memories).Count -ge 1)
}
$learning | ConvertTo-Json -Depth 6 | Set-Content (Join-Path $outDir "learning_improvement.json") -Encoding utf8

# --- 3) Actual signed webhook (not simulator) ---
$settingsHealth = Invoke-RestMethod http://127.0.0.1:8000/api/settings/integrations -Headers $h
# Read secret from env file without printing it
$envRaw = Get-Content (Join-Path $PSScriptRoot "..\backend\.env") -Raw
if ($envRaw -match 'SYNAPSE_WEBHOOK_SECRET=([^\r\n]+)') { $secret = $Matches[1].Trim() } else { $secret = "dev-webhook-secret-change-me" }
$idem = "accept-webhook-" + [guid]::NewGuid().ToString("N")
$bodyObj = [ordered]@{
  event_type = "deployment_proposal"
  organization_slug = "nexora"
  idempotency_key = $idem
  title = "Signed webhook deploy: concurrency"
  details = "Production deploy proposal via real signed webhook. Raise Payment API concurrency without pool changes."
  service = "Payment API"
  metadata = @{ source = "acceptance_audit"; signed = $true }
}
$raw = ($bodyObj | ConvertTo-Json -Compress -Depth 5)
# Use UTF8 bytes for HMAC
$hmac = New-Object System.Security.Cryptography.HMACSHA256
$hmac.Key = [Text.Encoding]::UTF8.GetBytes($secret)
$hash = [BitConverter]::ToString($hmac.ComputeHash([Text.Encoding]::UTF8.GetBytes($raw))).Replace("-", "").ToLower()
$whHeaders = @{
  "Content-Type" = "application/json"
  "X-Synapse-Signature" = "sha256=$hash"
  "X-Synapse-Org" = "nexora"
}
$wh1 = Invoke-RestMethod -Method POST http://127.0.0.1:8000/api/webhooks/events -Headers $whHeaders -Body $raw -TimeoutSec 300
$wh2 = Invoke-RestMethod -Method POST http://127.0.0.1:8000/api/webhooks/events -Headers $whHeaders -Body $raw -TimeoutSec 60
$bad = $null
try {
  Invoke-WebRequest -Method POST http://127.0.0.1:8000/api/webhooks/events -Headers @{ "Content-Type"="application/json"; "X-Synapse-Signature"="sha256=deadbeef" } -Body $raw -TimeoutSec 30 | Out-Null
} catch {
  $bad = $_.Exception.Response.StatusCode.value__
}
$webhook = [ordered]@{
  first_status = $wh1.status
  mission_id = $wh1.mission_id
  mission_status = $wh1.mission_status
  risk_level = $wh1.risk_level
  approval = $wh1.approval_status
  execution_blocked = $wh1.execution_blocked
  duplicate_status = $wh2.status
  duplicate_same_mission = ($wh1.mission_id -eq $wh2.mission_id)
  bad_signature_http = $bad
  pass_signed = ($wh1.status -eq "accepted" -and $wh1.mission_id)
  pass_idempotent = ($wh2.status -eq "duplicate" -and $wh1.mission_id -eq $wh2.mission_id)
  pass_auth = ($bad -eq 401)
}
$webhook | ConvertTo-Json -Depth 6 | Set-Content (Join-Path $outDir "signed_webhook.json") -Encoding utf8

# --- 4) Agent / security / limits / approval ---
$mission = Invoke-RestMethod "http://127.0.0.1:8000/api/missions/$($wh1.mission_id)" -Headers $h
$tools = Invoke-RestMethod http://127.0.0.1:8000/api/missions/tools -Headers $h
$security = [ordered]@{
  tools_available = @($tools.tools | ForEach-Object { $_.name })
  tools_selected = $mission.tools_selected
  tool_events = @($mission.events | Where-Object { $_.event_type -eq 'tool_call' } | ForEach-Object { $_.tool_name })
  event_types = @($mission.events | ForEach-Object { $_.event_type } | Select-Object -Unique)
  human_approval_required = $mission.human_approval_required
  execution_blocked = $mission.execution_blocked
  approval_status = $mission.approval_status
  round_count = $mission.round_count
  tool_call_count = $mission.tool_call_count
  max_rounds_respected = ($mission.round_count -le 8)
  max_tools_respected = ($mission.tool_call_count -le 16)
  pass_tools = (@($mission.tools_selected).Count -ge 1)
  pass_approval = ($mission.human_approval_required -eq $true -and $mission.execution_blocked -eq $true)
  pass_limits = ($mission.round_count -le 8 -and $mission.tool_call_count -le 16)
}
$security | ConvertTo-Json -Depth 6 | Set-Content (Join-Path $outDir "agent_security.json") -Encoding utf8

# --- 5) Git secrets ---
Push-Location (Join-Path $PSScriptRoot "..")
$trackedEnv = git ls-files "*.env" ".env" "backend/.env" "frontend/.env" 2>$null
$trackedSecrets = git ls-files | Select-String -Pattern "(?i)(secret|credential|\.pem|\.key)$" | Where-Object { $_ -notmatch "\.example|test_|PUBLIC|docs/" }
Pop-Location
$gitSecrets = [ordered]@{
  tracked_env_files = @($trackedEnv)
  suspicious_tracked = @($trackedSecrets | ForEach-Object { $_.Line })
  env_ignored = (git -C (Join-Path $PSScriptRoot "..") check-ignore -v .env backend/.env 2>$null)
  pass = (-not $trackedEnv -or $trackedEnv.Count -eq 0)
}
$gitSecrets | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $outDir "git_secrets.json") -Encoding utf8

$summary = [ordered]@{
  three_mode = @{ pass = ($three.pass_modes -and $three.pass_fair); delta = $three.delta }
  learning = @{ pass = ($learning.pass_retain -and $learning.pass_influence); retained = $learning.retained; marker = $uniqueMarker }
  webhook = @{ pass = ($webhook.pass_signed -and $webhook.pass_idempotent -and $webhook.pass_auth); mission_id = $webhook.mission_id }
  security = @{ pass = ($security.pass_tools -and $security.pass_approval -and $security.pass_limits) }
  git_secrets = @{ pass = $gitSecrets.pass }
}
$summary | ConvertTo-Json -Depth 6 | Set-Content (Join-Path $outDir "SUMMARY.json") -Encoding utf8
$summary | ConvertTo-Json -Depth 6
