# Hồ sơ vào cổng, admin hiện trường và an toàn

Ngày: 2026-12-20

## Việc cần làm

Bộ phận admin hiện trường và an toàn ghi hồ sơ người, xe máy và giấy tờ để theo dõi. Giấy nộp lúc chuẩn bị hoặc bổ sung theo ngày. Hệ thống lưu ảnh chụp, ảnh tải lên và file scan. Trước mắt chỉ ghi nhận và nhắc thiếu hạn. Không chặn **Bắt đầu chạy**, chấm công hay báo cáo ngày.

Người làm hồ sơ được lấy sẵn danh sách từ dữ liệu đang có: người gắn công trình, máy đang ở công trình, người có mặt trong ngày, hạng mục đã ghi trong ngày.

## Vì sao làm

Quy trình đang chạy đã có mở công trình, thực địa, báo giá, chạy việc, nhật ký, chấm công, nghiệm thu. Còn thiếu chỗ ghi hồ sơ vào nhà máy và theo dõi hạn giấy. Hồ sơ nhân sự hiện nằm chung với lương, nên chưa tách vị trí người giữ giấy tờ hiện trường.

## Rà soát quy trình hiện tại

Những chỗ đã có:

- Màn **Hồ sơ** lưu CCCD, ngày sinh, giấy an toàn và hạn. Chỉ nhân sự, kế toán và kế toán trưởng vào được. Kế toán xem; nhân sự và kế toán trưởng sửa.
- Điều hành đội giữ danh sách người, đội, máy.
- Kho giữ máy và tình trạng. Chưa có giấy kiểm định, bằng lái, hạn tem.
- Báo cáo ngày ghi hạng mục, người có mặt, ô an toàn và sự cố. Đã có nút chụp và tải ảnh hiện trường.
- Chấm công ghi người có mặt theo ngày.
- Báo cáo tuần lấy sự cố từ nhật ký. Chỉ quản lý xuất được.

Những chỗ còn hở, thuộc lần làm này:

- Chưa có ô quyền **Admin hiện trường và an toàn**.
- Hồ sơ lương và giấy an toàn đang chung một cửa. Kế toán thấy giấy an toàn vì vào cùng API lương.
- Giấy người chưa có loại cố định, ngày cấp trên màn hình, và ảnh.
- Chưa có giấy máy, danh sách vào cổng theo công trình, danh sách xe theo ngày.
- Chưa có màn theo dõi thiếu giấy và hạn giấy cho bộ phận hiện trường.

Để lần sau, không làm trong spec này:

- Chặn chạy việc khi thiếu giấy.
- Giấy phép thi công PTW, họp đầu ca, PPE, tuần tra 5S, quyền dừng việc.
- Báo cáo tháng riêng, hồ sơ hoàn công, theo dõi ý kiến chủ đầu tư đến khi đóng.
- Đọc chữ tự động từ ảnh giấy.

## Vị trí và phân quyền

Mỗi người được tích ô trên màn **Người dùng**. Một người có thể giữ nhiều ô.

| Vị trí | Ô quyền | Được làm | Không làm |
|---|---|---|---|
| Nhân sự | `nhan_su` | Cấp tài khoản, điều hành đội, hồ sơ lương, CCCD, ngày sinh | Không sửa giấy vào cổng nếu chưa có ô an toàn. Không thấy đơn giá |
| Admin hiện trường và an toàn | `an_toan` | Ghi giấy người, giấy máy, danh sách vào cổng, danh sách ngày, ảnh và scan, xem màn theo dõi | Không cấp tài khoản, không sửa lương, không thấy đơn giá, không vào sổ quỹ |
| Quản lý công trình | `quan_ly` | Xem màn theo dõi của công trình được giao, vẫn chạy việc như cũ | Không bắt buộc nhập giấy |
| Kế toán | `ke_toan`, `ke_toan_truong` | Xem và ghi lương như cũ | Không sửa giấy hiện trường, không vào danh sách vào cổng |
| Thi công | `thi_cong` | Báo cáo ngày và chấm công như cũ | Không vào cửa hồ sơ giấy tờ |
| Giám đốc | admin | Mọi việc | |

Nhân sự vẫn thêm giấy an toàn trên hồ sơ người, vì đó là giấy gắn với người. Người có ô `an_toan` cũng sửa được giấy người, giấy máy và danh sách vào cổng. Kế toán không còn sửa giấy an toàn. API lương không trả danh sách giấy an toàn cho người chỉ có ô kế toán.

Admin luôn làm được mọi việc.

## Cách ghi giấy

Mọi giấy dùng cùng các ô:

- Loại giấy, chọn từ danh sách cố định
- Chủ giấy: người, máy, hoặc công trình
- Số giấy, được để trống
- Ngày cấp, ngày hết hạn, được để trống
- Ảnh hoặc file scan, được để trống
- Ngày ghi trên hệ thống

