const SECTIONS = [
  ["bat-dau", "1. Bắt đầu"],
  ["man-hinh", "2. Cách đọc màn hình"],
  ["vai-tro", "3. Tài khoản và quyền"],
  ["hien-truong", "4. Hiện trường"],
  ["nhat-ky", "5. Nhật ký"],
  ["khoi-luong", "6. Phiếu khối lượng"],
  ["duyet", "7. Duyệt phiếu"],
  ["tim", "8. Tìm"],
  ["cong-trinh", "9. Công trình"],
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
        Đây là sổ hướng dẫn dùng H2Q FastCons. Đọc mục 1 và mục 2 trước. Sau đó mở đúng mục của việc đang làm. Tên nút trong bài trùng với chữ trên màn hình.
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
          <li>Vào được thì màn hình mở trang Hiện trường, hoặc mở lại đúng trang bạn vừa bấm trước khi bị đưa ra.</li>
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
            Nhóm <b>Hiện trường</b> có Công trình và Duyệt. Công trình là danh sách đang thi công. Duyệt là hàng phiếu chờ.
          </li>
          <li>
            Nhóm <b>Văn phòng</b> có Quản lý CT, Dự toán, Điều hành, Gói việc, Giao thầu, Phát sinh, NCC, Kho, Hồ sơ, Tìm, Báo giá và Kiểm toán.
          </li>
          <li>
            Nhóm <b>Hệ thống</b> có Người dùng và Hướng dẫn.
          </li>
        </ol>
        <p>Trên các trang văn phòng có một hàng nút tròn phía trên để nhảy sang sổ cạnh bên.</p>
        <p>Nhiều sổ có tab nằm ngang. Ví dụ kho có tab Địa điểm và hàng, Phiếu kho, Tồn, Sổ phiếu. Bấm tên tab để đổi phần đang xem.</p>
        <aside>
          <p>Điện thoại đưa năm nút xuống đáy: Hiện trường, Quản lý, Gói việc, Duyệt, User. Các sổ còn lại nằm trong menu máy tính.</p>
          <p>Mũi tên ở đầu trang đưa về trang trước.</p>
        </aside>
      </article>

      <article id="vai-tro" className="guide-section">
        <h2>3. Tài khoản và quyền</h2>
        <p>Mỗi người có một vai trò hệ thống và có thể được giao vào từng công trình.</p>
        <ol>
          <li>
            <b>Kỹ sư</b> ghi nhật ký và phiếu khối lượng trên công trình được giao. Kỹ sư thấy các công trình đó, không thấy toàn bộ công ty.
          </li>
          <li>
            <b>Chỉ huy</b> làm việc của kỹ sư, và được duyệt phiếu của công trình mình được giao với vai trò Chỉ huy.
          </li>
          <li>
            <b>Admin</b> thấy mọi công trình, tạo tài khoản, sửa sổ văn phòng, xem kiểm toán.
          </li>
        </ol>
        <p>Khi admin thêm người, mục <b>Phân công công trình</b> chọn từng công trình: Không giao, Kỹ sư, Chỉ huy, hoặc Phụ trách. Chỉ huy ở đây là người được duyệt phiếu của công trình đó.</p>
        <aside>
          <p>Không thấy một mục trên menu nghĩa là tài khoản chưa được giao việc đó. Nhờ admin mở Người dùng và sửa phân công.</p>
        </aside>
      </article>

      <article id="hien-truong" className="guide-section">
        <h2>4. Hiện trường</h2>
        <p>Trong nhóm Hiện trường, bấm <b>Công trình</b>. Trang tên Hiện trường liệt kê công trình đang thi công mà bạn được giao.</p>
        <ol>
          <li>Đợi hết chữ <b>Đang tải…</b>. Danh sách hiện từng thẻ công trình.</li>
          <li>Mỗi thẻ có hai cửa: <b>Nhật ký</b> và <b>Khối lượng</b>.</li>
          <li>Bấm <b>Làm mới</b> khi cần lấy lại số mới nhất.</li>
          <li>Dòng <b>Đang nối</b> nghĩa là phiếu chờ duyệt có thể tự cập nhật. Dòng <b>Chưa nối kênh cập nhật</b> thì bấm Làm mới khi cần.</li>
        </ol>
        <aside>
          <p>Thẻ trống với câu <b>Chưa có dự án</b>: tài khoản chưa được phân công công trình đang mở. Admin giao công trình trong mục Người dùng, và công trình phải đang thi công.</p>
        </aside>
      </article>

      <article id="nhat-ky" className="guide-section">
        <h2>5. Nhật ký</h2>
        <p>Nhật ký ghi việc trong một ngày. Số lượng trên nhật ký chỉ để đọc. Muốn số vào sổ sản lượng thì dùng phiếu Khối lượng, chọn Thực hiện.</p>
        <ol>
          <li>Ở trang Hiện trường, mở đúng công trình, bấm <b>Nhật ký</b>.</li>
          <li>Chọn <b>Ngày</b>. Mặc định là hôm nay.</li>
          <li>Chọn Thời tiết: Nắng, Mưa, Mưa nhỏ, Âm u.</li>
          <li>Chọn Hiện trường và An toàn: Tốt, Trung bình, hoặc Kém.</li>
          <li>Viết <b>Công việc trong ngày</b>: hạng mục đang làm, vị trí, việc vướng.</li>
          <li>Chọn <b>Hạng mục</b>. Để <b>Cả công trường</b> nếu việc phủ nhiều hạng mục.</li>
          <li>Điền khối lượng ước tính trong ngày nếu có. Có thể để trống.</li>
          <li>Điền số người ở ô Nhân công. Ghi máy và số ca ở ô Máy thi công.</li>
          <li>Bấm <b>Lấy GPS</b> nếu cần gắn vị trí. Khi đã có, màn hình hiện kinh độ và vĩ độ.</li>
          <li>Thêm ảnh ở khung <b>Chụp ảnh / Tải ảnh lên</b>. Đợi hết chữ Đang lưu… rồi mới gửi.</li>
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
          <li>Ở trang Hiện trường, mở công trình, bấm <b>Khối lượng</b>.</li>
          <li>Chọn loại phiếu. <b>Thực hiện</b> ghi phần đã làm. Sau khi duyệt, số vào cột Thực hiện. <b>Nghiệm thu</b> nhận phần đã làm. Sau khi duyệt đủ cấp, số vào cột Nghiệm thu.</li>
          <li>Mục <b>1. Hạng mục WBS</b>: chọn đúng hạng mục. Chưa có hạng mục thì nhờ văn phòng thêm ở trang Công trình.</li>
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
        <p>Mục <b>Duyệt</b> là hàng phiếu đang chờ. Người duyệt xem ngày, người gửi, hạng mục, ảnh, và cờ vượt mức hoặc ngoài vùng nếu có.</p>
        <ol>
          <li>Mở <b>Duyệt</b>. Mỗi phiếu một thẻ.</li>
          <li>Đọc dòng công trình, khối lượng, cấp duyệt, hạng mục và lệnh thi công.</li>
          <li>Bấm ảnh để xem lớn.</li>
          <li>Đồng ý: bấm <b>Duyệt</b>, rồi bấm <b>Xác nhận</b> lần nữa.</li>
          <li>Trả lại: bấm <b>Từ chối</b>. Viết lý do vào ô <b>Lý do từ chối</b>. Bấm <b>Gửi từ chối</b>. Ô lý do trống thì phiếu chưa bị từ chối. Bấm <b>Huỷ</b> nếu muốn đóng ô lý do.</li>
        </ol>
        <p>Một cấp duyệt thì phiếu xong sau một lần xác nhận. Nhiều cấp thì thẻ ghi dạng Cấp 1/2 và ghi vai trò cần duyệt tiếp.</p>
        <aside>
          <p>Phiếu Thực hiện sau khi duyệt vào cột Thực hiện. Phiếu Nghiệm thu sau khi duyệt đủ cấp vào cột Nghiệm thu. Người hiện trường sửa phiếu bị trả lại rồi gửi lại.</p>
        </aside>
      </article>

      <article id="tim" className="guide-section">
        <h2>8. Tìm</h2>
        <p>Ô tìm nằm ở mục <b>Tìm</b> trong nhóm Văn phòng. Gõ ít nhất 2 chữ. Kết quả hiện ngay khi đang gõ.</p>
        <ol>
          <li>Gõ tên hoặc mã: công trình, vật tư, nhà cung cấp, thiết bị, nhân sự, hồ sơ, hàng kho.</li>
          <li>Công trình bấm được để mở trang chi tiết công trình đó.</li>
          <li>Hồ sơ bấm được để mở tệp.</li>
          <li>Dòng <b>Không thấy kết quả</b> nghĩa là chưa có mục trùng chữ vừa gõ.</li>
        </ol>
      </article>

      <article id="cong-trinh" className="guide-section">
        <h2>9. Công trình</h2>
        <p>Mục <b>Quản lý CT</b> là nơi tạo công trình, chia hạng mục và nhập khối lượng kế hoạch. Khối lượng kế hoạch nhân đơn giá ra thành tiền. Số đã làm lấy từ phiếu đã duyệt.</p>
        <h3>Tạo công trình</h3>
        <ol>
          <li>Điền mã, ví dụ CT-02. Mã nên ngắn, không trùng công trình khác.</li>
          <li>Điền tên công trình, chủ đầu tư, đơn vị thi công.</li>
          <li>Chọn ngày ở ô Bắt đầu và ô Kết thúc nếu đã có.</li>
          <li>Chọn trạng thái: Đang thi công, Tạm dừng, hoặc Hoàn thành. Muốn thấy trên trang Hiện trường thì để Đang thi công.</li>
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

      <article id="du-toan" className="guide-section">
        <h2>10. Dự toán</h2>
        <p>Một công trình có thể có nhiều lần dự toán. Thành tiền là khối lượng kế hoạch nhân đơn giá của các đầu việc được gán vào lần đó.</p>
        <ol>
          <li>Mở <b>Dự toán</b>. Admin thấy form tạo. Người khác xem bảng.</li>
          <li>Chọn công trình. Điền mã DT, tên dự toán, lần sửa. Lần sửa là số, ví dụ 1 rồi 2.</li>
          <li>Bấm <b>Tạo dự toán</b>.</li>
          <li>Ở cột Gán đầu việc, mở danh sách và chọn một dòng khối lượng. Chọn xong là dòng đó được gán vào lần dự toán.</li>
          <li>Bản nháp bấm <b>Trình</b> khi đưa lên. Bấm <b>Duyệt</b> khi chốt. Khi duyệt một lần, lần đã duyệt trước chuyển thành thay thế.</li>
        </ol>
      </article>

      <article id="goi-viec" className="guide-section">
        <h2>11. Gói việc</h2>
        <p>Gói việc gom một nhóm đầu việc để giao đội hoặc giao thầu. Gói có mã, tên và ngân sách.</p>
        <ol>
          <li>Mở <b>Gói việc</b>. Chọn công trình, điền mã gói, tên gói, ngân sách.</li>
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
          <li>Mở <b>Giao thầu</b>.</li>
          <li>Khung <b>Thầu phụ</b>: điền tên, mã số thuế, điện thoại. Bấm <b>Thêm thầu phụ</b>. Làm bước này trước khi tạo hợp đồng.</li>
          <li>Khung <b>Hợp đồng giao thầu</b>: chọn công trình và thầu phụ.</li>
          <li>Điền số hợp đồng, tên hợp đồng, phần trăm giữ lại. Mặc định gợi ý 5.</li>
          <li>Điền một dòng khối lượng: nội dung, đơn vị, khối lượng, đơn giá.</li>
          <li>Bấm <b>Tạo hợp đồng</b>. Bảng phía dưới hiện giá trị, tiền giữ lại và số được thanh toán theo hợp đồng.</li>
        </ol>
      </article>

      <article id="phat-sinh" className="guide-section">
        <h2>13. Phát sinh</h2>
        <p>Phát sinh ghi phần việc hoặc chi phí ngoài phạm vi đã chốt. Số tiền là giá trị thay đổi. Số này chưa tự cộng vào dự toán.</p>
        <ol>
          <li>Mở <b>Phát sinh</b>.</li>
          <li>Chọn công trình. Điền mã PS, tên phát sinh, lý do và giá trị.</li>
          <li>Bấm <b>Ghi phát sinh</b>.</li>
          <li>Theo dõi cột trạng thái: Nháp, Trình, Duyệt, hoặc Từ chối. Admin chuyển trạng thái trên từng dòng khi hồ sơ đủ.</li>
        </ol>
      </article>

      <article id="ncc" className="guide-section">
        <h2>14. Nhà cung cấp</h2>
        <p>Sổ này ghi danh bạ nhà cung cấp, giá chào và định mức vật tư được phép dùng theo hạng mục. Giá chào dùng để so. Giá chào không làm hàng trong kho tăng lên.</p>
        <ol>
          <li>Mở <b>NCC</b>, tab <b>Nhập</b>.</li>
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
          <li>Chọn file ảnh hoặc PDF. Bấm <b>Lưu hồ sơ</b>.</li>
          <li>Tab <b>Ảnh theo ngày</b> xem lại. Bấm ảnh hoặc tệp để mở.</li>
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

      <article id="bao-gia" className="guide-section">
        <h2>18. Báo giá</h2>
        <p>Báo giá gắn với một công trình và một nhà cung cấp. Điểm đánh giá giúp so nhà cung cấp. Chọn một báo giá không tự nhập hàng vào kho.</p>
        <ol>
          <li>Mở <b>Báo giá</b>. Chọn công trình và nhà cung cấp.</li>
          <li>Điền số báo giá, nội dung và giá trị. Bấm <b>Tạo báo giá</b>.</li>
          <li>Admin chấm điểm từ 1 đến 5, rồi bấm <b>Chọn</b> hoặc <b>Loại</b>.</li>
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
        <p>Chỉ admin thấy mục <b>Người dùng</b>. Đây là chỗ tạo tài khoản, đổi vai trò và giao công trình.</p>
        <ol>
          <li>Bấm <b>Thêm người</b>.</li>
          <li>Điền họ tên, email và mật khẩu. Mật khẩu ít nhất 6 ký tự. Đưa mật khẩu này cho người được cấp, cùng với email.</li>
          <li>Chọn vai trò hệ thống: Kỹ sư, Chỉ huy hoặc Admin.</li>
          <li>Ở Phân công công trình, với từng công trình chọn Không giao, Kỹ sư, Chỉ huy hoặc Phụ trách.</li>
          <li>Bấm <b>Lưu</b>.</li>
          <li>Sửa người đã có: bấm vào dòng người đó. Đổi họ tên, email, vai trò hoặc phân công rồi bấm Lưu. Ô mật khẩu mới để trống nếu giữ mật khẩu cũ.</li>
          <li>Xóa: mở đúng người, bấm <b>Xóa tài khoản</b>, rồi xác nhận. Không xóa chính tài khoản đang đăng nhập. Bấm <b>Đóng</b> để thôi, không lưu thêm.</li>
        </ol>
        <aside>
          <p>Admin thấy mọi công trình. Kỹ sư và chỉ huy chỉ vào công trình được phân công. Chỉ huy duyệt phiếu của công trình đó.</p>
        </aside>
      </article>

      <article id="thu-tu" className="guide-section">
        <h2>21. Thứ tự làm việc</h2>
        <p>Làm từ trên xuống khi mở một công trình mới. Bỏ bước nào thì bước sau thiếu danh sách để chọn.</p>
        <ol>
          <li>Admin tạo tài khoản và giao công trình.</li>
          <li>Tạo công trình, rồi thêm hạng mục, rồi nhập khối lượng kế hoạch.</li>
          <li>Tạo dự toán và gán đầu việc nếu cần chốt lần dự toán.</li>
          <li>Tạo gói việc nếu muốn giao theo gói.</li>
          <li>Thêm nhà cung cấp và giá chào. Thêm địa điểm kho và mặt hàng. Nhập hàng khi hàng về.</li>
          <li>Thêm đội, thiết bị, nhân sự. Giao việc cho đội.</li>
          <li>Ngoài công trường: mỗi ngày gửi nhật ký. Khi có số đã làm, gửi phiếu Thực hiện. Khi nghiệm thu, gửi phiếu Nghiệm thu.</li>
          <li>Chỉ huy hoặc admin duyệt phiếu.</li>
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
            <b>Chưa có dự án</b> ở Hiện trường. Nhờ admin phân công đúng công trình và để công trình ở trạng thái đang thi công.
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
            <b>Không thấy menu.</b> Tài khoản chưa có quyền mục đó. Admin sửa ở Người dùng.
          </li>
          <li>
            <b>Tồn kho lệch.</b> Xem tab Sổ phiếu. Tồn ra từ phiếu nhập, xuất và chuyển. Sửa bằng một phiếu mới, không gõ đè số tồn.
          </li>
        </ol>
      </article>
    </div>
  );
}
