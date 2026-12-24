# Sổ nhà cung cấp, hạng mục và khảo giá

Ngày: 2026-12-24

## Việc cần làm

Người quản lý mở **Nhà cung cấp** trên điện thoại, chọn khách, rồi tìm nhà cung cấp theo hạng mục vật liệu hoặc máy móc. Mỗi nhà gắn được nhiều khách. Mỗi dòng hàng của nhà đó có giá, ghi chú và tối đa 2 ảnh. Ảnh được thu nhỏ trước khi lưu để mở nhanh trên điện thoại.

## Vì sao làm

Hiện mục Nhà cung cấp chỉ lưu tên, ngành hàng, mã số thuế, điện thoại và bảng giá chữ tự do. Không có địa chỉ, định vị, khách phục vụ, hạng mục, ghi chú chất lượng hay ảnh. Báo giá mua so theo công trình, chưa so theo món hàng quanh khách. Lần sau muốn hỏi lại giá một món gần công trình thì phải nhớ hoặc gọi lại từng nơi.

## Hiện trạng

- Trang `/supply` chỉ người có ô quản lý mở được. Form và bảng đang xếp theo máy tính.
- Bảng `suppliers` chưa có địa chỉ, khu vực, link định vị.
- Bảng `material_prices` ghi tên nguyên liệu tự do, chưa gắn hạng mục, ghi chú hay ảnh.
- Khách hàng có địa chỉ. Công trình có `site_address` và khách.
- Kho tách hàng thành vật liệu và công cụ. Máy trong kho là máy công ty, không phải nhà cung cấp.
- Ảnh hiện trường đang nén cạnh dài 1600px. Ảnh khảo giá cần nhỏ hơn mức đó.
- Đơn giá chỉ hiện với admin hoặc người có ô báo giá.

## Cách đã chọn

Làm lại trang **Nhà cung cấp** thành một sổ dùng trên điện thoại. Giữ **Báo giá mua** cho chào giá theo công trình. Không tách thêm màn khảo giá riêng. Không nhét nhà cung cấp vào từng công trình.

Ba cách đã cân nhắc:

1. Làm lại `/supply` theo khách, hạng mục và dòng hàng. Một chỗ tìm và cập nhật.
2. Giữ trang cũ, thêm màn điện thoại riêng. Dễ lệch dữ liệu.
3. Đưa nhà cung cấp vào từng công trình. Khó gắn một nhà cho nhiều khách.

Chọn cách 1.

## Mục tiêu

- Chọn khách rồi thấy nhà đã tick cho khách đó trước. Nhà chỉ khớp khu vực hiện sau.
- Tìm theo địa chỉ công trình: lấy khách của công trình đó.
- Một nhà cung cấp có nhiều dòng hàng, thuộc hạng mục vật liệu hoặc máy móc.
- Tìm hoặc bấm hạng mục, ví dụ Sắt thép hoặc Máy hàn, ra các nhà đang có hàng nhóm đó cho khách đang xem.
- Mỗi dòng hàng có giá, đơn vị, ghi chú, tối đa 2 ảnh.
- Gọi điện, mở bản đồ, sao chép link định vị.
- Thêm hạng mục mới khi thiếu.
- Cập nhật theo từng dòng hàng. Giá cũ giữ lại để so lần khảo sau.
- Ảnh khảo giá thu nhỏ, cạnh dài tối đa 960px, JPEG, để danh sách mở nhanh.

## Không làm trong lần này

- Không đổi sổ kho, phiếu nhập xuất, hay danh sách máy công ty.
- Không tự nhập kho khi lưu giá khảo.
- Không thay Báo giá mua.
- Không đo khoảng cách GPS giữa công trình và cửa hàng. Tìm theo khách đã tick, rồi tới khu vực chữ.
- Không mở mục này cho kỹ sư hiện trường nếu chưa có ô quản lý. Giữ quyền như hiện nay.

## Màn hình điện thoại

Mở **Nhà cung cấp**:

1. Ô tìm khách hoặc công trình.
2. Danh sách khách. Bấm một khách.
3. Hai nhóm: Vật liệu, Máy móc.
4. Hạng mục dạng nút. Ô gõ tên món hoặc tên nhà.
5. Kết quả là thẻ: tên nhà, tên món, giá nếu được xem, ghi chú ngắn, ảnh nhỏ, nút gọi, bản đồ, sao chép định vị.
6. Mở một nhà: điện thoại, địa chỉ, định vị, khách đã tick, các dòng hàng.
7. Nút lớn cuối màn: Thêm nhà cung cấp, Khảo giá.

Form thêm nhà, chỉ bắt buộc tên. Điện thoại, địa chỉ, link định vị, khu vực, tick khách. Mã số thuế mở thêm khi cần.

Form khảo giá: chọn nhà, chọn hạng mục, tên món, đơn vị, giá, ghi chú, bán hay thuê với máy. Ảnh không bắt buộc, tối đa 2 tấm, chụp hoặc chọn từ máy. Giá và ghi chú bắt buộc khi lưu lần khảo.

Nhãn ô hiện rõ, không chỉ chữ mờ. Nút cao tối thiểu 44px. Không dùng bảng ngang làm màn chính trên điện thoại.

## Dữ liệu

Giữ `suppliers`. Thêm địa chỉ, khu vực, link định vị, ghi chú nếu chưa có.

Bảng gắn nhà với khách: một nhà nhiều khách.

Bảng hạng mục: nhóm `vat_lieu` hoặc `may_moc`, tên, thứ tự. Có sẵn danh sách dưới đây. Người quản lý thêm hạng mục mới.

