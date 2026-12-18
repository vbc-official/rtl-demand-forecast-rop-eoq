#!/usr/bin/env python3
"""Python runner and input validator for rtl-demand-forecast-rop-eoq."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
  "id": "202",
  "slug": "rtl-demand-forecast-rop-eoq",
  "title": "Dự báo nhu cầu hàng hóa, tính Điểm đặt hàng lại (ROP) và lượng đặt tối ưu EOQ",
  "description": "Xây dựng mô hình dự báo nhu cầu bán hàng có xét đến mùa vụ, tính toán tồn kho an toàn (Safety Stock), Điểm đặt hàng lại (ROP) và Lượng đặt hàng kinh tế (EOQ) giúp tránh đứt hàng hoặc ứ đọng vốn.",
  "category": "Bán lẻ, POS, Kho vận & Chuỗi cung ứng",
  "language": "vi",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Lịch sử bán hàng theo SKU",
      "detail": "Dữ liệu xuất bán theo ngày/tuần trong 6-12 tháng gần nhất (đã lọc bỏ các ngày hết hàng hoặc tăng đột biến bất thường)."
    },
    {
      "field": "Thời gian giao hàng (Lead Time)",
      "detail": "Số ngày trung bình và độ lệch chuẩn từ lúc phát hành PO đến khi hàng nhập kho sẵn sàng bán."
    },
    {
      "field": "Chi phí đặt hàng & Lưu kho",
      "detail": "Chi phí cố định cho mỗi đơn đặt hàng (S) và tỷ lệ chi phí lưu kho hàng năm trên đơn giá vốn (H)."
    },
    {
      "field": "Mức độ phục vụ mục tiêu",
      "detail": "Service Level (ví dụ 95% hoặc 98% cho nhóm hàng chủ lực) và quy định MOQ của nhà cung cấp."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Làm sạch dữ liệu bán hàng lịch sử",
      "actions": [
        "Loại bỏ các khoảng thời gian bị đứt hàng (Stockout days) khỏi mẫu tính trung bình để không làm sai lệch nhu cầu thực tế.",
        "Tách riêng doanh số bán tự nhiên (Baseline) với doanh số tăng đột biến từ các đợt Flash Sale lớn hoặc đơn B2B bất thường."
      ]
    },
    {
      "stepTitle": "Dự báo nhu cầu theo tuần/tháng (Demand Forecasting)",
      "actions": [
        "Áp dụng Trung bình trượt có trọng số (Weighted Moving Average) hoặc San bằng mũ (Exponential Smoothing) cho hàng bán ổn định.",
        "Nhân hệ số mùa vụ (Seasonality Index) theo tháng/dịp lễ (Tết, Back-to-school, Ngày đôi) để dự báo nhu cầu kỳ tới."
      ]
    },
    {
      "stepTitle": "Tính Tồn kho an toàn (Safety Stock) và Điểm đặt hàng lại (ROP)",
      "actions": [
        "Xác định mức phục vụ mục tiêu (Z-score: 1.65 cho 95%, 2.05 cho 98%, 2.33 cho 99%) theo nhóm hàng A/B/C.",
        "Tính Safety Stock và ROP cho từng SKU dựa trên nhu cầu trung bình ngày, độ lệch chuẩn nhu cầu và biến động Lead Time."
      ]
    },
    {
      "stepTitle": "Tính lượng đặt hàng tối ưu (EOQ) và đối chiếu MOQ",
      "actions": [
        "Tính sản lượng đặt hàng kinh tế EOQ để tối thiểu hóa tổng chi phí đặt hàng và lưu kho.",
        "So sánh EOQ với Số lượng đặt tối thiểu (MOQ) của nhà cung cấp, quy cách thùng (Case Pack) và hạn sử dụng sản phẩm để chốt lượng đặt thực tế."
      ]
    },
    {
      "stepTitle": "Thiết lập ngưỡng cảnh báo trên hệ thống và rà soát định kỳ",
      "actions": [
        "Cập nhật thông số Min (Safety Stock), ROP và Max Stock lên phần mềm POS/ERP/WMS để tự động gợi ý đề xuất mua hàng (PR).",
        "Thiết lập lịch rà soát lại hệ số dự báo và Lead Time hàng tháng hoặc khi nhà cung cấp thay đổi chính sách giao hàng."
      ]
    }
  ],
  "rules": [
    "Tồn kho an toàn (khi cả Nhu cầu và Lead Time đều biến động): SS = Z * sqrt(LT_avg * sigma_D^2 + D_avg^2 * sigma_LT^2), trong đó Z là hệ số phân phối chuẩn theo Service Level.",
    "Điểm đặt hàng lại: ROP = (D_avg * LT_avg) + SS. Khi (Tồn khả dụng + Hàng đang trên đường về PO) <= ROP thì phải phát hành đơn đặt hàng mới.",
    "Lượng đặt hàng tối ưu EOQ = sqrt((2 * D_nam * S) / H), trong đó D_nam là nhu cầu năm, S là chi phí một lần đặt hàng, H là chi phí lưu kho 1 đơn vị/năm (thường 18%-25% giá vốn)."
  ],
  "pitfalls": [
    "Quên cộng lượng hàng đang trên đường về (In-transit PO) khi so sánh với ROP dẫn đến đặt trùng đơn liên tiếp.",
    "Lấy số liệu bán hàng trong giai đoạn bị hết hàng chia cho tổng số ngày trong tháng làm nhu cầu trung bình bị tụt giảm giả tạo.",
    "Áp dụng máy móc công thức EOQ cho hàng thực phẩm/mỹ phẩm có hạn sử dụng ngắn khiến hàng bị hết date trước khi bán hết."
  ],
  "checklist": [
    "Bảng tính Excel/Google Sheets mô hình dự báo nhu cầu, Safety Stock, ROP và EOQ cho toàn bộ SKU đang kinh doanh.",
    "Bảng phân nhóm mức phục vụ (Service Level) và Z-score theo từng nhóm hàng.",
    "Danh sách các mã hàng đang dưới ngưỡng ROP cần phát hành PO ngay lập tức.",
    "Quy trình rà soát và hiệu chỉnh thông số ROP/EOQ định kỳ hàng tháng."
  ]
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
