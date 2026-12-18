<#
.SYNOPSIS
PowerShell runner for standalone skill repository rtl-demand-forecast-rop-eoq.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/rtl-demand-forecast-rop-eoq'
)

$ErrorActionPreference = 'Stop'
$SkillId = '202'
$SkillSlug = 'rtl-demand-forecast-rop-eoq'
$RepoUrl = 'https://github.com/vbc-official/rtl-demand-forecast-rop-eoq.git'

$RequiredInputs = @(
    @{ Field = 'Lịch sử bán hàng theo SKU'; Detail = 'Dữ liệu xuất bán theo ngày/tuần trong 6-12 tháng gần nhất (đã lọc bỏ các ngày hết hàng hoặc tăng đột biến bất thường).' },
    @{ Field = 'Thời gian giao hàng (Lead Time)'; Detail = 'Số ngày trung bình và độ lệch chuẩn từ lúc phát hành PO đến khi hàng nhập kho sẵn sàng bán.' },
    @{ Field = 'Chi phí đặt hàng & Lưu kho'; Detail = 'Chi phí cố định cho mỗi đơn đặt hàng (S) và tỷ lệ chi phí lưu kho hàng năm trên đơn giá vốn (H).' },
    @{ Field = 'Mức độ phục vụ mục tiêu'; Detail = 'Service Level (ví dụ 95% hoặc 98% cho nhóm hàng chủ lực) và quy định MOQ của nhà cung cấp.' }
)
$Checklist = @(
    'Bảng tính Excel/Google Sheets mô hình dự báo nhu cầu, Safety Stock, ROP và EOQ cho toàn bộ SKU đang kinh doanh.',
    'Bảng phân nhóm mức phục vụ (Service Level) và Z-score theo từng nhóm hàng.',
    'Danh sách các mã hàng đang dưới ngưỡng ROP cần phát hành PO ngay lập tức.',
    'Quy trình rà soát và hiệu chỉnh thông số ROP/EOQ định kỳ hàng tháng.'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Dự báo nhu cầu hàng hóa, tính Điểm đặt hàng lại (ROP) và lượng đặt tối ưu EOQ'
            Category = 'Bán lẻ, POS, Kho vận & Chuỗi cung ứng'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
