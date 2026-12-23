# H2Q Cons — Tài liệu kết nối API

Tài liệu này dành cho phần mềm khác đọc dữ liệu triển khai dự án và ghi ngược nhật ký.

- Máy chủ: `https://h2q.vercel.app`
- Kiểu dữ liệu: JSON, UTF-8
- Ngày: `YYYY-MM-DD`
- Giờ: `HH:MM`, múi giờ Việt Nam
- Không có báo giá, đơn giá, lương, thanh toán

Phần mềm khác được:

- Đọc dự án, hạng mục, hồ sơ, ngày công, nhật ký, ảnh và tệp
- Ghi nhật ký dự án
- Tải ảnh/tệp để gắn vào nhật ký

Phần mềm khác không được:

- Ghi điểm danh
- Sửa dự án
- Duyệt phiếu
- Đọc hoặc ghi báo giá

## 1. Khóa kết nối

Lấy khóa `INTEGRATION_API_KEY` trên Vercel:

1. Mở project H2Q
2. Vào Settings → Environment Variables
3. Copy giá trị `INTEGRATION_API_KEY`

Mỗi request gửi một trong hai header:

```http
x-api-key: TOKEN
```

```http
Authorization: Bearer TOKEN
```

Không đưa khóa này lên trang web công khai, ứng dụng điện thoại phát hành, hay file gửi qua chat nhóm.

Giới hạn: 60 lần gọi trong 1 phút.

Nếu Vercel có `INTEGRATION_ALLOW_IPS`, chỉ các IP trong danh sách đó gọi được.

Máy chủ cũng cần `SUPABASE_SECRET_KEY` để API đọc và ghi dữ liệu.

## 2. Lỗi chung

| HTTP | Ý nghĩa |
|---|---|
| 200 | Đọc hoặc sửa thành công |
| 201 | Tạo mới thành công |
| 400 | Thiếu hoặc sai dữ liệu |
| 401 | Sai hoặc thiếu token |
| 403 | IP không được phép |
| 404 | Không thấy dự án, báo cáo hoặc tệp |
| 405 | Máy chủ chưa có cửa ghi, cần deploy bản mới |
| 429 | Quá 60 lần trong một phút |
| 503 | Chưa cấu hình khóa hoặc khóa máy chủ |

Mẫu lỗi:

```json
{
  "error": "unauthorized",
  "message": "Sai token."
}
```

Mẫu danh sách có phân trang:

```json
{
  "data": [],
  "page": 1,
  "limit": 50,
  "total": 0
}
```

`page` bắt đầu từ 1. `limit` mặc định 50, tối đa 100.

## 3. Đọc danh sách dự án

```http
GET /api/integration/projects?page=1&limit=50&status=Open&search=CT
```

Tham số:

| Tên | Bắt buộc | Ý nghĩa |
|---|---|---|
| page | Không | Trang, mặc định 1 |
| limit | Không | Số dòng, mặc định 50, tối đa 100 |
| status | Không | `Open`, `Preparing`, `Completed`, hoặc `Đang chạy`, `Chuẩn bị`, `Đã xong` |
| search | Không | Tìm theo mã, tên, hoặc khách hàng |

Mẫu một dự án:

```json
{
  "id": "uuid",
  "code": "CT-01",
  "name": "Nhà máy A",
  "client": "Chủ đầu tư",
  "location": "Địa chỉ công trình",
  "status": "Open",
  "progress_percent": 42,
  "manager": "Nguyễn Văn A",
  "start_date": "2026-12-01",
  "end_date": "2027-03-31",
  "updated_at": "2026-12-01T08:00:00+07:00"
}
```

## 4. Đọc một dự án

```http
GET /api/integration/projects/{mã-hoặc-id}
```

`{mã-hoặc-id}` là mã công trình như `CT-01`, hoặc UUID của dự án.

Trả về cùng các trường như mục 3. Không thấy thì `404`.

## 5. Đọc hạng mục

```http
GET /api/integration/projects/{mã-hoặc-id}/tasks
```

Mẫu:

```json
{
  "project_id": "uuid",
  "data": [
    {
      "id": "uuid",
      "code": "01.01",
      "name": "Đổ bê tông móng",
      "parent_id": null,
      "is_group": false,
      "status": "Open",
      "planned_end": "2026-12-30",
      "actual_end": null
    }
  ]
}
```

Khi ghi nhật ký theo việc, gửi `task_id` bằng `id` hạng mục.

## 6. Đọc hồ sơ dự án

```http
GET /api/integration/projects/{mã-hoặc-id}/documents?page=1&limit=50&category=tep
```

