const SECTIONS = [
  ["bat-dau", "1. Bắt đầu"],
  ["man-hinh", "2. Cách đọc màn hình"],
  ["vai-tro", "3. Tài khoản và quyền"],
  ["hien-truong", "4. Hiện trường"],
  ["khao-sat", "4b. Thực địa và báo giá gói"],
  ["nhat-ky", "5. Nhật ký"],
  ["khoi-luong", "6. Phiếu khối lượng"],
  ["duyet", "7. Duyệt phiếu"],
  ["tim", "8. Tìm kiếm"],
  ["cong-trinh", "9. Công trình"],
  ["tien-do", "Tiến độ"],
  ["thanh-toan", "Thanh toán"],
  ["so-quy", "Sổ quỹ"],
  ["cong-van", "Công văn"],
  ["du-toan", "10. Dự toán"],
  ["goi-viec", "11. Gói việc"],
  ["giao-thau", "12. Giao thầu"],
  ["phat-sinh", "13. Phát sinh"],
  ["ncc", "14. Nhà cung cấp"],
  ["kho", "15. Kho"],
  ["ho-so", "16. Hồ sơ"],
  ["dieu-hanh", "17. Điều hành"],
  ["bao-gia", "18. Báo giá"],
  ["kiem-toan", "19. Kiểm toán"],
  ["nguoi-dung", "20. Người dùng"],
  ["thu-tu", "21. Thứ tự làm việc"],
  ["gap-loi", "22. Khi gặp vướng"],
] as const;

