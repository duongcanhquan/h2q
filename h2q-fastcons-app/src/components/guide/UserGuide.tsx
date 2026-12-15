const SECTIONS = [
  ["bat-dau", "1. Đăng nhập"],
  ["man-hinh", "2. Menu và quyền"],
  ["cua-so", "3. Chuyển cửa sổ một công trình"],
  ["cong-trinh", "4. Quản lý công trình"],
  ["mo-moi", "5. Mở công trình mới"],
  ["nhat-ky", "6. Ngày công trường"],
  ["phieu", "7. Số khối lượng"],
  ["duyet", "8. Xác nhận số"],
  ["tien-do", "9. Tiến độ"],
  ["cham-cong", "10. Chấm công"],
  ["dieu-hanh", "11. Điều hành đội"],
  ["thuc-dia", "12. Thực địa"],
  ["bao-gia-khach", "13. Báo giá cho khách"],
  ["so-cong-trinh", "14. Sổ công trình"],
  ["du-toan", "15. Dự toán, báo giá, báo cáo"],
  ["kho", "16. Kho và báo giá mua"],
  ["van-thu", "17. Hồ sơ và tìm kiếm"],
  ["tien", "18. Thanh toán và sổ quỹ"],
  ["nguoi-dung", "19. Người dùng và tài khoản"],
  ["thu-tu", "20. Thứ tự làm việc"],
  ["gap-loi", "21. Khi gặp vướng"],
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
        Mỗi mục nói phần đó dùng để làm gì, rồi các bước bấm. Chữ in đậm là đúng chữ trên nút. Không thấy một mục trên menu nghĩa là ô chức năng đó chưa được tích.
      </p>

      <article id="bat-dau" className="guide-section">
        <h2>1. Đăng nhập</h2>
        <p>Đây là cửa vào. Tài khoản do admin hoặc nhân sự cấp. Màn đăng nhập không có nút tự tạo tài khoản.</p>
        <ol>
          <li>Gõ email được cấp, rồi mật khẩu. Mật khẩu lúc tạo tài khoản cần ít nhất 6 ký tự.</li>
          <li>Bấm <b>Đăng nhập</b>. Nút đổi thành <b>Đang đăng nhập…</b> thì đợi.</li>
          <li>Vào được thì mở Bảng điều khiển, hoặc mở lại trang vừa bấm trước khi bị đưa ra đăng nhập.</li>
          <li>Sai email hoặc mật khẩu thì có dòng đỏ <b>Sai email hoặc mật khẩu.</b> Gõ lại. Quên mật khẩu thì nhờ admin đặt lại trong Người dùng.</li>
          <li>Điện thoại: mở menu trình duyệt, chọn <b>Thêm vào màn hình chính</b>. Lần sau bấm icon FastCons.</li>
          <li>Máy tính thoát bằng <b>Đăng xuất</b> cuối menu trái. Điện thoại bấm nút cửa ra ở góc phải thanh trên.</li>
        </ol>
      </article>

      <article id="man-hinh" className="guide-section">
        <h2>2. Menu và quyền</h2>
        <p>Menu là chỗ chuyển giữa các sổ của cả công ty. Mỗi người chỉ thấy việc được tích. Ô chức năng mở một nhóm việc. Phụ trách một công trình không thay các ô này và không mở đơn giá.</p>
        <ol>
          <li>Máy tính: menu trái thụt vào mép. Đưa chuột vào chữ <b>Menu</b> thì menu thò ra. <b>Ghim menu</b> giữ menu đứng yên. <b>Thu menu</b> trả chỗ cho màn hình. <b>Bảng điều khiển</b> là một dòng riêng, bấm thẳng. Các nhóm khác bấm tên để mở hoặc khép.</li>
          <li>Điện thoại có thanh dưới: <b>Tổng quan</b>, <b>Quản lý</b>, <b>Tài khoản</b>, <b>Thêm</b>. <b>Thêm</b> kéo tấm các mục còn lại. <b>Đóng</b> hoặc bấm vùng tối để khép. Màn con có mũi tên quay lại ở góc trái thanh trên.</li>
          <li><b>Thi công</b>: Quản lý công trình và Chấm công. Đây là hai màn dùng hàng ngày ngoài công trường và khi theo dõi tiến độ.</li>
          <li><b>Quản lý</b>: Sổ công trình, Kho dữ liệu, Kho. Người có ô Kế toán còn thấy Thanh toán và Sổ quỹ trong nhóm này. Quỹ văn phòng chỉ admin.</li>
          <li><b>Nhân sự</b>: Người dùng và Điều hành đội. Dành cho admin và nhân sự văn phòng.</li>
          <li><b>Chung</b>: Tài khoản và Hướng dẫn ai cũng thấy. Kiểm toán chỉ admin, để xem ai đã thêm, sửa hoặc xóa số. Sổ kiểm toán không dùng để sửa số.</li>
          <li><b>Xác nhận số</b> không nằm trên menu. Đó là chỗ chốt khối lượng kỹ sư đã gõ, không phải kiểm soát giờ. Mở từ ô Số chờ trên bảng điều khiển.</li>
        </ol>
        <aside>
          <p>Cửa chưa đủ quyền vẫn hiện nhưng mờ, dòng chữ <b>Chưa được phân quyền</b>, và không bấm được.</p>
        </aside>
      </article>

      <article id="cua-so" className="guide-section">
        <h2>3. Chuyển cửa sổ một công trình</h2>
        <p>Khi đã chọn một công trình, một hàng tab dính ở trên màn. Tab là lối chuyển giữa các cửa sổ của đúng công trình đó, không phải ra menu tìm lại.</p>
        <ol>
          <li><b>Công trình</b>: danh sách khách, danh sách công trình và tình trạng.</li>
          <li><b>Ngày công trường</b>: việc trong ngày, số, ảnh, người có mặt.</li>
          <li><b>Sổ</b>: thông tin công trình, hạng mục, khối lượng kế hoạch.</li>
          <li><b>Dự toán</b>, <b>Báo giá</b>, <b>Báo cáo</b>: chỉ admin thấy.</li>
          <li><b>Kho</b>: người có ô Quản lý thấy. Kho vẫn là kho chung, tab này giữ đúng công trình đang mở khi quay lại các cửa khác.</li>
          <li>Tab nào mờ hoặc không có nghĩa là tài khoản chưa được tích ô của cửa đó.</li>
          <li>Mép phải màn có chữ <b>Công trình</b> viết dọc. Đưa chuột vào, hoặc bấm chữ đó, để mở cây khách hàng. Gõ tên để tìm, kể cả công trình đã xong. Bấm một tên là chuyển sang công trình đó, vẫn ở cửa đang mở.</li>
        </ol>
      </article>

      <article id="cong-trinh" className="guide-section">
        <h2>4. Quản lý công trình</h2>
        <p>Đây là màn chính của nhóm Thi công. Dùng để tìm một công trình, xem tình trạng hạng mục, rồi mở đúng cửa cần làm. Công trình xong quá 30 ngày được giấu. Gõ tên vào ô tìm thì hiện lại.</p>
        <ol>
          <li>Cột <b>Khách hàng</b>: bấm một khách. Cột <b>Công trình</b> hiện các công trình của khách đó, đang làm đứng trước, đã xong ở dưới.</li>
          <li>Ô <b>Tìm theo tên công trình</b> tìm trong toàn bộ danh sách. Bấm một tên là chuyển sang công trình đó.</li>
          <li>Cột <b>Tình trạng</b> hiện hạng mục đã xong, đang làm, chưa xong, tỷ lệ và vấn đề.</li>
          <li>Trong tình trạng, nhóm <b>Hiện trường</b> có <b>Ngày công trường</b>. Nhóm <b>Văn phòng</b> có <b>Sổ công trình</b>. Nhóm <b>Theo dõi</b> chỉ admin thấy: Dự toán, Báo giá, Báo cáo.</li>
          <li>Điện thoại xếp danh sách công trình phía trên tình trạng. Danh sách cuộn riêng để vẫn bấm sang công trình khác.</li>
          <li>Nút <b>← Khách hàng</b> trên điện thoại quay lại cột khách.</li>
        </ol>
        <aside>
          <p>Câu <b>Chưa có dự án</b>: tài khoản chưa được cho vào công trình đang thi công. Nhân sự chọn công trình trong Người dùng.</p>
        </aside>
      </article>

      <article id="mo-moi" className="guide-section">
        <h2>5. Mở công trình mới</h2>
        <p>Người có ô Quản lý bấm <b>Mở công trình mới</b> ngay trên màn Quản lý công trình. Có hai cách. Ảnh chụp được thu nhỏ trước khi lưu.</p>
        <ol>
          <li><b>Giao thực địa</b>: điền mã, tên, khách, địa chỉ, chọn kỹ sư đi thực địa, bấm giao. Kỹ sư đó ghi khu vực, vấn đề và ảnh. Công trình chưa chạy.</li>
          <li><b>Tạo chi tiết dự án</b>: điền mã, tên, khách, địa chỉ, ngày bắt đầu, ngày dự kiến kết thúc. Chọn kỹ sư quản lý và nhân công. Kỹ sư quản lý phải là tài khoản đã có. Nhân công lấy từ danh sách người. Không thấy khách hoặc nhân công thì bấm <b>Tạo mới</b>, điền cửa sổ hiện ra và lưu.</li>
          <li>Mỗi hạng mục thêm xong thì chụp hoặc tải ảnh. Ảnh này là hiện trạng lúc mở, kỹ sư đọc lại ở Ngày công trường.</li>
          <li>Khi đã có hai ngày và ít nhất một hạng mục, bấm <b>Bắt đầu chạy</b>. <b>Tạm dừng dự án</b> giữ hạng mục và hai ngày, ngừng tính trễ. <b>Chạy lại</b> tiếp tục từ mốc cũ.</li>
        </ol>
      </article>

      <article id="nhat-ky" className="guide-section">
        <h2>6. Ngày công trường</h2>
        <p>Đây là màn kỹ sư dùng nhiều nhất trong một ngày. Một lần lưu ghi tiến độ, báo cáo, số khối lượng nếu có, và người có mặt. Danh việc là hạng mục đã tạo lúc mở dự án.</p>
        <ol>
          <li>Ở Quản lý công trình, chọn tên, bấm <b>Ngày công trường</b>. Hoặc bấm tab <b>Ngày công trường</b> khi công trình đã mở.</li>
          <li>Đọc hiện trạng: yêu cầu, đề xuất, lưu ý và ảnh lúc mở dự án.</li>
          <li>Với từng việc, bấm <b>Cần làm</b>, <b>Đang làm</b> hoặc <b>Đã xong</b>. Việc trễ phải có lý do thì mới lưu được.</li>
          <li>Có số đã làm thì gõ khối lượng vào dòng đó. Muốn số dùng để thanh toán thì tích <b>Nghiệm thu</b>. Không gõ số thì chỉ lưu báo cáo và tiến độ.</li>
          <li>Ghi chú và ảnh gắn với đúng hạng mục. Thêm hạng mục mới ở cuối danh sách nếu phát sinh việc chưa có.</li>
          <li>Viết sự cố, chỉ đạo, cách xử lý của ngày. Bật tên người có mặt.</li>
          <li>Bấm <b>Lưu ngày</b>, rồi xác nhận. Nút hiện <b>Đang lưu…</b> thì đợi. Xong có dòng <b>Đã lưu ngày.</b> Nếu có số, dòng sẽ nói số đang chờ Xác nhận số.</li>
        </ol>
        <aside>
          <p>Mất mạng lúc gửi: nhật ký nằm trên máy và tự gửi khi có mạng. Ảnh phải lưu xong trước. Đứng ngoài vùng làm việc thì làm theo câu báo trên màn.</p>
        </aside>
      </article>

      <article id="phieu" className="guide-section">
        <h2>7. Số khối lượng</h2>
        <p>Số gõ ở từng hạng mục trên Ngày công trường. Bấm <b>Lưu ngày</b> thì số đó thành phiếu. Phiếu chưa phải số đã chốt.</p>
        <ol>
          <li>Không tích <b>Nghiệm thu</b>: phiếu là <b>Thực hiện</b>. Sau khi xác nhận, số vào cột đã làm, chưa dùng để thanh toán.</li>
          <li>Có tích <b>Nghiệm thu</b>: phiếu là <b>Nghiệm thu</b>. Xác nhận đủ cấp mới vào thanh toán.</li>
          <li>Hạng mục có nhiều dòng định mức thì chọn đúng dòng. Gõ khối lượng theo đơn vị của dòng đó. Số âm là điều chỉnh giảm. Dấu phẩy kiểu Việt Nam được nhận.</li>
          <li>Chụp đủ ảnh nếu màn hình yêu cầu. Bấm <b>Lấy GPS</b> khi được nhắc. Ảnh lớn được thu nhỏ trước khi tải lên.</li>
        </ol>
      </article>

      <article id="duyet" className="guide-section">
        <h2>8. Xác nhận số</h2>
        <p>Đây là bước chốt số kỹ sư đã gõ. Người có ô Kiểm soát và được vào đúng công trình mới xác nhận được. Phụ trách hiện trường không đủ.</p>
        <ol>
          <li>Mở <b>Xác nhận số</b> từ ô Số chờ. Mỗi số một thẻ. Nhãn là <b>Thực hiện</b> hoặc <b>Nghiệm thu</b>.</li>
          <li>Đọc công trình, khối lượng, hạng mục, người gửi và ngày. Bấm ảnh để xem lớn. Cờ <b>vượt mức</b> hoặc <b>ngoài vùng</b> hiện trên thẻ nếu có.</li>
          <li>Dòng dưới nhãn nói kết quả nếu bấm duyệt. Thực hiện: ghi sản lượng. Nghiệm thu ở bước cuối: chứng nhận để thanh toán. Nhiều cấp thì thẻ ghi dạng Cấp 1/2.</li>
          <li>Đồng ý: bấm <b>Duyệt</b>, rồi <b>Xác nhận</b>. Phiếu nghiệm thu ở bước cuối phải ghi địa điểm, chọn có cho làm tiếp hay không, và yêu cầu sửa nếu có.</li>
          <li>Không đồng ý: bấm <b>Từ chối</b>, viết <b>Lý do từ chối</b>, bấm <b>Gửi từ chối</b>. Ô lý do trống thì phiếu chưa bị từ chối. Người hiện trường sửa và gửi lại.</li>
        </ol>
      </article>

      <article id="tien-do" className="guide-section">
        <h2>9. Tiến độ</h2>
        <p>Tiến độ thực tế ghi bằng ba nút trên Ngày công trường. Ngày kế hoạch chỉ người quản lý sửa trong sổ.</p>
        <ol>
          <li><b>Đang làm</b> ghi ngày bắt đầu thực tế. <b>Đã xong</b> ghi ngày làm xong bằng ngày đang mở. <b>Cần làm</b> bỏ hai ngày đó.</li>
          <li>Quá hạn mà chưa bấm Đã xong thì dòng ghi trễ. Phải có lý do trễ thì <b>Lưu ngày</b> mới nhận.</li>
          <li>Ngày kế hoạch sửa ở <b>Tiến độ</b> trong sổ công trình. Hiện trường không sửa ngày kế hoạch.</li>
        </ol>
      </article>

      <article id="cham-cong" className="guide-section">
        <h2>10. Chấm công</h2>
        <p>Chấm công ghi giờ của từng người trên một công trình. Không ghi việc trong ngày và không ghi khối lượng. Có mặt cả ca thì bật tên ngay trên Ngày công trường. Giờ lẻ, thêm ca hoặc xem cả tháng thì mở menu <b>Chấm công</b>.</p>
        <ol>
          <li>Người phải có trong danh sách nhân sự. Kỹ sư có tài khoản thì gắn tài khoản đó vào dòng nhân sự ở Điều hành đội.</li>
          <li>Ô <b>Tìm khách hoặc công trình</b> lọc danh sách. Chọn khách, rồi bấm công trình. Cột giờ hiện nhân công và kỹ sư đã gán cho công trình đó.</li>
          <li>Gõ tên ở ô <b>Gõ tên người</b> để lọc. Giờ vào và giờ ra đặt một lần ở trên, mặc định 07:30–17:00.</li>
          <li>Bấm <b>Có mặt</b> hoặc <b>Vắng</b> ngay trên dòng. Không cần bấm lưu riêng.</li>
          <li>Kỹ sư quản lý của công trình, và người có ô Kiểm soát, bấm <b>Xác nhận</b> để chốt giờ. Người thi công ghi có mặt hoặc vắng, không chốt hộ.</li>
          <li>Tổng kết tháng nằm trên bảng: tổng giờ, tăng ca, số lần muộn, số dòng chưa xác nhận, và từng người.</li>
          <li>Điện thoại vẫn giữ danh sách công trình phía trên bảng giờ để chuyển công trình khác.</li>
        </ol>
      </article>

      <article id="dieu-hanh" className="guide-section">
        <h2>11. Điều hành đội</h2>
        <p>Mục này ở nhóm Nhân sự. Dùng để giữ danh sách đội, máy và người. Giờ vào, giờ ra và tăng ca không ghi ở đây. Giờ ghi ở Chấm công. Xác nhận khối lượng không ghi ở đây. Khối lượng chốt ở Xác nhận số.</p>
        <ol>
          <li>Tab <b>Vai trò</b>: xem vai trò hợp đồng của từng công trình. Đổi người được vào công trình nào thì sửa ở Người dùng.</li>
          <li>Tab <b>Đội và việc</b>: điền tên đội, đội trưởng, điện thoại, bấm <b>Thêm đội</b>. Rồi chọn công trình, đội, hạng mục, việc giao và chi phí giao cho đội, bấm <b>Giao việc</b>. Tiền này là tiền giao đội. Không đổi tồn kho và không đổi khối lượng hợp đồng.</li>
          <li>Tab <b>Máy và người</b>: thêm thiết bị với tình trạng Sẵn sàng, Đang dùng hoặc Bảo dưỡng. Thêm nhân sự với họ tên, việc làm, điện thoại và đội. Gắn tài khoản đăng nhập nếu người đó có tài khoản. Ảnh nhân sự được thu nhỏ khi lưu.</li>
        </ol>
      </article>

      <article id="thuc-dia" className="guide-section">
        <h2>12. Thực địa</h2>
        <p>Thực địa là bước ghi hiện trường trước khi chạy công trình. Mở từ <b>Giao thực địa</b> trong Mở công trình mới. Kỹ sư được giao ghi khu vực, vấn đề, ảnh và cách triển khai. Quản lý đọc rồi chuyển cho người báo giá, hoặc kết luận không làm.</p>
        <ol>
          <li>Kỹ sư thấy gói của mình. Nút trên thẻ là <b>Ghi hiện trường</b> khi còn đang kiểm tra.</li>
          <li>Thêm khu vực, ví dụ Móng hoặc Tầng 1. Bấm một vấn đề để sửa mô tả, ảnh và ghi chú. Điện thoại xếp danh sách trên, báo cáo dưới.</li>
          <li>Thêm vấn đề trong khung có <b>Gửi ảnh lên</b>. Viết ghi chú, bấm <b>Chụp ảnh</b> hoặc <b>Ảnh trong máy</b>, rồi bấm nút thêm vấn đề.</li>
          <li>Ghi cách triển khai chung, bấm <b>Lưu cách triển khai</b>, rồi <b>Gửi kiểm tra</b>. Thiếu khu vực, thiếu vấn đề, thiếu ảnh hoặc thiếu cách triển khai thì nút gửi chưa bấm được.</li>
          <li>Gửi xong, danh sách của quản lý có dòng vàng. Quản lý mở gói, bấm <b>Chuyển gói này cho người báo giá</b>. Người không có ô báo giá không thấy giá.</li>
          <li>Chưa chuyển báo giá mà không làm thì quản lý bấm <b>Kết luận không làm</b>.</li>
        </ol>
      </article>

      <article id="bao-gia-khach" className="guide-section">
        <h2>13. Báo giá cho khách</h2>
        <p>Chỉ người được tích ô Báo giá cho khách, hoặc admin, mới lập được khung giá từ gói thực địa. Đây không phải báo giá mua của nhà cung cấp, và cũng không phải bảng Báo giá trong tab công trình.</p>
        <ol>
          <li>Sau khi quản lý đã chuyển gói, trên danh sách thực địa bấm <b>Lập báo giá</b>.</li>
          <li>Bên trái là ảnh và ghi chú thực địa. Bên phải là hạng mục và đơn giá. Điện thoại xếp ảnh ở trên, khung giá ở dưới.</li>
          <li>Bấm <b>Lấy vấn đề thực địa thành dòng</b>. Một vấn đề cần tách thành nhiều hạng mục thì bấm <b>Tách dòng</b>. Thêm dòng bằng <b>Thêm hạng mục</b>, bỏ dòng bằng <b>Bỏ dòng</b>.</li>
          <li>Điền đơn vị, khối lượng, đơn giá. Bấm <b>Lưu khung giá</b>, rồi <b>Chốt báo giá</b>. Thiếu đơn vị hoặc đơn giá thì chưa chốt. Sau khi chốt chỉ xem và tải Excel.</li>
          <li>Khách đồng ý: quản lý điền mã công trình, ngày làm, chọn ít nhất một người theo dõi, bấm triển khai. Hạng mục và địa chỉ sang sổ. Đơn giá không sang.</li>
          <li>Đang lập giá mà dừng: ghi lý do, bấm <b>Dừng báo giá</b>. Khách không nhận sau khi đã chốt: ghi lý do, bấm <b>Hủy báo giá</b>.</li>
        </ol>
      </article>

      <article id="so-cong-trinh" className="guide-section">
        <h2>14. Sổ công trình</h2>
        <p>Sổ là hồ sơ giấy tờ của công trình: khách, ngày, hạng mục và khối lượng kế hoạch. Khối lượng kế hoạch nhân đơn giá ra thành tiền. Số đã làm lấy từ phiếu đã xác nhận. Mở từ menu <b>Sổ công trình</b>, hoặc tab <b>Sổ</b> khi đang ở một công trình.</p>
        <ol>
          <li>Danh sách sổ: bấm một dòng để xem tóm tắt và sửa.</li>
          <li>Tab <b>Hạng mục</b>: điền mã HM và tên, bấm <b>Thêm hạng mục</b>. Sửa thì bấm <b>Sửa</b> rồi <b>Lưu hạng mục</b>.</li>
          <li>Tab <b>Khối lượng</b>: chọn hạng mục, điền mã việc, tên, đơn vị, khối lượng kế hoạch và đơn giá, bấm <b>Thêm công việc</b>. Đây là số kế hoạch, chưa phải số đã thi công.</li>
          <li>Đổi chủ đầu tư hoặc đơn vị thì sửa đầu trang và bấm <b>Lưu công trình</b>.</li>
          <li>Khách hàng, nhà thầu, nhà cung cấp và người nên có sẵn trong <b>Kho dữ liệu</b> trước khi gắn vào sổ.</li>
        </ol>
      </article>

      <article id="du-toan" className="guide-section">
        <h2>15. Dự toán, báo giá và báo cáo</h2>
        <p>Ba cửa này chỉ admin thấy, trong nhóm Theo dõi của công trình và trên hàng tab. Giao thầu và gói việc chưa đưa lên màn công trình.</p>
        <h3>Báo giá</h3>
        <p>Bảng giá gửi khách của một công trình đã có. Có bìa, tổng hợp và chi tiết. Xuất Excel.</p>
        <ol>
          <li>Bấm <b>Báo giá</b>. Chọn công trình, bấm <b>Tạo báo giá</b>.</li>
          <li>Thêm nhóm, hạng mục và dòng. Dòng có thông số kỹ thuật, đơn vị, số lượng, đơn giá vật liệu và đơn giá nhân công.</li>
          <li>Điền bìa và chi phí gián tiếp: thiết kế, vận chuyển, thông quan, bảo hiểm, dự phòng, lợi nhuận, VAT. Tổng làm tròn đến hàng nghìn.</li>
          <li>Bấm <b>Lưu</b>, rồi <b>Xuất Excel</b>. File có 3 sheet: Cover Page, Summary, Civil work.</li>
        </ol>
        <h3>Dự toán</h3>
        <p>Bảng giá nội bộ. Dùng mẫu hoặc tự thêm dòng, rồi xuất Excel.</p>
        <ol>
          <li>Chọn công trình, gõ tên, bấm <b>Tạo dự toán</b>.</li>
          <li>Bấm một mẫu: Phần thô, Hoàn thiện hoặc Điện nước. Bấm lại mẫu đã có thì không tạo trùng.</li>
          <li>Thêm mục, thêm dòng, sửa nội dung, đơn vị, khối lượng, đơn giá, rồi <b>Lưu</b>. Xóa một mục thì xóa luôn các dòng trong mục đó.</li>
          <li>Ảnh thực địa của công trình nằm cạnh bảng. <b>Xuất Excel</b> tải file của bản đang mở.</li>
        </ol>
        <h3>Báo cáo</h3>
        <p>Xem lại việc đã ghi và ảnh theo ngày. Không phải chỗ nhập số mới. Số và việc nhập ở Ngày công trường.</p>
        <ol>
          <li>Bấm <b>Báo cáo</b> của công trình đang mở.</li>
          <li>Mỗi ngày là việc đã ghi và vấn đề. Cột ảnh là hiện trạng lúc mở dự án và ảnh báo cáo.</li>
          <li>Bấm <b>Xuất Excel</b> để tải báo cáo và danh sách ảnh.</li>
        </ol>
      </article>

      <article id="kho" className="guide-section">
        <h2>16. Kho và báo giá mua</h2>
        <p>Kho ghi hàng vào và hàng ra. Tồn tăng khi ghi phiếu nhập và giảm khi ghi phiếu xuất. Không gõ số tồn bằng tay. Báo giá mua là giá nhà cung cấp chào, không phải báo giá gửi khách.</p>
        <ol>
          <li>Tab <b>Địa điểm và hàng</b>: thêm kho và mặt hàng.</li>
          <li><b>Nhà cung cấp</b>: thêm tên, ngành hàng, mã số thuế. Nhập giá chào và định mức cho phép. Giá chào không làm hàng trong kho tăng.</li>
          <li>Tab <b>Phiếu kho</b>: Nhập hàng, Xuất bàn giao, Chuyển kho, hoặc Nhập trả. Bấm <b>Ghi phiếu</b>. Nhập trả lưu nháp, bấm <b>Ghi sổ</b> mới cộng tồn.</li>
          <li>Tab <b>Tồn</b> xem số còn. Tab <b>Sổ phiếu</b> xem phiếu gần đây.</li>
          <li><b>Báo giá mua</b>: tạo báo giá, bấm <b>Gửi so sánh</b>, chấm điểm rồi <b>Chọn</b> hoặc ghi lý do rồi <b>Loại</b>. Chọn một báo giá không tự nhập hàng vào kho.</li>
        </ol>
      </article>

      <article id="van-thu" className="guide-section">
        <h2>17. Hồ sơ và tìm kiếm</h2>
        <p>Hồ sơ lưu ảnh và PDF theo công trình. Tìm kiếm mở công trình hoặc hồ sơ khi nhớ một vài chữ. Công văn đang ẩn khỏi menu.</p>
        <ol>
          <li><b>Hồ sơ</b>: chọn công trình, hạng mục, loại ảnh hoặc PDF, ngày và tiêu đề. Bấm <b>Chụp ảnh</b> hoặc <b>Ảnh hoặc PDF trong máy</b>, rồi <b>Lưu hồ sơ</b>. Ảnh được thu nhỏ. PDF giữ nguyên.</li>
          <li><b>Tìm kiếm</b>: gõ ít nhất 2 chữ. Công trình và hồ sơ bấm được để mở. Không thấy kết quả nghĩa là chưa có mục trùng chữ vừa gõ.</li>
        </ol>
      </article>

      <article id="tien" className="guide-section">
        <h2>18. Thanh toán và sổ quỹ</h2>
        <p>Hai mục này ở nhóm Quản lý, chỉ người có ô Kế toán thấy. Thanh toán gom số đã được chứng nhận thành hồ sơ trả tiền. Sổ quỹ ghi thu, chi và tồn. Không chi quá tồn.</p>
        <ol>
          <li><b>Thanh toán</b> chỉ nhận phiếu nghiệm thu đã được chứng nhận và phát sinh đã duyệt. Phiếu thực hiện và phiếu bị từ chối không vào đây.</li>
          <li>Ghi tạm ứng đã nhận. Chọn công trình, kỳ, giữ lại và thu hồi tạm ứng. Chọn dòng, bấm <b>Lập hồ sơ</b>, rồi <b>Trình</b> và <b>Xác nhận</b>. Hồ sơ đã xác nhận không hủy. Bấm <b>Tải Excel</b> để mang hồ sơ ra file.</li>
          <li><b>Sổ quỹ</b>: mỗi công trình một quỹ. Quỹ văn phòng chỉ admin. Khi chưa có phiếu, nhập tồn đầu và bấm <b>Lưu tồn đầu</b>. Phiếu thu, phiếu chi, tạm ứng hoặc hoàn ứng bấm <b>Ghi sổ</b>. Chi quá số đang có thì sổ không nhận. Phiếu đã ghi không xóa. Chuyển quỹ ghi một phiếu chi và một phiếu thu.</li>
        </ol>
      </article>

      <article id="nguoi-dung" className="guide-section">
        <h2>19. Người dùng và tài khoản</h2>
        <p>Người dùng là chỗ cấp tài khoản và chọn công trình được vào. Tài khoản là chỗ người đang đăng nhập đổi ảnh, họ tên và mật khẩu của chính mình. Không tự đổi quyền ở Tài khoản.</p>
        <ol>
          <li>Bấm <b>Thêm người</b>. Điền họ tên, email, mật khẩu ít nhất 6 ký tự. Đưa email và mật khẩu cho người được cấp.</li>
          <li>Tích đúng ô. Mỗi ô ghi mở được gì. Ô Admin hệ thống chỉ admin tích. Không tự tích cho mình. Không sửa admin nếu mình không phải admin.</li>
          <li>Ở <b>Công trình được vào</b>, chọn Không vào, Được vào, Phụ trách hiện trường hoặc Phụ trách sổ. Bấm <b>Lưu</b>.</li>
          <li>Sửa: bấm dòng người đó, đổi rồi lưu. Ô mật khẩu để trống nếu giữ mật khẩu cũ.</li>
          <li>Xóa tài khoản chỉ admin. Không xóa chính tài khoản đang đăng nhập.</li>
          <li>Trong <b>Tài khoản</b>, đổi ảnh đại diện, họ tên hiển thị và mật khẩu, rồi lưu.</li>
        </ol>
      </article>

      <article id="thu-tu" className="guide-section">
        <h2>20. Thứ tự làm việc</h2>
        <p>Một công trình đi từ ghi hiện trường đến chốt tiền. Bước nào chưa cần thì bỏ qua. Ví dụ đã có hạng mục thì vào thẳng Ngày công trường.</p>
        <ol>
          <li>Có khách và người trong Kho dữ liệu. Cấp tài khoản, tích ô, cho vào công trình.</li>
          <li>Cần khảo sát trước: Giao thực địa, kỹ sư gửi, quản lý chuyển báo giá, người có ô báo giá chốt. Khách nhận thì triển khai. Khách không nhận thì hủy kèm lý do.</li>
          <li>Đã rõ việc: Mở công trình mới bằng Tạo chi tiết dự án, gán kỹ sư quản lý và nhân công, thêm hạng mục kèm ảnh, bấm Bắt đầu chạy.</li>
          <li>Trong sổ: hạng mục, khối lượng kế hoạch, ngày kế hoạch. Admin lập dự toán hoặc báo giá nếu cần chốt giá.</li>
          <li>Kho: nhà cung cấp, địa điểm, mặt hàng, phiếu nhập khi hàng về.</li>
          <li>Ngoài công trường: mở Ngày công trường. Tích việc, gõ số nếu có, bật người có mặt, bấm Lưu ngày.</li>
          <li>Người có ô Kiểm soát xác nhận số. Nghiệm thu đủ cấp thì kế toán lập thanh toán và ghi sổ quỹ.</li>
        </ol>
      </article>

      <article id="gap-loi" className="guide-section">
        <h2>21. Khi gặp vướng</h2>
        <ol>
          <li><b>Sai email hoặc mật khẩu.</b> Gõ lại. Quên thì admin đặt mật khẩu mới trong Người dùng.</li>
          <li><b>Bấm nút mà chưa thấy gì.</b> Dòng hiện <b>Đã nhận</b> rồi <b>Đang xử lý…</b>. Đợi đến <b>Đã xử lý</b>. Trên điện thoại, dòng này nằm phía trên thanh tab.</li>
          <li><b>Đang tải rất lâu.</b> Tải lại trang. Nhật ký mất mạng vẫn nằm trên máy và gửi khi có mạng. Ảnh lớn được thu nhỏ nên lần sau mở nhanh hơn.</li>
          <li><b>Chưa có dự án</b> ở Công trình. Phân công công trình và để trạng thái đang thi công.</li>
          <li><b>Cửa mờ, chữ Chưa được phân quyền.</b> Thiếu ô. Phụ trách công trình không thay ô Kiểm soát, Quản lý, Báo giá hay Kế toán.</li>
          <li><b>Không thấy tab Dự toán, Báo giá hoặc Báo cáo.</b> Ba tab này chỉ admin thấy.</li>
          <li><b>Không xác nhận được số.</b> Cần ô Kiểm soát và được vào đúng công trình. Việc này không nằm ở Điều hành đội.</li>
          <li><b>Chưa có hạng mục</b> khi lưu ngày. Người quản lý thêm ở sổ, tab Hạng mục, hoặc thêm ngay cuối Ngày công trường.</li>
          <li><b>GPS bắt buộc.</b> Bấm Lấy GPS và cho trình duyệt dùng vị trí.</li>
          <li><b>Ảnh chưa xong.</b> Đợi hết đang nhận hoặc đang lưu. Ảnh lỗi thì xóa và chọn lại.</li>
          <li><b>Tồn kho lệch.</b> Xem sổ phiếu. Sửa bằng một phiếu mới, không gõ đè số tồn.</li>
        </ol>
      </article>
      </div>
    </div>
  );
}
