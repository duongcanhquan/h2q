const SECTIONS = [
  ["bat-dau", "1. Đăng nhập"],
  ["man-hinh", "2. Menu và quyền"],
  ["cong-trinh", "3. Quản lý công trình"],
  ["nhat-ky", "4. Ngày công trường"],
  ["phieu", "5. Số khối lượng trên ngày công trường"],
  ["duyet", "6. Xác nhận số"],
  ["tien-do", "7. Tiến độ nằm trong ngày công trường"],
  ["cham-cong", "8. Chấm công"],
  ["dieu-hanh", "9. Điều hành đội"],
  ["thuc-dia", "10. Thực địa"],
  ["bao-gia-khach", "11. Báo giá cho khách"],
  ["so-cong-trinh", "12. Sổ công trình"],
  ["du-toan", "13. Dự toán và báo cáo"],
  ["kho", "14. Kho và báo giá mua"],
  ["van-thu", "15. Văn thư"],
  ["tien", "16. Thanh toán và sổ quỹ"],
  ["nguoi-dung", "17. Người dùng"],
  ["thu-tu", "18. Thứ tự làm việc"],
  ["gap-loi", "19. Khi gặp vướng"],
] as const;

export function UserGuide() {
  return (
    <div className="guide lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-5">
      <nav aria-label="Mục lục" className="rounded-2xl bg-white p-3 ring-1 ring-slate-200 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">
        <p className="px-2 text-sm font-semibold text-slate-900">Mục lục</p>
        <ol className="mt-2 grid gap-1 sm:grid-cols-2 lg:grid-cols-1">
          {SECTIONS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="block min-h-11 rounded-xl px-3 py-2 text-sm font-medium text-slate-800 hover:bg-[#FFF7ED]">
                {label}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="min-w-0">
      <p className="text-base leading-7 text-slate-700">
        Đọc mục của việc đang làm. Chữ in đậm là đúng chữ trên nút. Không thấy một mục trên menu nghĩa là ô chức năng đó chưa được tích.
      </p>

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
        <p>Máy tính để menu trái thụt vào mép. Đưa chuột vào chữ <b>Menu</b> thì menu thò ra. Bấm <b>Ghim menu</b> nếu muốn nó đứng yên, bấm <b>Thu menu</b> để trả chỗ cho màn hình. <b>Bảng điều khiển</b> là một dòng riêng, bấm thẳng, không nằm trong nhóm. Các nhóm khác bấm tên để mở hoặc khép. Điện thoại có thanh dưới cùng, giống app: <b>Tổng quan</b>, <b>Quản lý</b>, <b>Tài khoản</b>, <b>Thêm</b>. Mục đang mở đổi màu chữ. Bấm <b>Thêm</b> để kéo tấm menu lên, <b>Bảng điều khiển</b> cũng là dòng đầu, bấm một lần. Bấm <b>Đóng</b> hoặc bấm vùng tối để khép. Màn con có mũi tên quay lại ở góc trái thanh trên. Mỗi người chỉ thấy việc được tích.</p>
        <ol>
          <li><b>Thi công</b>: Quản lý công trình, Chấm công. Thực địa mở từ <b>Mở công trình mới</b>. Trên công trình, <b>Ngày công trường</b> vừa báo cáo, vừa tích tiến độ, vừa gửi số, vừa bật người có mặt.</li>
          <li><b>Xác nhận số</b> đang ẩn khỏi menu. Đó không phải kiểm soát nhân công hay giờ. Đó là xác nhận khối lượng kỹ sư đã gõ. Ô Số chờ trên bảng điều khiển vẫn mở được trang này.</li>
          <li><b>Quản lý</b>: Sổ công trình, Kho dữ liệu, Kho. Văn thư tạm ẩn. Admin và kế toán còn thấy Thanh toán và Sổ quỹ trong nhóm này. Hai mục tiền không nằm trên màn công trình. Quỹ văn phòng chỉ admin.</li>
          <li><b>Nhân sự</b>: Người dùng và Điều hành đội. Điều hành đội dành cho admin và nhân sự văn phòng. Cách xếp đội sẽ bổ sung sau. Không sửa admin, không tự tích cho mình, không xóa tài khoản.</li>
          <li>Hướng dẫn và <b>Tài khoản</b> ai cũng thấy. Trong Tài khoản, người đang đăng nhập đổi ảnh đại diện, họ tên hiển thị và mật khẩu. Không tự đổi quyền.</li>
          <li><b>Bảng điều khiển</b> ai cũng có. Admin thấy cả công ty. Người khác thấy công trình được giao. Thẻ có ảnh và thanh tiến độ, bấm để vào. Biểu đồ là trạng thái, công hôm nay, thanh toán hoặc nhân sự tùy ô được tích.</li>
        </ol>
        <p>Trong Người dùng, mục <b>Công trình được vào</b> chỉ chọn công trình: Không vào, Được vào, Phụ trách hiện trường, hoặc Phụ trách sổ. Phụ trách không thay ô Kiểm soát và không mở đơn giá.</p>
        <aside>
          <p>Trên màn Công trình, cửa chưa đủ quyền vẫn hiện nhưng mờ, dòng chữ <b>Chưa được phân quyền</b>, và không bấm được.</p>
        </aside>
      </article>

      <article id="cong-trinh" className="guide-section">
        <h2>3. Quản lý công trình</h2>
        <p>Nhóm Thi công, bấm <b>Quản lý công trình</b>. Cột đầu là khách hàng. Bấm một khách thì cột bên cạnh hiện công trình của khách đó, chia đang làm, chuẩn bị làm, đã xong. Bấm một công trình thì cột thứ ba hiện hạng mục đã xong, đang làm, chưa xong, tỷ lệ và vấn đề. Công trình xong quá 30 ngày được giấu, gõ tên vào ô tìm thì hiện lại.</p>
        <ol>
          <li>Ba cột nằm cạnh nhau. Trên điện thoại vuốt ngang để xem cột vừa mở.</li>
          <li>Đang làm đứng trước trong cột công trình. Đã xong ở dưới.</li>
          <li>Cột tình trạng có lối mở <b>Ngày công trường</b>. Admin còn thấy Dự toán, Báo giá và Báo cáo.</li>
          <li><b>Ngày công trường</b> là một màn: xem hiện trạng ban đầu, tích việc cần làm hoặc đã xong, ghi khối lượng, ảnh, vấn đề của ngày và bật tên người có mặt. Cửa này mở khi có ô Thi công. Menu <b>Chấm công</b> vẫn là sổ giờ cả tháng, dùng khi cần giờ lẻ hoặc xác nhận.</li>
          <li>Màn công trình không có cửa xác nhận số, điều hành đội hay tiền. Xác nhận số tạm ẩn khỏi menu, mở từ ô Số chờ. Điều hành đội ở menu Nhân sự. Tiền ở menu Quản lý.</li>
          <li><b>Theo dõi</b> chỉ admin thấy, gồm <b>Dự toán</b>, <b>Báo giá</b> và <b>Báo cáo</b>. Giao thầu và gói việc chưa đưa lên màn này. Sổ công trình ở menu Quản lý.</li>
          <li>Bấm <b>Làm mới</b> khi cần số mới. Dòng <b>Đang nối</b> nghĩa là số phiếu chờ có thể tự cập nhật.</li>
        </ol>
        <aside>
          <p>Câu <b>Chưa có dự án</b>: tài khoản chưa được cho vào công trình đang thi công. Nhân sự chọn công trình trong Người dùng. Tạo công trình mới nằm ở Sổ công trình.</p>
        </aside>
      </article>

      <article id="nhat-ky" className="guide-section">
        <h2>4. Ngày công trường</h2>
        <p>Kỹ sư quản lý công trình làm trong một màn. Danh việc là hạng mục quản lý đã tạo khi mở dự án. Tích <b>Cần làm</b>, <b>Đang làm</b> hoặc <b>Đã xong</b> là cập nhật tiến độ. Ô ghi chú và ảnh là báo cáo của hạng mục đó. Cột bên phải là hiện trạng ban đầu, vấn đề của ngày và chấm công.</p>
        <ol>
          <li>Ở Công trình, chọn tên, bấm <b>Ngày công trường</b>.</li>
          <li>Đọc hiện trạng: yêu cầu, đề xuất, lưu ý, ảnh lúc mở dự án và đánh giá thực địa nếu có.</li>
          <li>Với từng việc, bấm trạng thái. Việc trễ phải có lý do thì mới lưu được.</li>
          <li>Có số đã làm thì gõ khối lượng. Muốn số đó là nghiệm thu thì tích <b>Nghiệm thu</b>. Không gõ số thì chỉ lưu báo cáo và tiến độ, không tạo phiếu duyệt.</li>
          <li>Thêm hạng mục mới ở cuối danh sách nếu phát sinh việc chưa có.</li>
          <li>Bên phải, viết sự cố, chỉ đạo, cách xử lý. Bật tên người có mặt. Bấm <b>Lưu ngày</b>.</li>
        </ol>
        <aside>
          <p>Mất mạng lúc gửi: nhật ký nằm trên máy và tự gửi khi có mạng. Ảnh phải lưu xong trước. Đứng ngoài vùng làm việc thì làm theo câu báo trên màn.</p>
        </aside>
      </article>

      <article id="phieu" className="guide-section">
        <h2>5. Số khối lượng trên ngày công trường</h2>
        <p>Số gõ ở từng hạng mục, rồi bấm <b>Lưu ngày</b>, mới thành phiếu. Không tích <b>Nghiệm thu</b> thì phiếu là <b>Thực hiện</b>: sau khi duyệt, số vào cột đã làm, chưa dùng để thanh toán. Có tích thì phiếu là <b>Nghiệm thu</b>: duyệt đủ cấp mới vào thanh toán.</p>
        <ol>
          <li>Chọn đúng dòng định mức nếu hạng mục có nhiều dòng.</li>
          <li>Gõ khối lượng theo đơn vị của dòng đó. Số âm là điều chỉnh giảm.</li>
          <li>Chụp đủ ảnh nếu màn hình yêu cầu. Bấm <b>Lấy GPS</b> khi được nhắc.</li>
          <li>Bấm <b>Lưu ngày</b>. Số đã gõ nằm ở <b>Xác nhận số</b>.</li>
        </ol>
      </article>

      <article id="duyet" className="guide-section">
        <h2>6. Xác nhận số</h2>
        <p>Đây là bước chốt số kỹ sư đã gõ. <b>Thực hiện</b> là đã làm, chưa thanh toán. <b>Nghiệm thu</b> đã xác nhận thì kế toán mới trả được.</p>
        <ol>
          <li>Mở <b>Xác nhận số</b>. Mỗi số một thẻ. Nhãn là <b>Thực hiện</b> hoặc <b>Nghiệm thu</b>.</li>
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
        <h2>7. Tiến độ nằm trong ngày công trường</h2>
        <p>Bấm <b>Đang làm</b> là ghi ngày bắt đầu thực tế. Bấm <b>Đã xong</b> là ghi ngày làm xong bằng ngày đang mở. Bấm <b>Cần làm</b> là bỏ hai ngày đó. Ngày kế hoạch chỉ người quản lý sửa trong sổ công trình.</p>
        <ol>
          <li>Quá hạn mà chưa bấm Đã xong thì dòng ghi trễ. Phải có lý do trễ thì <b>Lưu ngày</b> mới nhận.</li>
          <li>Ngày kế hoạch sửa ở <b>Tiến độ</b>, trên thanh của sổ công trình. Hiện trường không sửa ngày kế hoạch.</li>
        </ol>
      </article>

      <article id="cham-cong" className="guide-section">
        <h2>8. Chấm công</h2>
        <p>Chấm công ghi giờ của từng kỹ sư hoặc công nhân trên một công trình. Không ghi việc trong ngày, không ghi khối lượng, không xếp đội.</p>
        <ol>
          <li>Người phải có trong danh sách nhân sự ở Điều hành đội. Kỹ sư có tài khoản thì gắn tài khoản đó vào dòng nhân sự.</li>
          <li>Có mặt cả ca thì bật tên ở <b>Ngày công trường</b>, rồi <b>Lưu ngày</b>. Giờ lẻ hoặc thêm ca thì mở menu <b>Chấm công</b>.</li>
          <li>Chọn khách hàng, công trình, rồi người đang làm ở đó. Ghi giờ vào và giờ ra. Một ngày ghi nhiều ca nếu giờ không chồng nhau, kể cả thêm giờ. Ca qua 12:00–13:30 thì trừ 90 phút nghỉ. Vắng thì bấm <b>Vắng</b>.</li>
          <li>Bấm <b>Ghi chấm công</b>. Cùng người, cùng công trình, cùng ngày thì lần sau cập nhật lần trước và phải xác nhận lại.</li>
          <li>Người có ô Thi công hoặc Kiểm soát, và được vào công trình, thì ghi được giờ. Người có ô Kiểm soát bấm <b>Xác nhận</b> để chốt dòng. Người thi công không chốt hộ.</li>
          <li>Tổng kết tháng nằm ngay trên bảng: tổng giờ, tăng ca, số lần muộn, số dòng chưa xác nhận, và từng người.</li>
        </ol>
      </article>

      <article id="dieu-hanh" className="guide-section">
        <h2>9. Điều hành đội</h2>
        <p>Mục <b>Điều hành đội</b> nằm ở nhóm Nhân sự, mở bằng ô Nhân sự. Admin cũng mở được. Màn này giữ danh sách đội, máy và người. Cách dùng chi tiết sẽ bổ sung sau. Duyệt số đã làm vẫn ở <b>Duyệt phiếu</b>.</p>
        <ol>
          <li>Tab <b>Vai trò</b> xem vai trò hợp đồng của công trình. Đổi người được vào công trình nào thì sửa ở Người dùng, không sửa ở tab này.</li>
          <li>Tab <b>Đội và việc</b>: điền tên đội, đội trưởng, điện thoại, bấm <b>Thêm đội</b>. Rồi chọn công trình, đội, hạng mục, điền việc giao và chi phí giao cho đội, bấm <b>Giao việc</b>. Tiền này là tiền giao đội, không đổi tồn kho và không đổi khối lượng hợp đồng.</li>
          <li>Tab <b>Máy và người</b>: thêm thiết bị với tình trạng Sẵn sàng, Đang dùng hoặc Bảo dưỡng. Thêm nhân sự với họ tên, việc làm, điện thoại và đội. Ảnh nhân sự được thu nhỏ khi lưu. Giờ làm của những người này ghi ở Chấm công.</li>
        </ol>
      </article>

      <article id="thuc-dia" className="guide-section">
        <h2>10. Thực địa</h2>
        <p>Thực địa nằm trong <b>Quản lý công trình</b>, nút <b>Mở công trình mới</b>. Chọn giao kỹ sư đi thực địa, hoặc tạo công trình để chuẩn bị. Hạng mục là bắt buộc. Dự toán nếu có thì bấm <b>Lấy hạng mục từ dự toán</b>. Khi đã có ngày bắt đầu, ngày dự kiến kết thúc và ít nhất một hạng mục, bấm <b>Bắt đầu chạy</b>. <b>Tạm dừng dự án</b> giữ hạng mục và hai ngày, ngừng tính trễ. <b>Chạy lại</b> tiếp tục từ mốc cũ.</p>
        <ol>
          <li>Người có ô Quản lý bấm <b>Mở công trình mới</b>, chọn <b>Giao thực địa</b>, điền mã, tên, khách, địa chỉ, chọn kỹ sư, bấm <b>Giao thực địa</b>.</li>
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
          <li>Admin mở <b>Kho dữ liệu</b> để thêm khách hàng, nhà thầu, nhà cung cấp, nhân công và kỹ sư trước. Ở Sổ công trình, bấm tên khách để xem công trình của khách đó.</li>
          <li>Mở dự án: chọn khách có sẵn hoặc gõ khách mới, ngày bắt đầu và kết thúc, người phụ trách. Chọn <b>Gửi kỹ sư đánh giá thực địa</b> hoặc <b>Mở thẳng, tạo đầu mục</b>. Chưa tới ngày bắt đầu thì trạng thái là <b>Sắp bắt đầu</b>. Kỹ sư ghi khu vực, ảnh và ghi chú ở Thực địa. Admin bấm <b>Xác nhận để triển khai</b> khi chốt ngày làm.</li>
          <li>Tab <b>Hạng mục</b>: điền mã HM và tên, bấm <b>Thêm hạng mục</b>. Sửa thì bấm <b>Sửa</b> rồi <b>Lưu hạng mục</b>.</li>
          <li>Tab <b>Khối lượng</b>: chọn hạng mục, điền mã việc, tên, đơn vị, khối lượng kế hoạch và đơn giá, bấm <b>Thêm công việc</b>. Đây là số kế hoạch, chưa phải số đã thi công.</li>
          <li>Đổi chủ đầu tư hoặc đơn vị thì sửa đầu trang và bấm <b>Lưu công trình</b>.</li>
        </ol>
      </article>

      <article id="du-toan" className="guide-section">
        <h2>13. Dự toán và báo cáo</h2>
        <p>Admin thấy Dự toán, Báo giá và Báo cáo trong nhóm Theo dõi. Giao thầu và gói việc chưa đưa lên.</p>
        <h3>Báo giá</h3>
        <ol>
          <li>Bấm <b>Báo giá</b>. Chọn công trình, bấm <b>Tạo báo giá</b>.</li>
          <li>Thêm nhóm, hạng mục và dòng. Dòng có thông số kỹ thuật, đơn vị, số lượng, đơn giá vật liệu và đơn giá nhân công.</li>
          <li>Điền bìa và chi phí gián tiếp: thiết kế, vận chuyển, thông quan, bảo hiểm, dự phòng, lợi nhuận, VAT. Tổng làm tròn đến hàng nghìn.</li>
          <li>Bấm <b>Lưu</b>, rồi <b>Xuất Excel</b>. File có 3 sheet: Cover Page, Summary, Civil work.</li>
        </ol>
        <h3>Dự toán</h3>
        <ol>
          <li>Chọn công trình, gõ tên, bấm <b>Tạo dự toán</b>.</li>
          <li>Bấm một mẫu: Phần thô, Hoàn thiện hoặc Điện nước. Mẫu thêm các mục và dòng. Bấm lại mẫu đã có thì không tạo trùng.</li>
          <li>Thêm mục, thêm dòng, sửa nội dung, đơn vị, khối lượng, đơn giá, rồi <b>Lưu</b>. Xóa một mục thì xóa luôn các dòng trong mục đó.</li>
          <li>Ảnh thực địa của công trình nằm cạnh bảng. <b>Xuất Excel</b> tải file của bản đang mở.</li>
        </ol>
        <h3>Báo cáo</h3>
        <ol>
          <li>Ở sổ công trình, bấm <b>Báo cáo</b> của một dòng, hoặc chọn công trình trong cửa Báo cáo.</li>
          <li>Mỗi ngày là việc đã ghi và vấn đề. Cột ảnh là hiện trạng lúc mở dự án và ảnh báo cáo.</li>
          <li>Bấm <b>Xuất Excel</b> để tải báo cáo và danh sách ảnh.</li>
        </ol>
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
          <li>Ngoài công trường: mở <b>Ngày công trường</b>. Tích việc, gõ số nếu có, bật người có mặt, bấm <b>Lưu ngày</b>. Người kiểm soát xác nhận giờ ở menu Chấm công.</li>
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
    </div>
  );
}
