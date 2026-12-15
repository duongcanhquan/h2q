const SECTIONS = [
  ["bat-dau", "1. Đăng nhập"],
  ["man-hinh", "2. Menu và quyền"],
  ["cong-trinh", "3. Màn Công trình"],
  ["nhat-ky", "4. Nhật ký"],
  ["phieu", "5. Phiếu hiện trường"],
  ["duyet", "6. Duyệt phiếu khối lượng"],
  ["tien-do", "7. Tiến độ"],
  ["cham-cong", "8. Chấm công"],
  ["dieu-hanh", "9. Điều hành đội"],
  ["thuc-dia", "10. Thực địa"],
  ["bao-gia-khach", "11. Báo giá cho khách"],
  ["so-cong-trinh", "12. Sổ công trình"],
  ["du-toan", "13. Dự toán, phát sinh, giao thầu"],
  ["kho", "14. Kho và báo giá mua"],
  ["van-thu", "15. Văn thư"],
  ["tien", "16. Thanh toán và sổ quỹ"],
  ["nguoi-dung", "17. Người dùng"],
  ["thu-tu", "18. Thứ tự làm việc"],
  ["gap-loi", "19. Khi gặp vướng"],
] as const;

export function UserGuide() {
  return (
    <div className="guide">
      <p className="max-w-3xl text-base leading-7 text-slate-700">
        Đọc mục của việc đang làm. Chữ in đậm là đúng chữ trên nút. Không thấy một mục trên menu nghĩa là ô chức năng đó chưa được tích.
      </p>

      <nav aria-label="Mục lục" className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <p className="text-sm font-semibold text-slate-900">Mục lục</p>
        <ol className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {SECTIONS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="block rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-amber-50">
                {label}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <article id="bat-dau" className="guide-section">
        <h2>1. Đăng nhập</h2>
        <p>Admin hoặc nhân sự cấp email và mật khẩu. Không tự tạo tài khoản ở màn đăng nhập.</p>
        <ol>
          <li>Gõ email được cấp, rồi mật khẩu. Mật khẩu lúc tạo tài khoản cần ít nhất 6 ký tự.</li>
          <li>Bấm <b>Đăng nhập</b>. Nút đổi thành <b>Đang đăng nhập…</b> thì đợi.</li>
          <li>Vào được thì mở Bảng điều khiển, hoặc mở lại trang vừa bấm trước khi bị đưa ra đăng nhập.</li>
          <li>Sai email hoặc mật khẩu thì có dòng đỏ <b>Sai email hoặc mật khẩu.</b> Gõ lại. Quên mật khẩu thì nhờ admin đặt lại trong Người dùng.</li>
          <li>Điện thoại: mở menu trình duyệt, chọn <b>Thêm vào màn hình chính</b>. Lần sau bấm icon FastCons. App mở thẳng bảng điều khiển, không còn thanh địa chỉ.</li>
          <li>Máy tính thoát bằng <b>Đăng xuất</b> cuối menu trái. Điện thoại bấm nút cửa ra ở góc phải thanh trên.</li>
        </ol>
      </article>

      <article id="man-hinh" className="guide-section">
        <h2>2. Menu và quyền</h2>
        <p>Máy tính có cột menu bên trái. Bấm tên nhóm để mở hoặc khép. Điện thoại có thanh dưới cùng, giống app: <b>Tổng quan</b>, <b>Công trình</b>, <b>Duyệt</b>, <b>Tài khoản</b>, <b>Thêm</b>. Mục đang mở đổi màu chữ. Bấm <b>Thêm</b> để kéo tấm menu lên, bấm <b>Đóng</b> hoặc bấm vùng tối để khép. Màn con có mũi tên quay lại ở góc trái thanh trên. Mỗi người chỉ thấy việc được tích.</p>
        <ol>
          <li><b>Thi công</b>: Công trình, Chấm công, Thực địa. Ghi nhật ký, gửi phiếu khối lượng, cập nhật ngày làm thực tế, ghi giờ vào ra, khảo sát khi được giao. Không duyệt phiếu, không thấy đơn giá.</li>
          <li><b>Kiểm soát</b>: Duyệt phiếu, Chấm công, Điều hành đội. Duyệt phiếu là duyệt số khối lượng. Chấm công là xác nhận giờ. Điều hành đội là xếp đội và máy.</li>
          <li><b>Quản lý</b>: Sổ công trình, Kho, Văn thư. Trong sổ có dự toán, tiến độ kế hoạch, báo cáo, phát sinh, giao thầu, gói việc. Kho gồm phiếu kho, nhà cung cấp, báo giá mua. Văn thư gồm công văn, hồ sơ, tìm kiếm. <b>Báo giá cho khách</b> là ô riêng, không đi kèm ô Quản lý.</li>
          <li><b>Kế toán</b>: Thanh toán và Sổ quỹ của công trình. Quỹ văn phòng chỉ admin.</li>
          <li><b>Nhân sự</b>: Người dùng. Tạo tài khoản thường và tích ô cho người khác. Không sửa admin, không tự tích cho mình, không xóa tài khoản.</li>
          <li>Hướng dẫn và <b>Tài khoản</b> ai cũng thấy. Trong Tài khoản, người đang đăng nhập đổi ảnh đại diện, họ tên hiển thị và mật khẩu. Không tự đổi quyền.</li>
          <li><b>Bảng điều khiển</b> ai cũng có. Admin thấy cả công ty. Kỹ sư, quản lý, kế toán và nhân sự thấy công trình được phân công, cộng phần nhân sự của chính mình. Kế toán thêm hồ sơ thanh toán. Nhân sự thêm số tài khoản. Kiểm toán chỉ admin.</li>
        </ol>
        <p>Trong Người dùng, mục <b>Công trình được vào</b> chỉ chọn công trình: Không vào, Được vào, Phụ trách hiện trường, hoặc Phụ trách sổ. Phụ trách không thay ô Kiểm soát và không mở đơn giá.</p>
        <aside>
          <p>Trên màn Công trình, cửa chưa đủ quyền vẫn hiện nhưng mờ, dòng chữ <b>Chưa được phân quyền</b>, và không bấm được.</p>
        </aside>
      </article>

      <article id="cong-trinh" className="guide-section">
        <h2>3. Màn Công trình</h2>
        <p>Sau khi đăng nhập, màn đầu là <b>Bảng điều khiển</b>. Nhóm Thi công, bấm <b>Công trình</b> để vào nhật ký và phiếu. Danh sách chỉ có công trình tài khoản này được phân công. Admin thấy mọi công trình.</p>
        <ol>
          <li>Cột bên phải là tên công trình, nền xám và nền trắng xen kẽ. Tên dài xuống dòng. Dòng đang chọn nền cam, chữ đen. Số nhỏ là số phiếu khối lượng đang chờ duyệt của công trình đó.</li>
          <li>Trên điện thoại, danh sách tên nằm phía trên. Mỗi dòng đủ cao để bấm bằng ngón tay.</li>
          <li>Bấm một tên. Phần còn lại là các cửa của công trình đó, mỗi cửa một icon và một dòng nói cửa đó làm gì.</li>
          <li><b>Nhật ký</b> ghi việc trong ngày. <b>Phiếu hiện trường</b> gửi số đã làm hoặc số nghiệm thu. <b>Tiến độ</b> ghi ngày làm thực tế. <b>Chấm công</b> ghi giờ vào và giờ ra. Các cửa này mở khi có ô Thi công. Chấm công cũng mở với ô Kiểm soát.</li>
          <li><b>Duyệt phiếu</b> là chỗ người kiểm soát đồng ý hoặc từ chối phiếu khối lượng. <b>Điều hành đội</b> là chỗ xếp đội và máy. Hai cửa này cần ô Kiểm soát.</li>
          <li>Dự toán, báo cáo, phát sinh, giao thầu, gói việc, sổ công trình cần ô Quản lý. Thanh toán và sổ quỹ cần ô Kế toán. Thiếu ô thì cửa mờ.</li>
          <li>Bấm <b>Làm mới</b> khi cần số mới. Dòng <b>Đang nối</b> nghĩa là số phiếu chờ có thể tự cập nhật.</li>
        </ol>
        <aside>
          <p>Câu <b>Chưa có dự án</b>: tài khoản chưa được cho vào công trình đang thi công. Nhân sự chọn công trình trong Người dùng. Tạo công trình mới nằm ở Sổ công trình.</p>
        </aside>
      </article>

      <article id="nhat-ky" className="guide-section">
        <h2>4. Nhật ký</h2>
        <p>Nhật ký ghi việc của một ngày để đọc. Số trên nhật ký không vào sổ sản lượng. Muốn số vào sổ thì gửi phiếu hiện trường, loại Thực hiện, rồi người kiểm soát duyệt.</p>
        <ol>
          <li>Ở Công trình, chọn tên, bấm <b>Nhật ký</b>.</li>
          <li>Chọn ngày. Mặc định là hôm nay. Chọn thời tiết, hiện trường và an toàn.</li>
          <li>Viết công việc trong ngày: hạng mục, vị trí, việc vướng. Chọn hạng mục, hoặc <b>Cả công trường</b> nếu việc phủ nhiều hạng mục.</li>
          <li>Khối lượng ước tính, nhân công, máy thi công có thể để trống. Đó là lời kể trong ngày, không phải giờ công. Giờ vào, giờ ra và tăng ca ghi ở Chấm công.</li>
          <li>Bấm <b>Lấy GPS</b> nếu cần gắn vị trí.</li>
          <li>Thêm ảnh ở <b>Chụp ảnh</b> hoặc <b>Tải ảnh lên</b>. Ảnh được thu nhỏ khi chọn. Đợi hết chữ đang lưu rồi mới gửi.</li>
          <li>Bấm <b>Gửi nhật ký</b>. Cùng ngày, cùng hạng mục thì cập nhật bản đã có, không tạo thêm một bản trùng.</li>
        </ol>
        <aside>
          <p>Mất mạng lúc gửi: nhật ký nằm trên máy và tự gửi khi có mạng. Ảnh phải lưu xong trước. Đứng ngoài vùng làm việc thì làm theo câu báo trên màn.</p>
        </aside>
      </article>

      <article id="phieu" className="guide-section">
        <h2>5. Phiếu hiện trường</h2>
        <p>Phiếu ghi một con số khối lượng theo một dòng công việc. Có hai loại. <b>Thực hiện</b> là số đã làm. Sau khi duyệt, số vào cột Thực hiện, không phải chứng nhận để thanh toán. <b>Nghiệm thu</b> là số được nhận. Sau khi duyệt đủ cấp, số vào cột Nghiệm thu và mới dùng cho thanh toán.</p>
        <ol>
          <li>Ở Công trình, chọn tên, bấm <b>Phiếu hiện trường</b>.</li>
          <li>Chọn loại phiếu: Thực hiện hoặc Nghiệm thu.</li>
          <li>Mục hạng mục: chọn đúng hạng mục. Chưa có thì nhờ người có ô Quản lý thêm trong Sổ công trình, tab Hạng mục.</li>
          <li>Nếu hạng mục có nhiều dòng định mức, chọn đúng dòng. Gõ khối lượng theo đơn vị đang hiện, ví dụ m3 hoặc m2. Số âm là điều chỉnh giảm.</li>
          <li>Viết ghi chú vị trí. Số vượt mức mà quy định bắt ghi chú thì có dòng đỏ <b>bắt buộc vì vượt mức</b>.</li>
          <li>Bấm <b>Lấy GPS</b> khi màn hình nói GPS bắt buộc.</li>
          <li>Chụp đủ số ảnh màn hình yêu cầu. Đợi ảnh lưu xong.</li>
          <li>Bấm <b>Gửi sản lượng</b> nếu đang chọn Thực hiện, hoặc <b>Gửi nghiệm thu</b> nếu đang chọn Nghiệm thu.</li>
        </ol>
        <p>Phiếu vừa gửi nằm ở mục <b>Duyệt phiếu</b> để người có ô Kiểm soát xử lý. Nhật ký không thay phiếu này.</p>
      </article>

      <article id="duyet" className="guide-section">
        <h2>6. Duyệt phiếu khối lượng</h2>
        <p>Menu <b>Duyệt phiếu</b> chỉ chứa phiếu khối lượng hiện trường đang chờ. Không có nhật ký, không có báo giá, không có đề nghị thanh toán, không có phiếu kho.</p>
        <ol>
          <li>Mở <b>Duyệt phiếu</b>. Mỗi phiếu một thẻ. Nhãn trên thẻ là <b>Thực hiện</b> hoặc <b>Nghiệm thu</b>.</li>
          <li>Đọc công trình, khối lượng, hạng mục, lệnh thi công, người gửi và ngày. Bấm ảnh để xem lớn. Cờ <b>vượt mức</b> hoặc <b>ngoài vùng</b> hiện ngay trên thẻ nếu có.</li>
          <li>Dòng dưới nhãn nói kết quả nếu bấm duyệt. Thực hiện: ghi sản lượng, không chứng nhận. Nghiệm thu ở bước cuối: chứng nhận để thanh toán. Nhiều cấp thì thẻ ghi dạng Cấp 1/2 và phiếu vẫn nằm đây sau khi chuyển cấp.</li>
          <li>Đồng ý: bấm <b>Duyệt</b>, rồi bấm <b>Xác nhận</b>. Phiếu nghiệm thu ở bước cuối phải ghi địa điểm, chọn có cho làm tiếp hay không, và yêu cầu sửa nếu có.</li>
          <li>Không đồng ý: bấm <b>Từ chối</b>, viết <b>Lý do từ chối</b>, bấm <b>Gửi từ chối</b>. Ô lý do trống thì phiếu chưa bị từ chối.</li>
        </ol>
        <aside>
          <p>Chỉ người có ô Kiểm soát và được vào công trình đó mới duyệt được phiếu của công trình. Phụ trách hiện trường không đủ. Câu <b>Bạn chưa được giao duyệt</b> nghĩa là thiếu ô hoặc chưa được vào công trình. Phiếu bị từ chối thì người hiện trường sửa và gửi lại.</p>
        </aside>
      </article>

      <article id="tien-do" className="guide-section">
        <h2>7. Tiến độ</h2>
        <p>Tiến độ là ngày của từng hạng mục, không phải phiếu khối lượng. Ở Công trình, bấm <b>Tiến độ</b>.</p>
        <ol>
          <li>Chọn đúng công trình nếu danh sách có nhiều dòng.</li>
          <li>Người có ô Thi công và được vào công trình ghi <b>Bắt đầu thực tế</b>, <b>Kết thúc thực tế</b>, lý do trễ và biện pháp khắc phục, rồi bấm <b>Lưu tiến độ</b>. Ngày kế hoạch của người này không sửa được.</li>
          <li>Người có ô Quản lý hoặc admin mới sửa ngày bắt đầu và ngày kết thúc kế hoạch.</li>
          <li>Quá ngày kết thúc kế hoạch mà chưa có ngày làm xong thì nhãn <b>Trễ</b>. Chưa có ngày kết thúc kế hoạch thì nhãn <b>Chưa lập kế hoạch</b>, không gọi là trễ. Hạng mục trễ phải có lý do trễ thì mới lưu được.</li>
        </ol>
      </article>

      <article id="cham-cong" className="guide-section">
        <h2>8. Chấm công</h2>
        <p>Chấm công ghi giờ của từng kỹ sư hoặc công nhân trên một công trình. Không ghi việc trong ngày, không ghi khối lượng, không xếp đội.</p>
        <ol>
          <li>Người phải có trong danh sách nhân sự ở Điều hành đội. Kỹ sư có tài khoản thì gắn tài khoản đó vào dòng nhân sự.</li>
          <li>Ở Công trình, bấm <b>Chấm công</b>. Hoặc mở menu Chấm công.</li>
          <li>Chọn công trình, người, ngày, giờ vào và giờ ra. Ca chuẩn là 07:30 đến 17:00, trừ 90 phút nghỉ trưa, đủ 8 giờ. Vào sau 07:30 là muộn. Làm quá 8 giờ là tăng ca. Vắng thì tích <b>Vắng</b>.</li>
          <li>Bấm <b>Ghi chấm công</b>. Cùng người, cùng công trình, cùng ngày thì lần sau cập nhật lần trước và phải xác nhận lại.</li>
          <li>Người có ô Thi công hoặc Kiểm soát, và được vào công trình, thì ghi được giờ. Người có ô Kiểm soát bấm <b>Xác nhận</b> để chốt dòng. Người thi công không chốt hộ.</li>
          <li>Tổng kết tháng nằm ngay trên bảng: tổng giờ, tăng ca, số lần muộn, số dòng chưa xác nhận, và từng người.</li>
        </ol>
      </article>

      <article id="dieu-hanh" className="guide-section">
        <h2>9. Điều hành đội</h2>
        <p>Menu <b>Điều hành đội</b> xếp người và máy ra công trình. Không duyệt phiếu ở đây. Muốn duyệt số đã làm hoặc nghiệm thu thì mở <b>Duyệt phiếu</b>.</p>
        <ol>
          <li>Tab <b>Vai trò</b> xem vai trò hợp đồng của công trình. Đổi người được vào công trình nào thì sửa ở Người dùng, không sửa ở tab này.</li>
          <li>Tab <b>Đội và việc</b>: điền tên đội, đội trưởng, điện thoại, bấm <b>Thêm đội</b>. Rồi chọn công trình, đội, hạng mục, điền việc giao và chi phí giao cho đội, bấm <b>Giao việc</b>. Tiền này là tiền giao đội, không đổi tồn kho và không đổi khối lượng hợp đồng.</li>
          <li>Tab <b>Máy và người</b>: thêm thiết bị với tình trạng Sẵn sàng, Đang dùng hoặc Bảo dưỡng. Thêm nhân sự với họ tên, việc làm, điện thoại và đội. Ảnh nhân sự được thu nhỏ khi lưu. Giờ làm của những người này ghi ở Chấm công.</li>
        </ol>
      </article>

      <article id="thuc-dia" className="guide-section">
        <h2>10. Thực địa</h2>
        <p>Nhóm Thi công, mục <b>Thực địa</b>, là các gói khảo sát trước khi có công trình. Màn này chỉ ghi chú và ảnh. Không có đơn giá.</p>
        <ol>
          <li>Người có ô Quản lý bấm <b>Mở gói</b>, điền tên gói, khách hàng, địa chỉ, chọn kỹ sư, bấm <b>Tạo gói</b>. Mã dạng KS-00001.</li>
          <li>Kỹ sư được giao thấy gói của mình. Nút trên thẻ là <b>Ghi hiện trường</b> khi còn đang kiểm tra.</li>
          <li>Trong gói, thêm khu vực, ví dụ Móng hoặc Tầng 1. Danh sách vấn đề nằm một bên. Bấm một vấn đề thì bên kia hiện báo cáo để sửa mô tả, ảnh và ghi chú. Điện thoại xếp danh sách trên, báo cáo dưới.</li>
          <li>Thêm vấn đề ngay trong khung có ô <b>Gửi ảnh lên</b>. Viết ghi chú, bấm <b>Chụp ảnh</b> hoặc <b>Ảnh trong máy</b>, rồi bấm nút thêm vấn đề. Ảnh được thu nhỏ trước khi lưu.</li>
          <li>Bấm ảnh để xem lớn. Máy tính: ảnh một bên, ghi chú một bên. Điện thoại: ghi chú dưới ảnh.</li>
          <li>Ghi cách triển khai chung, bấm <b>Lưu cách triển khai</b>, rồi <b>Gửi kiểm tra</b>. Thiếu khu vực, thiếu vấn đề, thiếu ảnh hoặc thiếu cách triển khai thì nút gửi chưa bấm được.</li>
          <li>Gửi xong, danh sách của quản lý có dòng vàng. Quản lý mở gói, bấm <b>Chuyển gói này cho người báo giá</b>. Người không có ô báo giá chỉ thấy trạng thái đã gửi, không thấy giá.</li>
          <li>Chưa chuyển báo giá mà không làm thì quản lý bấm <b>Kết luận không làm</b>.</li>
        </ol>
      </article>

      <article id="bao-gia-khach" className="guide-section">
        <h2>11. Báo giá cho khách</h2>
        <p>Chỉ người được tích ô <b>Báo giá cho khách</b>, hoặc admin, mới thấy cửa này. Đây không phải báo giá mua của nhà cung cấp.</p>
        <ol>
          <li>Sau khi quản lý đã chuyển gói, trên danh sách thực địa bấm <b>Lập báo giá</b>.</li>
          <li>Máy tính chia hai bên. Bên trái là ảnh và ghi chú thực địa. Bên phải là hạng mục và đơn giá. Điện thoại xếp ảnh ở trên, khung giá ở dưới.</li>
          <li>Bấm <b>Lấy vấn đề thực địa thành dòng</b>. Một vấn đề cần tách thành nhiều hạng mục thì bấm <b>Tách dòng</b>. Thêm dòng bằng <b>Thêm hạng mục</b>, bỏ dòng bằng <b>Bỏ dòng</b>. Sửa mô tả ở ô hạng mục triển khai.</li>
          <li>Điền đơn vị, khối lượng, đơn giá. Bấm <b>Lưu khung giá</b>, rồi <b>Chốt báo giá</b>. Thiếu đơn vị hoặc đơn giá thì chưa chốt. Sau khi chốt chỉ xem và tải Excel.</li>
          <li>Khách đồng ý: quản lý điền mã công trình, ngày làm, chọn ít nhất một người theo dõi, bấm triển khai. Hạng mục và địa chỉ sang sổ công trình. Đơn giá không sang.</li>
          <li>Đang lập giá mà dừng: ghi lý do, bấm <b>Dừng báo giá</b>. Khách không nhận sau khi đã chốt: ghi lý do, bấm <b>Hủy báo giá</b>.</li>
        </ol>
      </article>

      <article id="so-cong-trinh" className="guide-section">
        <h2>12. Sổ công trình</h2>
        <p>Nhóm Quản lý, mục <b>Sổ công trình</b>. Trang mở ra có tiêu đề Quản lý công trình. Đây là chỗ tạo công trình, chia hạng mục và nhập khối lượng kế hoạch. Khối lượng kế hoạch nhân đơn giá ra thành tiền. Số đã làm lấy từ phiếu đã duyệt.</p>
        <ol>
          <li>Tạo công trình: điền mã, ví dụ CT-02, tên, chủ đầu tư, đơn vị thi công, ngày nếu có. Trạng thái <b>Đang thi công</b> thì công trình hiện ở trang Công trình. Bấm <b>Tạo công trình</b>, rồi bấm dòng vừa tạo.</li>
          <li>Tab <b>Hạng mục</b>: điền mã HM và tên, bấm <b>Thêm hạng mục</b>. Sửa thì bấm <b>Sửa</b> rồi <b>Lưu hạng mục</b>.</li>
          <li>Tab <b>Khối lượng</b>: chọn hạng mục, điền mã việc, tên, đơn vị, khối lượng kế hoạch và đơn giá, bấm <b>Thêm công việc</b>. Đây là số kế hoạch, chưa phải số đã thi công.</li>
          <li>Đổi chủ đầu tư hoặc đơn vị thì sửa đầu trang và bấm <b>Lưu công trình</b>.</li>
        </ol>
      </article>

      <article id="du-toan" className="guide-section">
        <h2>13. Dự toán, phát sinh, giao thầu</h2>
        <p>Các mục này nằm trong nhóm sổ của người có ô Quản lý. Trên màn Công trình, người không có ô thấy cửa mờ.</p>
        <h3>Dự toán</h3>
        <ol>
          <li>Bấm <b>Dự toán</b>. Chọn công trình, điền mã, tên, lần sửa, bấm <b>Tạo dự toán</b>.</li>
          <li>Ở cột gán đầu việc, chọn một dòng khối lượng. Bản chưa có đầu việc thì không trình được.</li>
          <li>Bấm <b>Trình</b>, rồi <b>Duyệt</b>. Không duyệt thẳng từ nháp. Bản đã duyệt không gán thêm. Lần đã duyệt trước của cùng công trình chuyển thành đã thay thế.</li>
        </ol>
        <h3>Phát sinh</h3>
        <ol>
          <li>Bấm <b>Phát sinh</b>. Điền mã, tên, lý do và giá trị. Thiếu lý do thì không ghi được. Bấm <b>Ghi phát sinh</b>.</li>
          <li>Bấm <b>Trình</b>. Bản đã trình mới <b>Duyệt</b> hoặc <b>Từ chối</b>. Từ chối phải có lý do. Chỉ bản đã duyệt vào hồ sơ thanh toán. Số phát sinh không tự cộng vào dự toán.</li>
        </ol>
        <h3>Giao thầu và gói việc</h3>
        <ol>
          <li><b>Gói việc</b> gom đầu việc: chọn công trình, mã, tên, ngân sách, bấm <b>Tạo gói</b>, chọn dòng khối lượng, bấm <b>Gắn vào gói</b>.</li>
          <li><b>Giao thầu</b> là hợp đồng thầu phụ. Thêm thầu phụ trước. Rồi chọn công trình, thầu phụ, số hợp đồng, phần trăm giữ lại và một dòng khối lượng, bấm <b>Tạo hợp đồng</b>. Hợp đồng ở nháp. Bấm <b>Kích hoạt</b> khi đã đủ khối lượng. Xong việc thì <b>Kết thúc</b>. Hợp đồng đã kết thúc không lập hồ sơ mới.</li>
        </ol>
        <p><b>Báo cáo</b> trong sổ cho xem kế hoạch, thực hiện đã duyệt, nghiệm thu, hạng mục trễ và tiền đã xác nhận. Báo cáo không thay hồ sơ thanh toán.</p>
      </article>

      <article id="kho" className="guide-section">
        <h2>14. Kho và báo giá mua</h2>
        <p>Tồn kho tăng khi ghi phiếu nhập và giảm khi ghi phiếu xuất. Không gõ số tồn bằng tay. Báo giá ở đây là báo giá mua của nhà cung cấp, không phải báo giá cho khách.</p>
        <ol>
          <li>Tab <b>Địa điểm và hàng</b>: thêm kho và mặt hàng.</li>
          <li><b>Nhà cung cấp</b>: thêm tên, ngành hàng, mã số thuế. Nhập giá chào và định mức cho phép. Giá chào không làm hàng trong kho tăng.</li>
          <li>Tab <b>Phiếu kho</b>: Nhập hàng, Xuất bàn giao, Chuyển kho, hoặc Nhập trả. Bấm <b>Ghi phiếu</b>. Nhập trả lưu nháp, bấm <b>Ghi sổ</b> mới cộng tồn.</li>
          <li>Tab <b>Tồn</b> xem số còn. Tab <b>Sổ phiếu</b> xem phiếu gần đây.</li>
          <li><b>Báo giá mua</b>: tạo báo giá, bấm <b>Gửi so sánh</b>, chấm điểm rồi <b>Chọn</b> hoặc ghi lý do rồi <b>Loại</b>. Chọn một báo giá không tự nhập hàng vào kho.</li>
        </ol>
      </article>

      <article id="van-thu" className="guide-section">
        <h2>15. Văn thư</h2>
        <ol>
          <li><b>Công văn</b>: sổ đến và sổ đi. Số trong một năm không trùng và không xóa. Điền trích yếu, bấm <b>Vào sổ</b>. Văn bản đến quá hạn hiện Quá hạn xử lý. Xong thì <b>Đánh dấu đã xong</b>.</li>
          <li><b>Hồ sơ</b>: chọn công trình, hạng mục, loại ảnh hoặc PDF, ngày và tiêu đề. Bấm <b>Chụp ảnh</b> hoặc <b>Ảnh hoặc PDF trong máy</b>, rồi <b>Lưu hồ sơ</b>. Ảnh được thu nhỏ. PDF giữ nguyên. Tab ảnh theo ngày để xem lại.</li>
          <li><b>Tìm kiếm</b>: gõ ít nhất 2 chữ. Công trình và hồ sơ bấm được để mở. Không thấy kết quả nghĩa là chưa có mục trùng chữ vừa gõ.</li>
        </ol>
      </article>

      <article id="tien" className="guide-section">
        <h2>16. Thanh toán và sổ quỹ</h2>
        <p>Hai mục này ở nhóm Kế toán. Người không có ô Kế toán thấy cửa mờ trên màn Công trình.</p>
        <ol>
          <li><b>Thanh toán</b> chỉ nhận phiếu nghiệm thu đã được chứng nhận và phát sinh đã duyệt. Phiếu thực hiện và phiếu bị từ chối không vào đây.</li>
          <li>Ghi tạm ứng đã nhận. Chọn công trình, kỳ, giữ lại và thu hồi tạm ứng. Chọn dòng, bấm <b>Lập hồ sơ</b>, rồi <b>Trình</b> và <b>Xác nhận</b>. Hồ sơ đã xác nhận không hủy. Bấm <b>Tải Excel</b> để mang hồ sơ ra file.</li>
          <li><b>Sổ quỹ</b>: mỗi công trình một quỹ. Quỹ văn phòng chỉ admin. Khi chưa có phiếu, nhập tồn đầu và bấm <b>Lưu tồn đầu</b>. Phiếu thu, phiếu chi, tạm ứng hoặc hoàn ứng bấm <b>Ghi sổ</b>. Chi quá số đang có thì sổ không nhận. Phiếu đã ghi không xóa. Chuyển quỹ ghi một phiếu chi và một phiếu thu.</li>
        </ol>
      </article>

      <article id="nguoi-dung" className="guide-section">
        <h2>17. Người dùng</h2>
        <p>Admin và người có ô Nhân sự thấy mục này. Kiểm toán chỉ admin, để xem ai đã thêm, sửa hoặc xóa số. Sổ kiểm toán không dùng để sửa số.</p>
        <ol>
          <li>Bấm <b>Thêm người</b>. Điền họ tên, email, mật khẩu ít nhất 6 ký tự. Đưa email và mật khẩu cho người được cấp.</li>
          <li>Tích đúng ô. Mỗi ô ghi mở được gì và không làm được gì. Ô Admin hệ thống chỉ admin tích.</li>
          <li>Ở công trình được vào, chọn Không vào, Được vào, Phụ trách hiện trường hoặc Phụ trách sổ. Bấm <b>Lưu</b>.</li>
          <li>Sửa: bấm dòng người đó, đổi rồi lưu. Ô mật khẩu để trống nếu giữ mật khẩu cũ. Nhân sự không sửa mình và không sửa admin.</li>
          <li>Xóa tài khoản chỉ admin. Không xóa chính tài khoản đang đăng nhập.</li>
        </ol>
      </article>

      <article id="thu-tu" className="guide-section">
        <h2>18. Thứ tự làm việc</h2>
        <ol>
          <li>Thực địa: khu vực, vấn đề, ảnh, cách triển khai, gửi. Quản lý chuyển cho người báo giá.</li>
          <li>Người có ô báo giá lập khung giá và chốt. Khách nhận thì quản lý triển khai thành công trình. Khách không nhận thì hủy kèm lý do.</li>
          <li>Tạo tài khoản, tích ô, cho vào công trình.</li>
          <li>Trong sổ: hạng mục, khối lượng kế hoạch, dự toán nếu cần chốt lần giá.</li>
          <li>Kho: nhà cung cấp, địa điểm, mặt hàng, phiếu nhập khi hàng về.</li>
          <li>Điều hành đội: đội, máy, người, giao việc.</li>
          <li>Ngoài công trường: nhật ký mỗi ngày. Có số đã làm thì gửi phiếu Thực hiện. Nghiệm thu thì gửi phiếu Nghiệm thu. Cập nhật ngày làm thực tế ở Tiến độ. Cuối ngày ghi giờ vào ra ở Chấm công. Người kiểm soát xác nhận giờ.</li>
          <li>Người có ô Kiểm soát mở Duyệt phiếu. Thực hiện thì ghi sản lượng. Nghiệm thu đủ cấp thì chứng nhận.</li>
          <li>Kế toán lập thanh toán từ số đã chứng nhận, rồi ghi sổ quỹ.</li>
        </ol>
      </article>

      <article id="gap-loi" className="guide-section">
        <h2>19. Khi gặp vướng</h2>
        <ol>
          <li><b>Sai email hoặc mật khẩu.</b> Gõ lại. Quên thì admin đặt mật khẩu mới trong Người dùng.</li>
          <li><b>Bấm nút mà chưa thấy gì.</b> Dòng hiện <b>Đã nhận</b> rồi <b>Đang xử lý…</b>. Đợi đến <b>Đã xử lý</b>. Trên điện thoại, dòng này nằm phía trên thanh tab.</li>
          <li><b>Đang tải rất lâu.</b> Bấm Làm mới hoặc tải lại. Nhật ký mất mạng vẫn nằm trên máy và gửi khi có mạng.</li>
          <li><b>Chưa có dự án</b> ở Công trình. Phân công công trình và để trạng thái đang thi công.</li>
          <li><b>Cửa mờ, chữ Chưa được phân quyền.</b> Thiếu ô. Phụ trách công trình không thay ô Kiểm soát, Quản lý, Báo giá hay Kế toán.</li>
          <li><b>Không duyệt được phiếu.</b> Cần ô Kiểm soát và được vào đúng công trình. Duyệt phiếu không nằm ở Điều hành đội.</li>
          <li><b>Chưa có hạng mục</b> khi gửi phiếu. Người quản lý thêm ở tab Hạng mục.</li>
          <li><b>GPS bắt buộc.</b> Bấm Lấy GPS và cho trình duyệt dùng vị trí.</li>
          <li><b>Ảnh chưa xong.</b> Đợi hết đang nhận hoặc đang lưu. Ảnh lỗi thì xóa và chọn lại.</li>
          <li><b>Tồn kho lệch.</b> Xem sổ phiếu. Sửa bằng một phiếu mới, không gõ đè số tồn.</li>
        </ol>
      </article>
    </div>
  );
}