`category` nếu có:

- `vat_lieu`
- `cong_nhan`
- `cong_trinh`
- `tien_do`
- `hoa_don`
- `tep`
- `hien_trang`

Mẫu một hồ sơ:

```json
{
  "id": "uuid",
  "project_id": "uuid",
  "name": "Bien ban hien truong",
  "category": "tien_do",
  "file_type": "pdf",
  "file_size": null,
  "uploaded_by": "Nguyễn Văn A",
  "uploaded_at": "2026-12-23T09:15:00+07:00",
  "download_url": "/api/integration/files?key=..."
}
```

Mở tệp bằng cùng token:

```http
GET /api/integration/files?key=...
x-api-key: TOKEN
```

Nếu `download_url` bắt đầu bằng `/api/integration/files`, ghép với máy chủ:

`https://h2q.vercel.app/api/integration/files?key=...`

## 7. Đọc ngày công

```http
GET /api/integration/projects/{mã-hoặc-id}/attendance?from_date=2026-12-01&to_date=2026-12-23&page=1&limit=50
```

`from_date` và `to_date` nếu gửi thì phải đi cùng nhau, tối đa 62 ngày.

Mẫu một dòng:

```json
{
  "id": "uuid",
  "worker_id": "uuid",
  "worker_name": "Trần Văn B",
  "work_date": "2026-12-23",
  "status": "Có mặt",
  "start_time": "07:30",
  "end_time": "17:00",
  "note": ""
}
```

Cửa này chỉ đọc. Phần mềm khác không ghi điểm danh.

## 8. Đọc nhật ký / báo cáo

Danh sách:

```http
GET /api/integration/reports?project_id=CT-01&from_date=2026-12-01&to_date=2026-12-23&page=1&limit=50
```

Một nhật ký:

```http
GET /api/integration/reports/{id}
```

Xuất theo kỳ:

```http
GET /api/integration/reports/export?project_id=CT-01&period=week&format=json
GET /api/integration/reports/export?project_id=CT-01&from_date=2026-12-01&to_date=2026-12-23&format=xlsx
```

`period`: `day`, `week`, `month`. `format`: `json` hoặc `xlsx`. PDF chưa có.

Mẫu một nhật ký:

```json
{
  "id": "uuid",
  "project_id": "uuid",
  "project_name": "Nhà máy A",
  "report_date": "2026-12-23",
  "author": "H2Q",
  "work_done": "Đổ bê tông móng",
  "issues": "Mưa chiều",
  "next_plan": "Tháo cốp pha",
  "remedy": "Che bạt",
  "weather": "Mưa",
  "site_condition": "Nền ướt",
  "safety_status": "Đủ bảo hộ",
  "quantity": 8,
  "task_id": null,
  "manpower": 12,
  "status": "recorded",
  "created_at": "2026-12-23T17:05:00+07:00",
  "updated_at": "2026-12-23T17:05:00+07:00",
  "photos": [
    {
      "url": "/api/integration/files?key=...",
      "caption": "",
      "taken_at": "2026-12-23"
    }
  ]
}
```

## 9. Ghi nhật ký dự án

Tạo mới, hoặc cập nhật nếu cùng công trình + cùng ngày + cùng hạng mục đã có nhật ký của kết nối này:

```http
POST /api/integration/reports
Content-Type: application/json
x-api-key: TOKEN
```

```json
{
  "project_id": "CT-01",
  "report_date": "2026-12-23",
  "work_done": "Đổ bê tông móng",
  "issues": "Mưa chiều",
  "next_plan": "Tháo cốp pha",
  "remedy": "Che bạt",
  "weather": "Mưa",
  "site_condition": "Nền ướt",
  "safety_status": "Đủ bảo hộ",
  "manpower": 12,
  "quantity": 8,
  "task_id": "",
  "image_urls": [],
  "client_request_id": "may-kia-2026-12-23-CT-01"
}
```

Bắt buộc:

- `project_id`: mã hoặc UUID công trình
- `report_date`: `YYYY-MM-DD`
- `work_done`: việc đã làm

Không bắt buộc: các trường còn lại.

Quy tắc:

- Gửi lại cùng `client_request_id` thì không tạo dòng mới, trả về nhật ký cũ
- Cùng công trình, cùng ngày, cùng hạng mục thì lần gửi sau cập nhật dòng cũ
- `task_id` nếu có phải thuộc đúng công trình
- Thành công tạo mới: HTTP `201`
- Thành công cập nhật: HTTP `200`
- Kết quả trả về cùng mẫu nhật ký ở mục 8

