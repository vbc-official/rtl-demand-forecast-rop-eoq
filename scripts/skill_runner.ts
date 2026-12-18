import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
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
};

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

export function buildDetailedAuditReport(payload: Record<string, unknown>): string {
  const summary = validateSkillInput(payload);
  const lines: string[] = [
    `# Audit Report: [${SKILL_SPEC.id}] ${SKILL_SPEC.title}`,
    `- Ready: ${summary.ready}`,
    `- Readiness: ${summary.readinessPercent}%`,
    `- Missing: ${summary.missingFields.join(", ") || "None"}`,
    "",
    "## Workflow Steps",
  ];
  SKILL_SPEC.workflowSteps.forEach((step, idx) => {
    lines.push(`${idx + 1}. **${step.stepTitle}**`);
    step.actions.forEach((a) => lines.push(`   - ${a}`));
  });
  lines.push("", "## Guardrails");
  SKILL_SPEC.rules.forEach((r) => lines.push(`- ${r}`));
  return lines.join("\n");
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