Dòng hàng của nhà: nhà cung cấp, hạng mục, tên món, đơn vị, bán hay thuê, đơn vị thuê nếu có.

Lần khảo giá: dòng hàng, giá, ghi chú, ngày, người ghi, 2 đường dẫn ảnh. Mỗi lần cập nhật giá là một lần khảo mới. Màn so sánh lấy lần mới nhất. Lần cũ vẫn xem được trên dòng hàng.

Hạng mục vật liệu sẵn:

1. Sắt thép
2. Xi măng, vữa
3. Cát, đá, cấp phối
4. Gạch, block
5. Bê tông
6. Cốp pha, giàn giáo
7. Tôn, mái, panel
8. Sơn, chống thấm
9. Điện
10. Nước, ống
11. Nhôm kính
12. Hoàn thiện
13. Gỗ
14. Bảo hộ, an toàn
15. Công cụ, máy
16. Khác

Hạng mục máy móc sẵn:

1. Máy đào, xúc
2. Máy ủi, lu
3. Cẩu, nâng
4. Xe vận chuyển
5. Máy trộn, bơm bê tông
6. Máy cắt, khoan, mài
7. Máy hàn
8. Máy phát điện
9. Máy nén khí
10. Giàn giáo, vận thăng
11. Đầm, thước, máy đo
12. Máy bơm nước
13. Máy khác

Giá, ghi chú và ảnh gắn với **dòng hàng của nhà cung cấp**, không gắn chung cả hạng mục. Hạng mục dùng để lọc và tìm. Ví dụ hạng mục Sắt thép, dòng hàng Thép phi 16 của Nhà A có giá, ghi chú và ảnh riêng.

## Ảnh

Trên máy, trước khi gửi, thu ảnh về cạnh dài tối đa 960px, JPEG. Máy chủ thu lại lần nữa cùng mức đó rồi mới lưu. Dùng kho ảnh hiện có, thư mục riêng cho khảo giá. Danh sách hiện ảnh nhỏ. Bấm mới mở ảnh lớn hơn.

Không nhận video cho khảo giá.

## Quyền

- Mở và ghi: admin hoặc ô quản lý, như trang Nhà cung cấp hiện nay.
- Xem giá: admin hoặc ô báo giá. Người không có quyền này vẫn thấy nhà, món, ghi chú, ảnh; ô giá để trống.
- SQL mới phải bật quyền đọc ghi theo ô quản lý, không để bảng giá mở cho mọi tài khoản đã đăng nhập.

## Tìm và so sánh

Thứ tự kết quả:

1. Nhà đã tick cho khách đang chọn, có dòng hàng khớp hạng mục hoặc chữ tìm.
2. Nhà cùng khu vực chữ, chưa tick khách đó.

Trong cùng nhóm, xếp giá thấp trước nếu người xem được giá. Không có giá thì xếp theo tên.

Gõ không dấu vẫn tìm được tên hạng mục, tên món, tên nhà.

Khi đã chọn khách, gõ tên nhà vẫn tìm được nhà chưa tick khách đó. Nhà đã tick vẫn đứng trước.

Khớp khu vực: bỏ dấu, không phân biệt hoa thường. Nhà cùng khu vực khi chữ khu vực của nhà nằm trong địa chỉ khách, hoặc trong địa chỉ hiện trường của công trình thuộc khách đó, hoặc ngược lại. Chọn theo công trình thì lấy địa chỉ hiện trường công trình đó trước.

Máy bán và máy thuê không xếp chung một dãy giá. Có nút lọc Bán / Thuê. Trong từng nhóm mới xếp giá thấp trước.

## Giữ lại từ trang cũ

Định mức vật tư theo hạng mục công trình vẫn còn, đặt ở chỗ phụ, không chiếm màn chính trên điện thoại. Định mức tiếp tục chọn giá từ bảng `material_prices` cũ. Bảng giá cũ vẫn đọc được. Dòng khảo mới ghi vào sổ khảo giá mới, không ghi song song sang `material_prices`. Không xóa giá cũ.

## SQL

Có file dán vào Supabase, tạo bảng mới trước, rồi quyền đọc ghi, rồi hạng mục sẵn. App báo rõ nếu chưa chạy file này.

## Kiểm tra

- Tìm theo khách, hạng mục, chữ không dấu.
- Một nhà tick hai khách thì hiện ở cả hai.
- Cập nhật giá tạo lần khảo mới, lần cũ còn.
- Ảnh sau lưu nhỏ hơn ảnh gốc điện thoại.
- Người không có quyền báo giá không thấy số tiền.
- Lưu được lần khảo khi chưa có ảnh.
- Máy bán và máy thuê không trộn khi xếp giá.
- Màn điện thoại: chọn khách, lọc hạng mục, gọi, sao chép định vị, lưu giá và ghi chú.

## Các quyết định khi viết bản này

- Giá, ghi chú, ảnh gắn với dòng hàng của nhà, không gắn chung cả hạng mục.
- Ảnh khảo giá cạnh dài tối đa 960px, nhỏ hơn ảnh hiện trường 1600px.
- Ảnh không bắt buộc, tối đa 2 tấm.
- Khớp khu vực bằng chữ địa chỉ, không đo GPS.
- Định mức cũ vẫn dùng bảng giá cũ.
- Gõ tên nhà thì tìm được cả nhà chưa tick khách đang chọn.

## Phần để người làm tự quyết

Tên bảng và đường API, miễn đúng các mục trên. Cách hiện lần khảo cũ trên dòng hàng. Thứ tự nút phụ trên form, miễn việc chính vẫn là chọn khách, lọc hạng mục, lưu giá ghi chú ảnh.
