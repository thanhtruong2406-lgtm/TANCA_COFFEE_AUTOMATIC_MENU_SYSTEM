# TANCA Coffee - tidy the project root without deleting source or user data.
# Preview: .\Clean-TANCA-Root.ps1
# Apply:   .\Clean-TANCA-Root.ps1 -Apply
# Optional: -ProjectRoot 'D:\CIJS115\Sanphamcuoiki\SPCK'
[CmdletBinding()]
param(
    [switch]$Apply,
    [string]$ProjectRoot = 'D:\CIJS115\Sanphamcuoiki\SPCK'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $ProjectRoot -PathType Container)) {
    throw "Khong tim thay project: $ProjectRoot"
}
$root = (Resolve-Path -LiteralPath $ProjectRoot).Path
foreach ($required in @('src', 'server', 'public', 'package.json')) {
    if (-not (Test-Path -LiteralPath (Join-Path $root $required))) {
        throw "Sai thu muc du an. Khong tim thay: $required"
    }
}

# Explicit allow-list; never recursively search or delete project files.
$packageNames = @(
    'TANCA_Category_Manager_V1.zip',
    'TANCA_Category_Manager_V1',
    'TANCA_Category_Manager_V1_1.zip',
    'TANCA_Category_Manager_V1_1',
    'TANCA_Menu_Dynamic_V1_2.zip',
    'TANCA_Menu_Dynamic_V1_2',
    'TANCA_Menu_Dynamic_V1_2_1.zip',
    'TANCA_Menu_Dynamic_V1_2_1',
    'TANCA_Menu_Dynamic_V1_3.zip',
    'TANCA_Menu_Dynamic_V1_3',
    'TANCA_Category_Menu_Fix_V1_4.zip',
    'TANCA_Category_Menu_Fix_V1_4',
    'TANCA_Category_Logo_V1_5.zip',
    'TANCA_Category_Logo_V1_5'
)
$backupNames = @(
    '.tanca-category-backup',
    '.tanca-menu-backup',
    '.tanca-logo-backup',
    'tanca-category-backup',
    'tanca-menu-backup',
    'tanca-logo-backup'
)
$snapshotNames = @('ST2_Menu_HienTai.zip', 'SPCK_source.txt')

$plan = New-Object System.Collections.Generic.List[object]
foreach ($group in @(
    @{ Folder = 'installers'; Names = $packageNames },
    @{ Folder = 'backups'; Names = $backupNames },
    @{ Folder = 'snapshots'; Names = $snapshotNames }
)) {
    foreach ($name in $group.Names) {
        $path = Join-Path $root $name
        if (Test-Path -LiteralPath $path) {
            $plan.Add([pscustomobject]@{
                Name = $name
                Source = $path
                Group = $group.Folder
            })
        }
    }
}

Write-Host "`nTANCA CLEAN - DU AN: $root" -ForegroundColor Cyan
Write-Host 'Khong cham vao src, server, public, TANCA_AI_ML_V3, SQLite, .env*, node_modules, .venv.'
if ($plan.Count -eq 0) {
    Write-Host 'Khong co file tam nao trong danh sach can chuyen.' -ForegroundColor Green
    return
}
Write-Host "Tim thay $($plan.Count) muc co the dua ra khoi thu muc goc:`n"
$plan | Select-Object Name, Group | Format-Table -AutoSize

$parent = Split-Path -Parent $root
$archiveBase = Join-Path $parent '_TANCA_ARCHIVE'
if (-not $Apply) {
    Write-Host "CHE DO XEM TRUOC - Chua di chuyen file nao." -ForegroundColor Yellow
    Write-Host "Khi dong y, chay: .\Clean-TANCA-Root.ps1 -Apply"
    Write-Host "Du lieu se duoc di chuyen vao folder theo thoi gian ben trong: $archiveBase"
    return
}

$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$archive = Join-Path $archiveBase ("SPCK_cleanup_" + $stamp)
if (Test-Path -LiteralPath $archive) {
    throw "Thu muc dich da ton tai: $archive. Vui long chay lai."
}
New-Item -ItemType Directory -Path $archive -Force | Out-Null
$manifest = New-Object System.Collections.Generic.List[object]
foreach ($item in $plan) {
    $folder = Join-Path $archive $item.Group
    if (-not (Test-Path -LiteralPath $folder)) {
        New-Item -ItemType Directory -Path $folder -Force | Out-Null
    }
    $dest = Join-Path $folder $item.Name
    if (Test-Path -LiteralPath $dest) {
        throw "Trung ten o dich, da dung de bao toan du lieu: $dest"
    }
    Move-Item -LiteralPath $item.Source -Destination $dest -ErrorAction Stop
    $manifest.Add([pscustomobject]@{
        Name = $item.Name
        Original = $item.Source
        Archived = $dest
    })
    Write-Host "DA CHUYEN: $($item.Name)" -ForegroundColor Green
}
$manifest | Export-Csv -LiteralPath (Join-Path $archive 'manifest.csv') -NoTypeInformation -Encoding UTF8
@(
    'TANCA ROOT CLEANUP - BACKUP/INSTALLER ARCHIVE'
    "Goc du an: $root"
    "Da chuyen $($manifest.Count) muc ra: $archive"
    'Khong co file nao bi xoa. De phuc hoi, chuyen file/folder tu archive ve duong dan Original trong manifest.csv.'
    'Quan trong: khong xoa archive truoc khi kiem thu Menu, Admin, Chatbot, dat hang va logo.'
) | Set-Content -LiteralPath (Join-Path $archive 'README_RESTORE.txt') -Encoding UTF8
Write-Host "`nHOAN TAT. Khong xoa du lieu; archive o: $archive" -ForegroundColor Cyan