export function UserGuide() {
  return (
    <div className="guide">
      <p className="max-w-3xl text-base leading-7 text-slate-700">
        Đây là sổ hướng dẫn dùng H2Q FastCons. Đọc mục 1, 2 và 3 trước. Sau đó mở đúng mục của việc đang làm. Tên nút trong bài trùng với chữ trên màn hình. Không thấy một mục nghĩa là ô chức năng đó chưa được tích.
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
        <h2>1. Bắt đầu</h2>
        <p>Admin cấp email và mật khẩu. Bạn mở trang đăng nhập, gõ đúng email, gõ mật khẩu, rồi bấm <b>Đăng nhập</b>.</p>
        <ol>
          <li>Ô Email nhận đúng địa chỉ được cấp, ví dụ ten@congty.com.</li>
          <li>Ô Mật khẩu là mật khẩu tạm. Mật khẩu mới khi tạo tài khoản cần ít nhất 6 ký tự.</li>
          <li>Nút hiện <b>Đang đăng nhập…</b> khi máy đang kiểm tra. Đợi nút chạy xong.</li>
          <li>Vào được thì màn hình mở trang Công trình, hoặc mở lại đúng trang bạn vừa bấm trước khi bị đưa ra.</li>
        </ol>
        <aside>
          <p>Sai email hoặc mật khẩu: dòng đỏ hiện <b>Sai email hoặc mật khẩu.</b> Gõ lại. Không tự tạo tài khoản trên màn hình này.</p>
          <p>Muốn thoát: máy tính bấm <b>Đăng xuất</b> ở cuối menu trái. Điện thoại bấm nút cửa ra ở góc phải phía trên.</p>
        </aside>
      </article>

      <article id="man-hinh" className="guide-section">
        <h2>2. Cách đọc màn hình</h2>
        <p>Máy tính có cột menu bên trái. Bấm tên nhóm để mở hoặc khép danh sách bên trong. Điện thoại có hàng nút dưới cùng.</p>
        <ol>
          <li>
            Nhóm <b>Thi công</b> có Công trình và Thực địa.
          </li>
          <li>
            Nhóm <b>Kiểm soát</b> có Chờ duyệt và Điều hành.
          </li>
          <li>
            Nhóm <b>Quản lý</b> có Sổ công trình, Kho và Văn thư. Trong sổ công trình có dự toán, tiến độ, báo cáo, phát sinh, giao thầu và gói việc. Kho gồm phiếu kho, nhà cung cấp và báo giá mua. Văn thư gồm công văn, hồ sơ và tìm kiếm.
          </li>
          <li>
            Nhóm <b>Kế toán</b> có Thanh toán và Sổ quỹ. Nhóm <b>Nhân sự</b> có Người dùng. Hướng dẫn ai cũng thấy. Kiểm toán chỉ admin.
          </li>
          <li>
            Mỗi người chỉ thấy nhóm mình được tích. Admin tích các ô trong Người dùng: thi công, kiểm soát, quản lý, báo giá cho khách, kế toán, nhân sự.
          </li>
        </ol>
        <p>Nhiều sổ có tab nằm ngang. Ví dụ kho có tab Địa điểm và hàng, Phiếu kho, Tồn, Sổ phiếu. Bấm tên tab để đổi phần đang xem.</p>
        <aside>
          <p>Điện thoại có nút dưới cùng cho phần mình được tích, và nút Mục khác. Không có ô thì không có nút đó.</p>
          <p>Mũi tên ở đầu trang đưa về trang trước.</p>
        </aside>
      </article>

      <article id="vai-tro" className="guide-section">
        <h2>3. Tài khoản và quyền</h2>
        <p>Quyền là các ô được tích trong Người dùng. Admin có mọi ô. Người khác chỉ làm đúng ô được tích, và chỉ trên công trình được vào.</p>
        <ol>
          <li><b>Thi công</b> ghi nhật ký, phiếu khối lượng và khảo sát khi được giao. Không duyệt, không thấy đơn giá.</li>
          <li><b>Kiểm soát</b> duyệt phiếu và điều hành đội, thiết bị. Chỉ trên công trình được vào.</li>
          <li><b>Quản lý</b> mở sổ công trình, kho, văn thư, và quyết định gói khảo sát. <b>Báo giá cho khách</b> là ô riêng để thấy đơn giá.</li>
          <li><b>Kế toán</b> lập thanh toán và sổ quỹ công trình. Quỹ văn phòng chỉ admin.</li>
          <li><b>Nhân sự</b> tạo tài khoản thường và tích ô cho người khác. Không sửa admin, không tự tích cho mình, không xóa tài khoản.</li>
        </ol>
        <p>Mục <b>Công trình được vào</b> chỉ chọn công trình: Không vào, Được vào, Phụ trách hiện trường, hoặc Phụ trách sổ. Các lựa chọn này chỉ nói người đó có mặt trên công trình nào. Phụ trách không thay ô Kiểm soát và không mở đơn giá.</p>
        <p>Ô <b>Admin hệ thống</b> nằm riêng phía trên các ô chức năng. Chỉ admin đang đăng nhập mới tích được ô này. Admin thấy mọi nhóm, kể cả Kiểm toán, và là người duy nhất ghi quỹ văn phòng và xóa tài khoản.</p>
        <aside>
          <p>Không thấy một mục trên menu nghĩa là ô đó chưa được tích. Nhờ admin hoặc nhân sự mở Người dùng.</p>
        </aside>
      </article>

      <article id="hien-truong" className="guide-section">
        <h2>4. Hiện trường</h2>
        <p>Trong nhóm <b>Thi công</b>, bấm <b>Công trình</b>. Trang liệt kê công trình đang thi công mà bạn được vào.</p>
        <ol>
          <li>Đợi hết chữ <b>Đang tải…</b>. Cột bên phải là tên công trình, xếp dọc. Trên điện thoại, cột tên nằm phía trên.</li>
          <li>Bấm một tên. Phần còn lại hiện các cửa của công trình đó. Nhật ký, phiếu hiện trường và tiến độ mở khi có ô Thi công. Dự toán, báo cáo và tiền nếu chưa được phân quyền thì mờ và không bấm được.</li>
          <li>Bấm <b>Làm mới</b> khi cần lấy lại số mới nhất.</li>
          <li>Dòng <b>Đang nối</b> nghĩa là phiếu chờ duyệt có thể tự cập nhật. Dòng <b>Chưa nối kênh cập nhật</b> thì bấm Làm mới khi cần.</li>
        </ol>
        <aside>
          <p>Thẻ trống với câu <b>Chưa có dự án</b>: tài khoản chưa được cho vào công trình đang mở. Admin hoặc nhân sự chọn công trình trong mục Người dùng, và công trình phải đang thi công. Tạo công trình mới nằm ở nhóm Quản lý, mục Sổ công trình.</p>
        </aside>
      </article>

      <article id="nhat-ky" className="guide-section">
        <h2>5. Nhật ký</h2>
        <p>Nhật ký ghi việc trong một ngày. Số lượng trên nhật ký chỉ để đọc. Muốn số vào sổ sản lượng thì dùng phiếu Khối lượng, chọn Thực hiện.</p>
        <ol>
          <li>Ở trang Công trình, chọn tên công trình ở cột bên phải, bấm <b>Nhật ký</b>.</li>
          <li>Chọn <b>Ngày</b>. Mặc định là hôm nay.</li>
          <li>Chọn Thời tiết: Nắng, Mưa, Mưa nhỏ, Âm u.</li>
          <li>Chọn Hiện trường và An toàn: Tốt, Trung bình, hoặc Kém.</li>
          <li>Viết <b>Công việc trong ngày</b>: hạng mục đang làm, vị trí, việc vướng.</li>
          <li>Chọn <b>Hạng mục</b>. Để <b>Cả công trường</b> nếu việc phủ nhiều hạng mục.</li>
          <li>Điền khối lượng ước tính trong ngày nếu có. Có thể để trống.</li>
          <li>Điền số người ở ô Nhân công. Ghi máy và số ca ở ô Máy thi công.</li>
          <li>Nếu có ý kiến giám sát hoặc chủ đầu tư, điền <b>Chỉ dẫn</b>. Nếu có sự cố, điền <b>Sự cố</b> và <b>Cách xử lý</b>. Ngày không có thì để trống.</li>
          <li>Bấm <b>Lấy GPS</b> nếu cần gắn vị trí. Khi đã có, màn hình hiện kinh độ và vĩ độ.</li>
          <li>Thêm ảnh ở khung <b>Chụp ảnh / Tải ảnh lên</b>. Ảnh được thu nhỏ ngay khi chọn. Đợi hết chữ Đang lưu… rồi mới gửi.</li>
          <li>Bấm <b>Gửi nhật ký</b>. Thành công thì có dòng xác nhận. Cùng ngày, cùng hạng mục sẽ được cập nhật, không tạo thêm một bản trùng.</li>
        </ol>
        <aside>
          <p>Mất mạng lúc bấm gửi: nhật ký nằm trên máy. Khi có mạng trở lại, máy tự gửi. Ảnh cần được lưu xong trước khi gửi. Ảnh đang lỗi thì xóa ảnh đó hoặc chọn lại.</p>
          <p>Nếu công trình có vùng làm việc và bạn đứng ngoài vùng, màn hình báo trước. Có chỗ vẫn cho gửi và gắn cờ ngoài vùng. Có chỗ chặn, khi đó chưa gửi được cho đến khi đứng trong vùng hoặc văn phòng nới quy định.</p>
        </aside>
      </article>

      <article id="khoi-luong" className="guide-section">
        <h2>6. Phiếu khối lượng</h2>
        <p>Phiếu ghi số đã làm hoặc số nghiệm thu theo một dòng công việc. Số này, sau khi được duyệt, mới vào sổ chính thức.</p>
        <ol>
          <li>Ở trang Công trình, chọn tên công trình ở cột bên phải, bấm <b>Phiếu hiện trường</b>.</li>
          <li>Chọn loại phiếu. <b>Thực hiện</b> ghi phần đã làm. Sau khi duyệt, số vào cột Thực hiện. <b>Nghiệm thu</b> nhận phần đã làm. Sau khi duyệt đủ cấp, số vào cột Nghiệm thu.</li>
          <li>Mục <b>1. Hạng mục WBS</b>: chọn đúng hạng mục. Chưa có hạng mục thì nhờ người có ô Quản lý thêm trong Sổ công trình, tab Hạng mục.</li>
          <li>Nếu hạng mục có nhiều dòng định mức, chọn đúng dòng ở <b>Dòng BOQ / định mức</b>. Bảng phía dưới cho biết định mức của dòng đó.</li>
          <li>Mục <b>2. Khối lượng</b>: gõ số theo đơn vị đang hiện, ví dụ m3 hoặc m2. Số âm là điều chỉnh giảm trên cột đang chọn.</li>
          <li>Ô <b>Lệnh thi công</b> để trống khi công trình chỉ có một lệnh.</li>
          <li>Viết ghi chú: vị trí, điều kiện hiện trường. Khi số vượt mức và quy định bắt buộc ghi chú, dòng chữ đỏ hiện <b>bắt buộc vì vượt mức</b>.</li>
          <li>Mục <b>3. GPS hiện trường</b>: bấm <b>Lấy GPS</b>. Nếu dòng chữ nói GPS bắt buộc, phải có toạ độ rồi mới gửi được.</li>
          <li>Chụp ảnh. Nếu màn hình nói cần ít nhất một số ảnh, đủ số đó và đợi ảnh lưu xong.</li>
          <li>Bấm <b>Gửi sản lượng</b> hoặc <b>Gửi nghiệm thu</b>, đúng với loại đang chọn. Nút hiện <b>Đang lưu…</b> khi đang ghi.</li>
        </ol>
        <aside>
          <p>Phiếu được lưu trên máy trước, rồi chuyển lên sổ. Khi văn phòng bật tự đưa vào hàng chờ, phiếu vừa gửi xuất hiện ở mục Duyệt.</p>
        </aside>
      </article>

      <article id="duyet" className="guide-section">
        <h2>7. Duyệt phiếu</h2>
        <p>Mục <b>Chờ duyệt</b> là hàng phiếu đang chờ. Người duyệt xem ngày, người gửi, hạng mục, ảnh, và cờ vượt mức hoặc ngoài vùng nếu có.</p>
        <ol>
          <li>Mở <b>Chờ duyệt</b>. Mỗi phiếu một thẻ.</li>
          <li>Đọc dòng công trình, khối lượng, cấp duyệt, hạng mục và lệnh thi công.</li>
          <li>Bấm ảnh để xem lớn.</li>
          <li>Đồng ý: bấm <b>Duyệt</b>, rồi bấm <b>Xác nhận</b> lần nữa. Phiếu nghiệm thu ở bước cuối phải ghi địa điểm, chọn có cho làm tiếp hay không, và yêu cầu sửa nếu có.</li>
          <li>Trả lại: bấm <b>Từ chối</b>. Viết lý do vào ô <b>Lý do từ chối</b>. Bấm <b>Gửi từ chối</b>. Ô lý do trống thì phiếu chưa bị từ chối. Bấm <b>Huỷ</b> nếu muốn đóng ô lý do.</li>
        </ol>
        <p>Một cấp duyệt thì phiếu xong sau một lần xác nhận. Nhiều cấp thì thẻ ghi dạng Cấp 1/2 và ghi vai trò cần duyệt tiếp.</p>
        <aside>
          <p>Phiếu Thực hiện sau khi duyệt vào cột Thực hiện. Phiếu Nghiệm thu sau khi duyệt đủ cấp vào cột Nghiệm thu. Người hiện trường sửa phiếu bị trả lại rồi gửi lại.</p>
        </aside>
      </article>

      <article id="tim" className="guide-section">
        <h2>8. Tìm kiếm</h2>
        <p>Ô tìm nằm ở <b>Văn thư</b>, mục <b>Tìm kiếm</b>. Gõ ít nhất 2 chữ. Kết quả hiện ngay khi đang gõ.</p>
        <ol>
          <li>Gõ tên hoặc mã: công trình, vật tư, nhà cung cấp, thiết bị, nhân sự, hồ sơ, hàng kho.</li>
          <li>Công trình bấm được để mở trang chi tiết công trình đó.</li>
          <li>Hồ sơ bấm được để mở tệp.</li>
          <li>Dòng <b>Không thấy kết quả</b> nghĩa là chưa có mục trùng chữ vừa gõ.</li>
        </ol>
      </article>

      <article id="cong-trinh" className="guide-section">
        <h2>9. Công trình</h2>
        <p>Nhóm <b>Quản lý</b>, mục <b>Sổ công trình</b>, là nơi tạo công trình, chia hạng mục và nhập khối lượng kế hoạch. Trang mở ra có tiêu đề Quản lý công trình. Khối lượng kế hoạch nhân đơn giá ra thành tiền. Số đã làm lấy từ phiếu đã duyệt.</p>
        <h3>Tạo công trình</h3>
        <ol>
          <li>Điền mã, ví dụ CT-02. Mã nên ngắn, không trùng công trình khác.</li>
          <li>Điền tên công trình, chủ đầu tư, đơn vị thi công.</li>
          <li>Chọn ngày ở ô Bắt đầu và ô Kết thúc nếu đã có.</li>
          <li>Chọn trạng thái: Đang thi công, Tạm dừng, hoặc Hoàn thành. Muốn thấy trên trang Công trình thì để Đang thi công.</li>
          <li>Bấm <b>Tạo công trình</b>. Công trình mới nằm trong danh sách. Bấm vào dòng đó để vào trang chi tiết.</li>
        </ol>
        <h3>Hạng mục</h3>
        <ol>
          <li>Trong trang công trình, mở tab <b>Hạng mục</b>.</li>
          <li>Điền mã HM, ví dụ HM-01, và tên hạng mục, ví dụ Móng.</li>
          <li>Bấm <b>Thêm hạng mục</b>. Sửa một dòng đã có thì bấm <b>Sửa</b>, đổi chữ, rồi bấm <b>Lưu hạng mục</b>. Bấm <b>Xóa</b> khi bỏ hạng mục đó.</li>
        </ol>
        <h3>Khối lượng kế hoạch</h3>
        <ol>
          <li>Mở tab <b>Khối lượng</b>.</li>
          <li>Chọn hạng mục. Điền mã việc, tên công việc, đơn vị, khối lượng kế hoạch và đơn giá.</li>
          <li>Bấm <b>Thêm công việc</b>. Đây là số hợp đồng hoặc số dự kiến, chưa phải số đã thi công.</li>
          <li>Sửa một dòng: bấm <b>Sửa</b>, đổi số, bấm <b>Lưu công việc</b>.</li>
          <li>Đổi chủ đầu tư hoặc đơn vị thi công trên đầu trang, rồi bấm <b>Lưu công trình</b>.</li>
        </ol>
      </article>

      <article id="tien-do" className="guide-section">
        <h2>Tiến độ</h2>
        <p>Trong <b>Sổ công trình</b>, bấm <b>Tiến độ</b>. Mỗi hạng mục có ngày bắt đầu và ngày kết thúc kế hoạch, cùng ngày thực tế.</p>
        <ol>
          <li>Chọn công trình.</li>
          <li>Nhập ngày. Hạng mục trễ phải ghi <b>Lý do trễ</b>. Có thể ghi biện pháp khắc phục. Bấm <b>Lưu tiến độ</b>.</li>
          <li>Hạng mục quá ngày kết thúc mà chưa có ngày làm xong thì nhãn <b>Trễ</b>.</li>
          <li>Chưa nhập ngày kết thúc thì nhãn <b>Chưa lập kế hoạch</b>. Không gọi hạng mục đó là trễ.</li>
        </ol>
      </article>

      <article id="thanh-toan" className="guide-section">
        <h2>Thanh toán</h2>
        <p>Mở nhóm <b>Kế toán</b>, bấm <b>Thanh toán</b>. Hồ sơ chỉ nhận phiếu nghiệm thu đã chấp nhận trên biên bản, và phát sinh đã duyệt. Phiếu bị từ chối hoặc phiếu thực hiện không vào đây. Người không có ô Kế toán không thấy mục này.</p>
        <ol>
          <li>Ghi số tạm ứng đã nhận và ngày nhận. Phần còn lại hiện trên màn hình.</li>
          <li>Chọn công trình, kỳ, <b>Giữ lại %</b> và số <b>Thu hồi tạm ứng</b> không vượt phần còn lại.</li>
          <li>Chọn các dòng được phép. Bấm <b>Lập hồ sơ</b>.</li>
          <li>Bấm <b>Trình</b>, rồi <b>Xác nhận</b>. Hồ sơ nháp có thể <b>Hủy nháp</b> để trả khối lượng về danh sách. Hồ sơ đã trình có thể <b>Trả lại</b> kèm lý do. Hồ sơ đã xác nhận không hủy.</li>
          <li>Chọn thầu phụ thì phần giữ lại lấy theo hợp đồng, không gõ tay. Bấm <b>Tải Excel</b> để mang hồ sơ ra file.</li>
          <li>Trong nhóm Quản lý, mở Sổ công trình rồi bấm <b>Báo cáo</b> để xem kế hoạch, thực hiện đã duyệt, nghiệm thu, số hạng mục trễ và tiền đã xác nhận. Báo cáo không thay hồ sơ thanh toán.</li>
        </ol>
      </article>

      <article id="so-quy" className="guide-section">
        <h2>Sổ quỹ</h2>
        <p>Mở <b>Sổ quỹ</b>. Mỗi công trình một quỹ. Quỹ văn phòng chỉ admin thấy.</p>
        <ol>
          <li>Khi chưa có phiếu, nhập <b>Tồn đầu</b> và ngày, rồi bấm <b>Lưu tồn đầu</b>.</li>
          <li>Chọn phiếu thu, phiếu chi, tạm ứng hoặc hoàn ứng. Nhập người nộp hoặc người nhận, số tiền, ngày ghi sổ, ngày chứng từ và diễn giải. Bấm <b>Ghi sổ</b>.</li>
          <li>Chi hoặc tạm ứng quá số đang có thì sổ không nhận. Hoàn ứng không vượt tạm ứng còn lại của đúng người đó. Phiếu đã ghi không xóa.</li>
          <li>Muốn chuyển tiền sang quỹ khác, chọn quỹ nhận, số tiền và bấm <b>Chuyển quỹ</b>. Sổ ghi một phiếu chi ở quỹ đi và một phiếu thu ở quỹ đến.</li>
        </ol>
      </article>

      <article id="cong-van" className="guide-section">
        <h2>Công văn</h2>
        <p>Mở <b>Văn thư</b>. Có sổ văn bản đến và sổ văn bản đi. Số trong một năm không trùng.</p>
        <ol>
          <li>Chọn đến hoặc đi, chọn năm.</li>
          <li>Điền trích yếu và các ô bắt buộc. Văn bản đến có thể ghi hạn xử lý và người xử lý. Văn bản đi nhập ký hiệu, sổ tự cấp số thành dạng 15/H2Q-CV.</li>
          <li>Bấm <b>Vào sổ</b>. Số đã cấp không đổi. Văn bản đến quá hạn mà chưa xong sẽ hiện Quá hạn xử lý. Xong việc thì bấm <b>Đánh dấu đã xong</b>.</li>
        </ol>
      </article>

      <article id="du-toan" className="guide-section">
        <h2>10. Dự toán</h2>
        <p>Một công trình có thể có nhiều lần dự toán. Thành tiền là khối lượng kế hoạch nhân đơn giá của các đầu việc được gán vào lần đó.</p>
        <ol>
          <li>Trong Sổ công trình, bấm <b>Dự toán</b>. Người có ô Quản lý tạo và trình. Người không có ô này không vào được trang.</li>
          <li>Chọn công trình. Điền mã DT, tên dự toán, lần sửa. Lần sửa là số, ví dụ 1 rồi 2.</li>
          <li>Bấm <b>Tạo dự toán</b>.</li>
          <li>Ở cột Gán đầu việc, mở danh sách và chọn một dòng khối lượng. Chọn xong là dòng đó được gán vào lần dự toán.</li>
          <li>Gán đầu việc khi bản còn nháp hoặc đã trình. Bản chưa có đầu việc thì không trình được.</li>
          <li>Bấm <b>Trình</b>, rồi <b>Duyệt</b>. Không duyệt thẳng từ nháp. Khi duyệt, lần đã duyệt trước của cùng công trình chuyển thành đã thay thế. Bản đã duyệt không gán thêm.</li>
        </ol>
      </article>

      <article id="goi-viec" className="guide-section">
        <h2>11. Gói việc</h2>
        <p>Gói việc gom một nhóm đầu việc để giao đội hoặc giao thầu. Gói có mã, tên và ngân sách.</p>
        <ol>
          <li>Trong Sổ công trình, bấm <b>Gói việc</b>. Chọn công trình, điền mã gói, tên gói, ngân sách.</li>
          <li>Bấm <b>Tạo gói</b>.</li>
          <li>Chọn các dòng khối lượng cần nằm trong gói, bấm <b>Gắn vào gói</b>.</li>
        </ol>
        <aside>
          <p>Gói việc là cách nhóm việc. Tiền giao cho đội ghi ở mục Điều hành. Tiền đó đứng riêng, không đổi số tồn kho và không đổi khối lượng hợp đồng.</p>
        </aside>
      </article>

      <article id="giao-thau" className="guide-section">
        <h2>12. Giao thầu</h2>
        <p>Hợp đồng giao thầu có bảng khối lượng và tỷ lệ giữ lại. Giá trị hợp đồng là tổng các dòng. Số giữ lại được trừ trước khi ra số được thanh toán theo hợp đồng. Số này chưa phải hóa đơn.</p>
        <ol>
          <li>Trong Sổ công trình, bấm <b>Giao thầu</b>.</li>
          <li>Khung <b>Thầu phụ</b>: điền tên, mã số thuế, điện thoại. Bấm <b>Thêm thầu phụ</b>. Làm bước này trước khi tạo hợp đồng.</li>
          <li>Khung <b>Hợp đồng giao thầu</b>: chọn công trình và thầu phụ.</li>
          <li>Điền số hợp đồng, tên hợp đồng, phần trăm giữ lại. Mặc định gợi ý 5.</li>
          <li>Điền một dòng khối lượng: nội dung, đơn vị, khối lượng, đơn giá.</li>
          <li>Bấm <b>Tạo hợp đồng</b>. Hợp đồng ở Nháp, chưa dùng để thanh toán.</li>
          <li>Khi đã có khối lượng và tỷ lệ giữ lại từ 0 đến 100, bấm <b>Kích hoạt</b>. Hồ sơ thanh toán thầu phụ chỉ hiện hợp đồng đang thực hiện.</li>
          <li>Xong việc thì bấm <b>Kết thúc</b>. Hợp đồng đã kết thúc không lập hồ sơ mới và không quay lại nháp.</li>
        </ol>
      </article>

      <article id="phat-sinh" className="guide-section">
        <h2>13. Phát sinh</h2>
        <p>Phát sinh ghi phần việc hoặc chi phí ngoài phạm vi đã chốt. Số tiền là giá trị thay đổi. Số này chưa tự cộng vào dự toán.</p>
        <ol>
          <li>Trong Sổ công trình, bấm <b>Phát sinh</b>.</li>
          <li>Chọn công trình. Điền mã PS, tên phát sinh, lý do và giá trị. Thiếu lý do thì không ghi được.</li>
          <li>Bấm <b>Ghi phát sinh</b>. Bản ở Nháp.</li>
          <li>Bấm <b>Trình</b>. Bản đã trình mới <b>Duyệt</b> hoặc <b>Từ chối</b>. Từ chối phải ghi lý do. Chỉ bản đã duyệt vào hồ sơ thanh toán.</li>
        </ol>
      </article>

      <article id="ncc" className="guide-section">
        <h2>14. Nhà cung cấp</h2>
        <p>Sổ này ghi danh bạ nhà cung cấp, giá chào và định mức vật tư được phép dùng theo hạng mục. Giá chào dùng để so. Giá chào không làm hàng trong kho tăng lên.</p>
        <ol>
          <li>Trong Kho, bấm <b>Nhà cung cấp</b>, tab <b>Nhập</b>.</li>
          <li>Khung nhà cung cấp: tên, ngành hàng, mã số thuế, điện thoại. Bấm <b>Thêm nhà cung cấp</b>.</li>
          <li>Khung giá nguyên liệu: chọn nhà cung cấp, tên nguyên liệu, đơn vị, đơn giá và ngày hiệu lực. Bấm <b>Nhập giá</b>.</li>
          <li>Khung định mức cho phép: chọn công trình, hạng mục, vật tư và số lượng được phép. Bấm <b>Ghi định mức</b>.</li>
          <li>Tab <b>Bảng số</b> xem bảng giá và bảng định mức đã ghi.</li>
        </ol>
      </article>

      <article id="kho" className="guide-section">
        <h2>15. Kho</h2>
        <p>Tồn kho tăng khi ghi phiếu nhập và giảm khi ghi phiếu xuất. Không gõ số tồn bằng tay.</p>
        <h3>Chuẩn bị</h3>
        <ol>
          <li>Mở <b>Kho</b>, tab <b>Địa điểm và hàng</b>.</li>
          <li>Thêm địa điểm: mã, ví dụ KHO-1, tên kho, loại Kho cơ sở hoặc Kho công trường, ghi chú nếu cần. Bấm <b>Thêm địa điểm</b>.</li>
          <li>Thêm hàng: mã hàng, tên hàng, đơn vị, loại Vật liệu hoặc Công cụ. Bấm <b>Thêm mặt hàng</b>.</li>
          <li>Nhà cung cấp dùng khi nhập hàng phải có sẵn ở mục Nhà cung cấp.</li>
        </ol>
        <h3>Phiếu kho</h3>
        <ol>
          <li>Mở tab <b>Phiếu kho</b>.</li>
          <li>
            <b>Nhập hàng</b>: chọn địa điểm nguồn, ngày, nhà cung cấp. Mỗi dòng chọn mặt hàng, số lượng và đơn giá nhập. Bấm <b>Thêm dòng</b> nếu có nhiều mặt hàng. Bấm <b>Ghi phiếu</b>.
          </li>
          <li>
            <b>Xuất bàn giao</b>: chọn kho xuất, công trình nhận, hạng mục, nhân sự nhận hoặc gõ họ tên người nhận. Đơn giá vốn lấy theo tồn, không gõ lại. Bấm <b>Ghi phiếu</b>.
          </li>
          <li>
            <b>Chuyển kho</b>: chọn kho nguồn và kho đích, mặt hàng, số lượng. Bấm <b>Ghi phiếu</b>.
          </li>
          <li>
            <b>Nhập trả</b>: hàng trả về kho, chọn công trình. Phiếu lưu nháp. Bấm <b>Ghi sổ</b> để cộng tồn, hoặc <b>Hủy nháp</b> nếu ghi nhầm.
          </li>
          <li>Tab <b>Tồn</b> xem số còn theo từng địa điểm. Tab <b>Sổ phiếu</b> xem các phiếu gần đây.</li>
        </ol>
      </article>

      <article id="ho-so" className="guide-section">
        <h2>16. Hồ sơ</h2>
        <p>Mục <b>Hồ sơ</b> lưu ảnh và tệp theo công trình, hạng mục và ngày. Ảnh được thu nhỏ trước khi lưu.</p>
        <ol>
          <li>Tab <b>Tải hồ sơ</b>: chọn công trình và hạng mục.</li>
          <li>Có thể gắn nhân sự trong ảnh, vật tư trong ảnh, thiết bị trong ảnh. Để trống nếu ảnh không gắn một người hay một món cụ thể.</li>
          <li>Chọn loại: Tiến độ hạng mục, Ảnh công trình, Ảnh vật liệu, Ảnh công nhân, Hóa đơn, hoặc Tệp khác.</li>
          <li>Chọn ngày chụp hoặc ngày chứng từ.</li>
          <li>Điền tiêu đề, ví dụ ảnh đổ bê tông sáng, và ghi chú nếu cần.</li>
          <li>Bấm <b>Chụp ảnh</b> để mở camera, hoặc <b>Ảnh hoặc PDF trong máy</b> để chọn tệp có sẵn. Dòng chữ hiện tên tệp vừa chọn. Bấm <b>Lưu hồ sơ</b>.</li>
          <li>Ảnh được thu nhỏ trước khi lưu. PDF giữ nguyên.</li>
          <li>Tab <b>Ảnh theo ngày</b>: bấm ảnh để xem lớn. Ghi chú và loại hồ sơ hiện cạnh ảnh. Tệp PDF bấm để mở.</li>
        </ol>
      </article>

      <article id="dieu-hanh" className="guide-section">
        <h2>17. Điều hành</h2>
        <p>Mục <b>Điều hành</b> có bốn tab: Vai trò, Đội và việc, Máy và người, Có mặt.</p>
        <h3>Vai trò</h3>
        <p>Tab này xem vai trò của từng người trên từng công trình. Muốn đổi người được vào công trình nào, admin sửa ở mục Người dùng.</p>
        <h3>Đội và việc</h3>
        <ol>
          <li>Tạo đội trước: điền tên đội, đội trưởng, điện thoại. Bấm <b>Thêm đội</b>.</li>
          <li>Phần giao gói nhỏ: chọn công trình, đội, hạng mục, gói việc nếu có. Điền việc giao, ví dụ đổ bê tông móng, và chi phí giao cho đội.</li>
          <li>Bấm <b>Giao việc</b>. Bảng Chi phí đã giao liệt kê số tiền đã giao cho đội.</li>
        </ol>
        <h3>Máy và người</h3>
        <ol>
          <li>Thêm thiết bị: mã, tên máy, loại, công trình đang gắn nếu có, tình trạng Sẵn sàng, Đang dùng hoặc Bảo dưỡng. Bấm <b>Thêm thiết bị</b>.</li>
          <li>Thêm nhân sự: họ tên, việc làm, điện thoại, đội, tài khoản đăng nhập nếu người này có tài khoản. Bấm <b>Thêm nhân sự</b>. Ảnh nhân sự được thu nhỏ trước khi lưu.</li>
        </ol>
        <h3>Có mặt</h3>
        <ol>
          <li>Chọn ngày, công trình, hạng mục, đội và nhân sự.</li>
          <li>Chọn Có mặt, Nửa ngày hoặc Vắng.</li>
          <li>Bấm <b>Ghi có mặt</b>.</li>
        </ol>
      </article>

      <article id="khao-sat" className="guide-section">
        <h2>Kiểm tra thực địa và báo giá theo gói</h2>
        <p>Nhóm <b>Thi công</b>, mục <b>Thực địa</b>, là danh sách gói trước khi có công trình. Mỗi gói có hai cửa của cùng một mã: <b>Kiểm tra thực địa</b> và <b>Báo giá của gói</b>. Cửa báo giá chỉ người có ô Báo giá cho khách, hoặc admin, mới thấy. Báo giá mua của nhà cung cấp nằm trong Kho và là sổ khác.</p>
        <h3>Mở gói</h3>
        <ol>
          <li>Người có ô Quản lý bấm <b>Mở gói</b>.</li>
          <li>Điền tên gói, khách hàng và địa chỉ hiện trường.</li>
          <li>Chọn kỹ sư được giao kiểm tra. Bấm <b>Tạo gói</b>. Màn kiểm tra của gói vừa tạo mở ra. Mã gói dạng KS-00001 đi theo đến khi triển khai hoặc dừng.</li>
        </ol>
        <h3>Ghi hiện trường</h3>
        <ol>
          <li>Thêm khu vực, ví dụ Móng, Tầng 1, Mái. Tên khu vực trong một gói không trùng. Đổi tên thì sửa ô rồi bấm <b>Lưu tên</b>.</li>
          <li>Màn hình chia hai phần. Bên trái là danh sách vấn đề. Bấm một vấn đề thì bên phải xổ báo cáo: mô tả, ảnh và ghi chú. Trên điện thoại, danh sách nằm trên, báo cáo nằm dưới.</li>
          <li>Ảnh được thu nhỏ trên điện thoại, rồi thu nhỏ lần nữa khi lưu. File gốc không được giữ, để sổ mở nhanh.</li>
          <li>Bấm một ảnh để xem lớn. Trên máy tính, ảnh nằm bên trái và ghi chú nằm bên phải. Trên điện thoại, ghi chú nằm dưới ảnh. Dùng nút trước, sau hoặc phím mũi tên để chuyển ảnh. Bấm dấu đóng hoặc phím Esc để thoát.</li>
          <li>Ảnh sai, khi gói còn đang khảo sát, bấm <b>Xóa ảnh</b>.</li>
          <li>Dòng chữ đỏ nói khu vực nào chưa có vấn đề, hoặc vấn đề nào chưa có ảnh. Ghi <b>Cách thức triển khai chung</b>, bấm <b>Lưu cách triển khai</b>, rồi <b>Gửi kiểm tra</b>. Thiếu khu vực, khu vực trống, thiếu cách triển khai, hoặc vấn đề chưa có ảnh thì nút gửi chưa bấm được.</li>
        </ol>
        <h3>Báo giá, nhận việc hoặc dừng</h3>
        <ol>
          <li>Sau khi gửi, quản lý bấm <b>Chuyển gói này cho người báo giá</b>.</li>
          <li>Người có ô Báo giá cho khách bấm <b>Báo giá của gói</b>. Máy tính chia hai bên: bên trái là ảnh và ghi chú thực địa, bên phải là khung giá. Điện thoại hiện ảnh trước, khung giá phía dưới. Một vấn đề có thể bấm <b>Tách dòng</b> thành nhiều hạng mục, rồi thêm hoặc bỏ dòng. Người không có ô này không thấy cửa báo giá.</li>
          <li>Bấm <b>Đưa vấn đề kiểm tra vào khung giá</b>. Điền đơn vị, khối lượng và đơn giá. Bấm <b>Lưu khung giá</b>, rồi <b>Chốt báo giá</b>. Thiếu đơn vị hoặc đơn giá thì chưa chốt được. Sau khi chốt, khung giá chỉ xem và tải Excel, không sửa.</li>
          <li>Khách đồng ý: điền mã công trình, ngày bắt đầu, ngày kết thúc, chọn ít nhất một người theo dõi, bấm <b>Triển khai dự án</b>. Hạng mục mang tên khu vực và tên việc. Địa chỉ sang sổ công trình. Đơn giá không sang, nên người theo dõi không thấy giá.</li>
          <li>Đang lập giá mà cần dừng: ghi lý do, bấm <b>Dừng báo giá</b>. Khách không nhận sau khi đã chốt: ghi lý do, bấm <b>Hủy báo giá</b>. Không có lý do thì chưa dừng được.</li>
          <li>Chưa chuyển báo giá thì quản lý bấm <b>Kết luận không làm</b>. Đã chuyển sang báo giá thì dùng Dừng hoặc Hủy, không dùng nút này.</li>
          <li>Sau triển khai, người theo dõi ghi nhật ký mỗi ngày. Tiến độ, giao thầu, gói việc và điều hành nằm trong sổ công trình. Nghiệm thu xong mới lập thanh toán ở nhóm Kế toán, rồi ghi sổ quỹ.</li>
        </ol>
      </article>

      <article id="bao-gia" className="guide-section">
        <h2>18. Báo giá</h2>
        <p>Đây là báo giá mua của nhà cung cấp, mở từ cửa Kho, mục Báo giá mua. Báo giá cho khách nằm trong gói kiểm tra thực địa. Điểm đánh giá giúp so nhà cung cấp. Chọn một báo giá không tự nhập hàng vào kho.</p>
        <ol>
          <li>Trong Kho, bấm <b>Báo giá mua</b>. Chọn công trình và nhà cung cấp.</li>
          <li>Điền số báo giá, nội dung và giá trị. Bấm <b>Tạo báo giá</b>.</li>
          <li>Bấm <b>Gửi so sánh</b>. Khi đã gửi, chấm điểm từ 1 đến 5 rồi bấm <b>Chọn</b>, hoặc ghi lý do rồi bấm <b>Loại</b>. Không chọn thẳng từ nháp.</li>
          <li>Cột bên phải, Điểm nhà cung cấp, hiện điểm trung bình trên thang 5.</li>
        </ol>
      </article>

      <article id="kiem-toan" className="guide-section">
        <h2>19. Kiểm toán</h2>
        <p>Mục <b>Kiểm toán</b> chỉ admin xem. Mỗi lần thêm, sửa hoặc xóa công trình, dự toán, giao thầu, phát sinh, giá, vật tư và báo giá, sổ ghi một dòng.</p>
        <ol>
          <li>Cột Thời điểm là lúc việc xảy ra.</li>
          <li>Cột Việc là Thêm, Sửa hoặc Xóa.</li>
          <li>Cột Sổ cho biết sổ nào vừa đổi. Cột Nội dung tóm tắt việc đó.</li>
        </ol>
        <p>Sổ này để truy lại ai đã đổi số. Sổ này không dùng để sửa số. Muốn sửa thì về đúng mục gốc.</p>
      </article>

      <article id="nguoi-dung" className="guide-section">
        <h2>20. Người dùng</h2>
        <p>Admin và người có ô Nhân sự thấy mục <b>Người dùng</b>. Đây là chỗ tạo tài khoản, tích chức năng và chọn công trình được vào.</p>
        <ol>
          <li>Bấm <b>Thêm người</b>.</li>
          <li>Điền họ tên, email và mật khẩu. Mật khẩu ít nhất 6 ký tự. Đưa mật khẩu này cho người được cấp, cùng với email.</li>
          <li>Tích từng chức năng. Mỗi ô ghi rõ mở được gì và không làm được gì. Ô Admin hệ thống chỉ admin tích.</li>
          <li>Ở Công trình được vào, chọn Không vào, Được vào hoặc Phụ trách hiện trường.</li>
          <li>Bấm <b>Lưu</b>.</li>
          <li>Sửa người đã có: bấm vào dòng người đó. Đổi họ tên, email, các ô chức năng hoặc công trình được vào rồi bấm Lưu. Ô mật khẩu mới để trống nếu giữ mật khẩu cũ. Nhân sự không sửa được chính mình và không sửa được admin.</li>
          <li>Xóa: mở đúng người, bấm <b>Xóa tài khoản</b>, rồi xác nhận. Không xóa chính tài khoản đang đăng nhập. Bấm <b>Đóng</b> để thôi, không lưu thêm.</li>
        </ol>
        <aside>
          <p>Admin thấy mọi phần. Người khác chỉ thấy ô được tích, và chỉ vào công trình được phân công. Xóa tài khoản chỉ admin.</p>
        </aside>
      </article>

      <article id="thu-tu" className="guide-section">
        <h2>21. Thứ tự làm việc</h2>
        <p>Khảo sát trước, nhận việc sau. Bỏ bước nào thì bước sau thiếu dữ liệu để chọn.</p>
        <ol>
          <li>Khảo sát theo khu vực, chụp ảnh và ghi cách triển khai. Quản lý chuyển cho người báo giá. Chốt giá. Khách nhận thì triển khai. Khách không nhận thì hủy kèm lý do.</li>
          <li>Admin tạo tài khoản và giao công trình.</li>
          <li>Tạo công trình, rồi thêm hạng mục, rồi nhập khối lượng kế hoạch.</li>
          <li>Tạo dự toán và gán đầu việc nếu cần chốt lần dự toán.</li>
          <li>Tạo gói việc nếu muốn giao theo gói.</li>
          <li>Thêm nhà cung cấp và giá chào. Thêm địa điểm kho và mặt hàng. Nhập hàng khi hàng về.</li>
          <li>Thêm đội, thiết bị, nhân sự. Giao việc cho đội.</li>
          <li>Ngoài công trường: mỗi ngày gửi nhật ký. Khi có số đã làm, gửi phiếu Thực hiện. Khi nghiệm thu, gửi phiếu Nghiệm thu.</li>
          <li>Người có ô Kiểm soát, và được vào công trình đó, duyệt phiếu.</li>
          <li>Xuất kho khi bàn giao vật tư ra công trình. Lưu ảnh vào Hồ sơ.</li>
          <li>Ghi phát sinh và hợp đồng giao thầu khi phát sinh việc ngoài phạm vi hoặc thuê thầu phụ.</li>
        </ol>
      </article>

      <article id="gap-loi" className="guide-section">
        <h2>22. Khi gặp vướng</h2>
        <ol>
          <li>
            <b>Sai email hoặc mật khẩu.</b> Gõ lại email được cấp. Nhờ admin đặt mật khẩu mới trong mục Người dùng nếu quên.
          </li>
          <li>
            <b>Đang tải rất lâu.</b> Đợi hết vòng xoay. Nếu hơn một lúc vẫn đứng im, bấm Làm mới hoặc tải lại trang. Mạng yếu vẫn gửi được nhật ký: máy giữ bản trên điện thoại và gửi khi có mạng.
          </li>
          <li>
            <b>Chưa có dự án</b> ở trang Công trình. Nhờ admin phân công đúng công trình và để công trình ở trạng thái đang thi công.
          </li>
          <li>
            <b>Chưa có hạng mục</b> khi gửi phiếu. Văn phòng thêm hạng mục trong tab Hạng mục của công trình đó.
          </li>
          <li>
            <b>GPS bắt buộc.</b> Bấm Lấy GPS và cho trình duyệt dùng vị trí. Đứng ngoài vùng thì làm theo câu báo trên phiếu.
          </li>
          <li>
            <b>Ảnh chưa xong.</b> Đợi hết Đang lưu… Ảnh lỗi thì xóa và chọn lại, rồi mới bấm gửi.
          </li>
          <li>
            <b>Không thấy menu.</b> Ô chức năng đó chưa được tích. Admin hoặc nhân sự mở Người dùng và tích đúng ô. Phân công công trình không thay ô Kiểm soát hay ô Báo giá.
          </li>
          <li>
            <b>Tồn kho lệch.</b> Xem tab Sổ phiếu. Tồn ra từ phiếu nhập, xuất và chuyển. Sửa bằng một phiếu mới, không gõ đè số tồn.
          </li>
        </ol>
      </article>
    </div>
  );
}
