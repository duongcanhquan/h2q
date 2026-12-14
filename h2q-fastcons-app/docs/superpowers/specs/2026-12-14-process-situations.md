# Khép các tình huống còn hở

Ngày: 2026-12-14

Các màn hình đợt trước mới đi được đường thuận: duyệt thì chấp nhận, chi thì trừ tiền, công văn thì có số. Spec này thêm các nhánh mà công trường và văn phòng gặp thật. Căn cứ: Điều 21 Nghị định 06/2021/NĐ-CP, Điều 18 và Điều 19 Nghị định 37/2015/NĐ-CP (tạm ứng thu hồi dần, thanh toán sau khi trừ tạm ứng và tiền giữ lại), mẫu sổ quỹ S07-DN, sổ văn bản đến phải được giao và theo dõi đến khi xong.

Không làm FaceID, không làm sổ cái tài khoản đối ứng, không kéo thả Gantt.

## Nghiệm thu

Khi phiếu nghiệm thu được quyết định cuối, người duyệt phải nhập địa điểm. Thiếu địa điểm thì chưa duyệt: `Nhập địa điểm nghiệm thu.`

Người duyệt chọn ba ý trong cùng biên bản, đúng khoản 4 Điều 21:

- Chấp nhận hoặc không chấp nhận.
- Có cho làm việc tiếp theo hay không. Không chấp nhận thì không cho làm tiếp.
- Yêu cầu sửa, nếu có. Không chấp nhận thì lý do từ chối là yêu cầu sửa.

Chỉ biên bản `chap_nhan` mới được đưa vào hồ sơ thanh toán. Không chấp nhận, hoặc chưa có biên bản, không đưa vào. Phiếu thực hiện vẫn không đưa vào.

## Thanh toán

Số còn nhận = thành tiền − tiền giữ lại − thu hồi tạm ứng.

Tạm ứng là khoản chủ đầu tư hoặc tổng thầu đã ứng, ghi riêng theo công trình. Thu hồi ở một hồ sơ không được lớn hơn số tạm ứng còn lại. Các khoản trừ vượt thành tiền thì không lập hồ sơ: `Các khoản trừ vượt thành tiền.`

Hồ sơ nháp được hủy. Hủy thì xóa các dòng để khối lượng lập lại được ở hồ sơ khác. Hồ sơ đã trình được trả về nháp, phải có lý do. Hồ sơ đã xác nhận không hủy và không trả.

## Tiến độ

Ngày kết thúc không trước ngày bắt đầu, cả kế hoạch lẫn thực tế. Hạng mục đang trễ mà lưu không có lý do thì từ chối: `Hạng mục trễ phải ghi lý do.` Biện pháp khắc phục được ghi thêm, có thể để trống.

## Nhật ký

Thêm ô **Chỉ dẫn**. Ghi ý kiến của giám sát hoặc chủ đầu tư trong ngày. Không có thì để trống.

## Kho

Phiếu nháp được hủy. Hủy rồi thì không còn trong tồn. Phiếu đã ghi sổ không hủy.

Nhập trả là hàng xuất ra công trình nhưng trả lại kho. Phiếu trả làm tăng tồn, không cần nhà cung cấp, phải có công trình. Khi ghi sổ phiếu xuất hoặc chuyển, tồn đã trừ cả phiếu trả đã ghi sổ.

## Sổ quỹ

Mỗi phiếu phải có tên người nộp hoặc người nhận.

- Thu: tiền vào quỹ.
- Chi: tiền ra quỹ, không quá tồn.
- Tạm ứng: tiền ra quỹ, đồng thời ghi người đó đang giữ tiền.
- Hoàn ứng: tiền vào quỹ, không lớn hơn số người đó còn giữ. Vượt thì `Hoàn ứng vượt tạm ứng còn lại.`

Chuyển quỹ là một chi ở quỹ đi và một thu ở quỹ đến, cùng số tiền. Quỹ đi không đủ thì không chuyển. Hai quỹ phải khác nhau.

## Công văn đến

Văn bản đến có người được giao, hạn xử lý và trạng thái: chưa giao, đang xử lý, đã xong. Hạn không trước ngày đến. Quá hạn khi chưa xong và hôm nay sau hạn.

Văn bản đi được gắn là trả lời một văn bản đến. Khi ghi là đã trả lời, văn bản đến chuyển sang đã xong. Số đã cấp vẫn không đổi.

## Dự toán

Tính chất: một công trình có nhiều lần dự toán. Trạng thái Nháp, Đã trình, Đã duyệt, Đã thay thế.

Màn hình: Dự toán. Gán đầu việc chỉ khi nháp hoặc đã trình.

Quy trình: tạo nháp, gán đầu việc, Trình, Duyệt. Duyệt thì lần đã duyệt trước của cùng công trình thành Đã thay thế.

Điều kiện: chưa có đầu việc thì không trình: `Dự toán chưa có đầu việc thì chưa trình.` Không duyệt thẳng từ nháp: `Chỉ trình từ nháp, rồi duyệt bản đã trình.` Bản đã duyệt hoặc đã thay thế không gán thêm: `Dự toán đã chốt thì không gán thêm đầu việc.`

## Giao thầu

Tính chất: hợp đồng thầu phụ có bảng khối lượng và tỷ lệ giữ lại. Trạng thái Nháp, Đang thực hiện, Đã kết thúc.

Màn hình: Giao thầu. Nút Kích hoạt và Kết thúc trên từng dòng.

Quy trình: thêm thầu phụ, tạo hợp đồng nháp kèm ít nhất một dòng khối lượng, kích hoạt, dùng hợp đồng đó khi lập hồ sơ thanh toán thầu phụ, kết thúc khi xong.

Điều kiện: chưa có khối lượng thì không kích hoạt: `Hợp đồng chưa có khối lượng thì chưa kích hoạt.` Tỷ lệ giữ lại ngoài 0–100 thì không kích hoạt. Không nhảy từ nháp sang kết thúc. Đã kết thúc không quay lại. Hồ sơ thanh toán chỉ liệt kê hợp đồng đang thực hiện.

## Phát sinh

Tính chất: phần việc ngoài phạm vi đã chốt. Trạng thái Nháp, Đã trình, Đã duyệt, Từ chối. Chỉ bản đã duyệt vào hồ sơ thanh toán. Số tiền không tự cộng vào dự toán.

Màn hình: Phát sinh. Nút Trình, Duyệt, và ô lý do kèm Từ chối.

Quy trình: ghi kèm lý do, trình, duyệt hoặc từ chối.

Điều kiện: thiếu lý do thì không ghi: `Phát sinh phải có lý do.` Trình khi lý do trống: `Phát sinh phải có lý do trước khi trình.` Từ chối không có lý do: `Từ chối phát sinh phải ghi lý do.`

## Báo giá

Tính chất: chào giá của một nhà cung cấp cho một công trình. Trạng thái Nháp, Đã gửi, Đã chọn, Đã loại. Chọn không nhập hàng vào kho.

Màn hình: Báo giá. Nút Gửi so sánh khi nháp. Khi đã gửi thì có điểm, nút Chọn, ô lý do và nút Loại.

Quy trình: tạo nháp, gửi so sánh, rồi chọn hoặc loại.

Điều kiện: không chọn từ nháp: `Báo giá đi từ nháp sang đã gửi, rồi mới chọn hoặc loại.` Chọn thiếu điểm: `Chọn báo giá phải chấm điểm từ 1 đến 5.` Loại thiếu lý do: `Loại báo giá phải ghi lý do.`