Loại giấy người: `cccd`, `the_atvsld`, `kham_suc_khoe`, `bao_hiem_tai_nan`, `giay_vao_cong`.

Loại giấy máy: `bang_lai_may`, `kiem_dinh`, `dang_ky_xe`, `giay_vao_cong`.

Loại giấy công trình: `noi_quy_nha_may`, `danh_sach_vao_cong`, `giay_vao_cong`.

Giấy CCCD, khám sức khỏe, thẻ an toàn, bảo hiểm gắn với người, dùng lại khi sang công trình khác. Giấy vào cổng nhà máy gắn với công trình, vì mỗi chủ đầu tư một bộ.

Trạng thái theo dõi, tính từ dữ liệu đã ghi, không lưu riêng:

- `thieu`: chưa có giấy loại bắt buộc theo dõi, hoặc chưa có ảnh
- `sap_het`: còn hạn nhưng hết trong 30 ngày
- `het_han`: ngày hết hạn trước hôm nay
- `du`: đã có giấy và còn hạn, hoặc giấy không ghi hạn nhưng đã có ảnh hoặc số giấy

Thiếu giấy không chặn việc khác.

## Màn hình

Thêm mục **Hồ sơ vào cổng** trên menu, nhóm Thi công. Người có `an_toan`, `nhan_su`, `quan_ly` hoặc admin mở được.

Màn có ba phần:

1. **Theo dõi.** Chọn công trình. Hiện người và máy của công trình, giấy còn thiếu, sắp hết hạn, đã hết hạn.
2. **Vào cổng.** Danh sách người và máy của công trình. Nút **Lấy người và máy đang gắn** điền sẵn từ người gắn công trình và máy đang ở công trình. Thêm hoặc bỏ từng dòng. Mỗi dòng mở giấy và nút **Chụp ảnh**, **Tải ảnh**, **Tải file**.
3. **Theo ngày.** Chọn công trình và ngày. Hiện hạng mục đã ghi trong ngày và người có mặt từ chấm công. Ghi thêm xe vào cổng trong ngày. Nút **Lấy việc và người trong ngày** điền sẵn. Ảnh giấy xem lại theo ngày.

Hồ sơ người trên màn **Hồ sơ** thêm chọn loại giấy, ngày cấp, và cùng ba nút ảnh. Người chỉ có ô kế toán không thấy khối giấy an toàn.

Mỗi dòng giấy:

```
CCCD · anh Bình · hết hạn 2028-03-01 · đã có ảnh
[Chụp ảnh] [Tải ảnh] [Tải file] [Xem]
```

## Tự động hóa

- Lấy người từ `project_staff` của công trình.
- Lấy máy từ `equipment` đang gắn công trình.
- Lấy người có mặt từ `attendance` trong ngày, bỏ người vắng.
- Lấy hạng mục từ nhật ký trong ngày; nếu ngày chưa có nhật ký thì lấy hạng mục đang mở của công trình.
- Tính thiếu, sắp hết hạn, hết hạn từ giấy đã lưu. Nhắc hạn 30 ngày, giống hồ sơ nhân sự hiện nay.
- Không tự tạo giấy trống. Người làm hồ sơ bấm lấy danh sách, rồi bổ sung giấy và ảnh.

## Dữ liệu

File SQL mới, không sửa file gốc:

- Thêm `an_toan` vào danh sách quyền được lưu.
- Thêm cột loại giấy, số giấy, file cho giấy người đang có.
- Bảng giấy máy.
- Bảng giấy công trình.
- Bảng người và máy vào cổng theo công trình.
- Bảng xe vào cổng theo ngày.
- Quyền đọc ghi: `an_toan` và `nhan_su` ghi giấy người; `an_toan` ghi giấy máy, giấy công trình, danh sách cổng và xe trong ngày; `quan_ly` đọc danh sách công trình được giao; admin làm hết.

Ảnh lưu cùng kho ảnh hiện trường, thư mục `cong-nhan` cho người, `cong-trinh` cho máy và công trình.

## Luật giữ nguyên

- Không chặn bắt đầu chạy, chấm công, nhật ký.
- Kỹ sư không thấy đơn giá.
- Báo cáo ngày và chấm công giữ nguyên cách lưu.
- Lương vẫn do nhân sự và kế toán.

## Cách làm đã chọn

Làm một cửa **Hồ sơ vào cổng** và thêm ô quyền `an_toan`. Không nhét việc này vào màn lương, vì kế toán không phải người giữ giấy hiện trường. Không làm PTW và 5S trong lần này, vì yêu cầu trước mắt là ghi nhận và theo dõi.

Hướng khác đã xét: chỉ mở rộng màn Hồ sơ nhân sự. Cách đó nhanh hơn nhưng kế toán và nhân sự vẫn lẫn việc hiện trường, và không có danh sách xe theo ngày.