Sửa một nhật ký đã có:

```http
PATCH /api/integration/reports/{id}
Content-Type: application/json
x-api-key: TOKEN
```

```json
{
  "work_done": "Đổ bê tông móng xong",
  "issues": "",
  "next_plan": "Bảo dưỡng bê tông"
}
```

PATCH chỉ gửi các trường cần sửa. Không gửi `project_id`.

## 10. Tải ảnh hoặc tệp để gắn vào nhật ký

```http
POST /api/integration/files
x-api-key: TOKEN
Content-Type: multipart/form-data
```

Trường form: `file`

Nhận ảnh, video, PDF hoặc Excel. Tối đa 15 MB.

Mẫu kết quả:

```json
{
  "key": "uuid/tien-do/2026-12-23/....jpg",
  "url": "/api/integration/files?key=...",
  "stored_url": "/api/files?key=..."
}
```

Lấy `url`, đưa vào `image_urls` khi POST hoặc PATCH nhật ký:

```json
{
  "project_id": "CT-01",
  "report_date": "2026-12-23",
  "work_done": "Đổ bê tông móng",
  "image_urls": [
    "/api/integration/files?key=..."
  ]
}
```

## 11. Ví dụ curl

Đọc danh sách dự án:

```bash
curl -H "x-api-key: TOKEN" "https://h2q.vercel.app/api/integration/projects?limit=20"
```

Đọc một dự án:

```bash
curl -H "x-api-key: TOKEN" "https://h2q.vercel.app/api/integration/projects/CT-01"
```

Đọc hạng mục:

```bash
curl -H "x-api-key: TOKEN" "https://h2q.vercel.app/api/integration/projects/CT-01/tasks"
```

Đọc hồ sơ:

```bash
curl -H "x-api-key: TOKEN" "https://h2q.vercel.app/api/integration/projects/CT-01/documents?limit=50"
```

Đọc ngày công:

```bash
curl -H "x-api-key: TOKEN" "https://h2q.vercel.app/api/integration/projects/CT-01/attendance?from_date=2026-12-01&to_date=2026-12-23"
```

Đọc nhật ký:

```bash
curl -H "x-api-key: TOKEN" "https://h2q.vercel.app/api/integration/reports?project_id=CT-01&from_date=2026-12-01&to_date=2026-12-23"
```

Ghi nhật ký:

```bash
curl -X POST "https://h2q.vercel.app/api/integration/reports" \
  -H "x-api-key: TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"project_id\":\"CT-01\",\"report_date\":\"2026-12-23\",\"work_done\":\"Đổ bê tông móng\",\"manpower\":12,\"client_request_id\":\"may-kia-2026-12-23-CT-01\"}"
```

Sửa nhật ký:

```bash
curl -X PATCH "https://h2q.vercel.app/api/integration/reports/ID-NHAT-KY" \
  -H "x-api-key: TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"work_done\":\"Đổ bê tông móng xong\"}"
```

Tải ảnh:

```bash
curl -X POST "https://h2q.vercel.app/api/integration/files" \
  -H "x-api-key: TOKEN" \
  -F "file=@/duong-dan/anh.jpg"
```

Tải tệp về:

```bash
curl -H "x-api-key: TOKEN" -o tep.pdf "https://h2q.vercel.app/api/integration/files?key=KEY"
```

Trên Windows CMD, đổi `\` cuối dòng thành `^`.

Thay `TOKEN` bằng khóa thật. Thay `CT-01` bằng mã công trình thật.

## 12. Thứ tự kết nối đề nghị

1. Gọi `GET /api/integration/projects` để lấy mã công trình
2. Gọi `GET /api/integration/projects/{mã}/tasks` nếu cần ghi nhật ký theo hạng mục
3. Gọi các cửa đọc hồ sơ, ngày công, nhật ký
4. Nếu có ảnh: `POST /api/integration/files`, lấy `url`
5. `POST /api/integration/reports` để ghi nhật ký
6. Nếu cần sửa: `PATCH /api/integration/reports/{id}`

## 13. Tình trạng máy chủ thật lúc soạn tài liệu

Ngày 23/12/2026:

- `GET /api/integration/projects` đã chạy, thiếu token thì trả `401`
- Các cửa mới như `/tasks`, `/attendance`, `/files`, `POST /reports` chưa có trên máy chủ thật
- Cần deploy bản app mới thì phần mềm kia mới dùng đủ tài liệu này

Sau khi deploy, giữ nguyên `INTEGRATION_API_KEY` trên Vercel. Không cần tạo khóa mới nếu bên kia đã được cấp khóa cũ.
