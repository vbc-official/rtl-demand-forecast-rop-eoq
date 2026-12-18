# Dự báo nhu cầu hàng hóa, tính Điểm đặt hàng lại (ROP) và lượng đặt tối ưu EOQ

> **Nhóm chuyên môn:** Bán lẻ, POS, Kho vận & Chuỗi cung ứng | **Kho độc lập:** `vbc-official/rtl-demand-forecast-rop-eoq` | **Giấy phép:** MIT

Xây dựng mô hình dự báo nhu cầu bán hàng có xét đến mùa vụ, tính toán tồn kho an toàn (Safety Stock), Điểm đặt hàng lại (ROP) và Lượng đặt hàng kinh tế (EOQ) giúp tránh đứt hàng hoặc ứ đọng vốn.

---

## 1. Chức năng cốt lõi của Skill

Skill này giúp AI Agent và người dùng thực hiện trọn vẹn nghiệp vụ **Dự báo nhu cầu hàng hóa, tính Điểm đặt hàng lại (ROP) và lượng đặt tối ưu EOQ** theo quy trình chuẩn hóa:
1. **Kiểm tra & thu thập đủ đầu vào bắt buộc:** Tự động rà soát 4 trường dữ liệu đầu vào trước khi xử lý.
2. **Thực thi theo quy trình 5 bước chuẩn:** Dẫn dắt từng bước từ phân tích điều kiện, áp dụng căn cứ pháp lý đến hoàn thiện hồ sơ/kết quả đầu ra.
3. **Kiểm soát rủi ro & nghiệm thu:** Áp dụng các quy tắc kiểm soát bắt buộc, cảnh báo lỗi thường gặp và xuất checklist nghiệm thu 4 điểm.

## 2. Khi nào kích hoạt & Câu lệnh gọi mẫu

- Kho thường xuyên xảy ra tình trạng hết hàng các mã bán chạy (Stockout) trong khi mã bán chậm lại tồn quá nhiều.
- Bộ phận mua hàng đặt hàng theo cảm tính, chưa có ngưỡng cảnh báo tự động khi tồn kho chạm mức nguy hiểm.
- Cần cân đối giữa chi phí đặt hàng (vận chuyển, xử lý đơn) và chi phí lưu kho để tối ưu lượng đặt mỗi lần (EOQ).

**Ví dụ câu lệnh gọi AI Agent (Prompt mẫu):**
- *"Áp dụng skill `rtl-demand-forecast-rop-eoq` để thực hiện: Dự báo nhu cầu hàng hóa, tính Điểm đặt hàng lại (ROP) và lượng đặt tối ưu EOQ."*
- *"Kiểm tra dữ liệu đầu vào và lập checklist nghiệm thu cho nghiệp vụ Dự báo nhu cầu hàng hóa, tính Điểm đặt hàng lại (ROP) và lượng đặt tối ưu EOQ."*
- *"Hướng dẫn chi tiết từng bước và cảnh báo lỗi thường gặp khi làm Dự báo nhu cầu hàng hóa, tính Điểm đặt hàng lại (ROP) và lượng đặt tối ưu EOQ."*

## 3. Căn cứ pháp lý & Chuẩn nghiệp vụ

- Chuẩn mực quản trị chuỗi cung ứng SCOR (Supply Chain Operations Reference) về Hoạch định nhu cầu (Plan) và Mua hàng (Source).
- Chuẩn mực Kế toán Việt Nam VAS 02 (Hàng tồn kho) về ghi nhận chi phí mua hàng và chi phí bảo quản, lưu kho.
- Lý thuyết quản trị tồn kho xác suất (Probabilistic Inventory Control) áp dụng cho bán lẻ đa kênh có biến động nhu cầu và thời gian giao hàng (Lead Time).

## 4. Dữ liệu đầu vào cần chuẩn bị

| Trường dữ liệu | Mô tả & Yêu cầu cụ thể |
| :--- | :--- |
| **Lịch sử bán hàng theo SKU** | Dữ liệu xuất bán theo ngày/tuần trong 6-12 tháng gần nhất (đã lọc bỏ các ngày hết hàng hoặc tăng đột biến bất thường). |
| **Thời gian giao hàng (Lead Time)** | Số ngày trung bình và độ lệch chuẩn từ lúc phát hành PO đến khi hàng nhập kho sẵn sàng bán. |
| **Chi phí đặt hàng & Lưu kho** | Chi phí cố định cho mỗi đơn đặt hàng (S) và tỷ lệ chi phí lưu kho hàng năm trên đơn giá vốn (H). |
| **Mức độ phục vụ mục tiêu** | Service Level (ví dụ 95% hoặc 98% cho nhóm hàng chủ lực) và quy định MOQ của nhà cung cấp. |

**Mẫu JSON đầu vào (`input.json`):**
```json
{
  "Lịch sử bán hàng theo SKU": "<Dữ liệu xuất bán theo ngày/tuần trong 6-12 tháng>",
  "Thời gian giao hàng (Lead Time)": "<Số ngày trung bình và độ lệch chuẩn từ lúc phát >",
  "Chi phí đặt hàng & Lưu kho": "<Chi phí cố định cho mỗi đơn đặt hàng (S) và tỷ l>",
  "Mức độ phục vụ mục tiêu": "<Service Level (ví dụ 95% hoặc 98% cho nhóm hàng >"
}
```

## 5. Quy trình thực hiện chi tiết từng bước

