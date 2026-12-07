param(
  [Parameter(Mandatory = $true)]
  [string]$ProjectRoot
)

$ErrorActionPreference = "Stop"
$root = (Resolve-Path $ProjectRoot).Path
$here = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not (Test-Path (Join-Path $root "package.json")) -or
    -not (Test-Path (Join-Path $root "server/mindx-server.mjs"))) {
  throw "Không phải thư mục TANCA SPCK. Thiếu package.json hoặc server/mindx-server.mjs."
}

# Chỉ thêm file MỚI; tuyệt đối không ghi đè code cũ của nhóm.
$files = @(
  "ml/data/intents.json",
  "ml/train.py",
  "ml/api.py",
  "ml/requirements.txt",
  "server/ml-chat-policy.mjs",
  "server/ml-chat-router.mjs",
  "src/services/tancaMlChatApi.js",
  "tests/policy.test.mjs"
)

foreach ($relative in $files) {
  $source = Join-Path $here $relative
  $destination = Join-Path $root $relative
  $folder = Split-Path -Parent $destination
  New-Item -ItemType Directory -Force -Path $folder | Out-Null
  if (Test-Path $destination) {
    Write-Host "SKIPPED (đã có): $relative" -ForegroundColor Yellow
  } else {
    Copy-Item -LiteralPath $source -Destination $destination
    Write-Host "COPIED: $relative" -ForegroundColor Green
  }
}

Write-Host ""
Write-Host "CHƯA sửa server/mindx-server.mjs hoặc hook chatbot. Xem README.md để đăng ký router."
Write-Host "CHƯA push GitHub main. Không chép .env, .sqlite hoặc API key vào ZIP."