### Bước 1: Làm sạch dữ liệu bán hàng lịch sử
  - Loại bỏ các khoảng thời gian bị đứt hàng (Stockout days) khỏi mẫu tính trung bình để không làm sai lệch nhu cầu thực tế.
  - Tách riêng doanh số bán tự nhiên (Baseline) với doanh số tăng đột biến từ các đợt Flash Sale lớn hoặc đơn B2B bất thường.

### Bước 2: Dự báo nhu cầu theo tuần/tháng (Demand Forecasting)
  - Áp dụng Trung bình trượt có trọng số (Weighted Moving Average) hoặc San bằng mũ (Exponential Smoothing) cho hàng bán ổn định.
  - Nhân hệ số mùa vụ (Seasonality Index) theo tháng/dịp lễ (Tết, Back-to-school, Ngày đôi) để dự báo nhu cầu kỳ tới.

### Bước 3: Tính Tồn kho an toàn (Safety Stock) và Điểm đặt hàng lại (ROP)
  - Xác định mức phục vụ mục tiêu (Z-score: 1.65 cho 95%, 2.05 cho 98%, 2.33 cho 99%) theo nhóm hàng A/B/C.
  - Tính Safety Stock và ROP cho từng SKU dựa trên nhu cầu trung bình ngày, độ lệch chuẩn nhu cầu và biến động Lead Time.

### Bước 4: Tính lượng đặt hàng tối ưu (EOQ) và đối chiếu MOQ
  - Tính sản lượng đặt hàng kinh tế EOQ để tối thiểu hóa tổng chi phí đặt hàng và lưu kho.
  - So sánh EOQ với Số lượng đặt tối thiểu (MOQ) của nhà cung cấp, quy cách thùng (Case Pack) và hạn sử dụng sản phẩm để chốt lượng đặt thực tế.

### Bước 5: Thiết lập ngưỡng cảnh báo trên hệ thống và rà soát định kỳ
  - Cập nhật thông số Min (Safety Stock), ROP và Max Stock lên phần mềm POS/ERP/WMS để tự động gợi ý đề xuất mua hàng (PR).
  - Thiết lập lịch rà soát lại hệ số dự báo và Lead Time hàng tháng hoặc khi nhà cung cấp thay đổi chính sách giao hàng.

## 6. Công thức, Định mức & Quy tắc kiểm soát

- Tồn kho an toàn (khi cả Nhu cầu và Lead Time đều biến động): SS = Z * sqrt(LT_avg * sigma_D^2 + D_avg^2 * sigma_LT^2), trong đó Z là hệ số phân phối chuẩn theo Service Level.
- Điểm đặt hàng lại: ROP = (D_avg * LT_avg) + SS. Khi (Tồn khả dụng + Hàng đang trên đường về PO) <= ROP thì phải phát hành đơn đặt hàng mới.
- Lượng đặt hàng tối ưu EOQ = sqrt((2 * D_nam * S) / H), trong đó D_nam là nhu cầu năm, S là chi phí một lần đặt hàng, H là chi phí lưu kho 1 đơn vị/năm (thường 18%-25% giá vốn).

## 7. Lỗi thường gặp & Checklist nghiệm thu

### Lỗi thực tế cần tránh
- [!] Quên cộng lượng hàng đang trên đường về (In-transit PO) khi so sánh với ROP dẫn đến đặt trùng đơn liên tiếp.
- [!] Lấy số liệu bán hàng trong giai đoạn bị hết hàng chia cho tổng số ngày trong tháng làm nhu cầu trung bình bị tụt giảm giả tạo.
- [!] Áp dụng máy móc công thức EOQ cho hàng thực phẩm/mỹ phẩm có hạn sử dụng ngắn khiến hàng bị hết date trước khi bán hết.

### Checklist đầu ra bắt buộc
- [ ] Bảng tính Excel/Google Sheets mô hình dự báo nhu cầu, Safety Stock, ROP và EOQ cho toàn bộ SKU đang kinh doanh.
- [ ] Bảng phân nhóm mức phục vụ (Service Level) và Z-score theo từng nhóm hàng.
- [ ] Danh sách các mã hàng đang dưới ngưỡng ROP cần phát hành PO ngay lập tức.
- [ ] Quy trình rà soát và hiệu chỉnh thông số ROP/EOQ định kỳ hàng tháng.

## 8. Hướng dẫn Cài đặt & Cấu trúc Kho

### Cài đặt trực tiếp vào dự án / công cụ AI
```bash
git clone https://github.com/vbc-official/rtl-demand-forecast-rop-eoq.git
```

- **Antigravity Plugin:** chép thư mục này vào `%USERPROFILE%\.gemini\config\plugins\rtl-demand-forecast-rop-eoq` (Windows) hoặc `~/.gemini/config/plugins/rtl-demand-forecast-rop-eoq` (macOS/Linux).
- **Standalone Skill (Antigravity / Claude Code / Codex / Cursor / Gemini CLI):** chép `skills/rtl-demand-forecast-rop-eoq/` vào `.agents/skills/rtl-demand-forecast-rop-eoq` hoặc `.claude/skills/rtl-demand-forecast-rop-eoq`.

### Cấu trúc tệp trong Repository
```text
rtl-demand-forecast-rop-eoq/
├── SKILL.md                              # Hướng dẫn chuẩn cho AI Agent (YAML + 6 mục)
├── skills/rtl-demand-forecast-rop-eoq/SKILL.md         # Bản tương thích Plugin/Agents
├── plugin.json                           # Metadata Antigravity Plugin
├── README.md                             # Tài liệu hướng dẫn đầy đủ
└── assets/icon.svg
```

## Giấy phép

MIT License - Copyright (c) 2026 Vietnam Enterprise Community Development Co., Ltd. (VBC).
