const SECTIONS = [
  ["bat-dau", "1. Vào hệ thống"],
  ["menu", "2. Menu"],
  ["duong-di", "3. Một công trình đi thế nào"],
  ["chon", "4. Chọn khách và công trình"],
  ["ngay", "5. Báo cáo ngày"],
  ["chot", "6. Chốt số"],
  ["gio", "7. Chấm công"],
  ["mo", "8. Mở công trình"],
  ["so", "9. Thông tin, tài liệu, báo cáo tổng"],
  ["kho", "10. Kho"],
  ["tien", "11. Tiền"],
  ["nguoi", "12. Người dùng"],
  ["ket", "13. Khi bị kẹt"],
] as const;

function Path({ steps }: { steps: string[] }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2" role="img" aria-label={steps.join(". Rồi ")}>
      {steps.map((step, index) => (
        <span key={step} className="flex items-center gap-2">
          <span className="rounded-xl bg-[#FFF7ED] px-3 py-2 text-sm font-semibold text-[#9A3412]">{index + 1}. {step}</span>
          {index < steps.length - 1 ? <span aria-hidden className="text-slate-400">→</span> : null}
        </span>
      ))}
    </div>
  );
}

function CustomerTree() {
  return (
    <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 text-sm" role="img" aria-label="Tên khách hàng in hoa. Công trình của khách đó thụt vào bên dưới.">
      <p className="font-black tracking-wide text-orange-950 uppercase">Công ty An</p>
      <div className="ml-6 space-y-1 border-l-4 border-orange-400 pl-3">
        <p>Nhà xưởng Bình Dương · Đang chạy</p>
        <p>Văn phòng Quận 1 · Đã xong</p>
      </div>
      <p className="font-black tracking-wide text-sky-950 uppercase">Công ty Bình</p>
      <div className="ml-6 border-l-4 border-sky-400 pl-3">
        <p>Kho Long An · Đang chạy</p>
      </div>
    </div>
  );
}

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
          Chữ in đậm là đúng chữ trên nút. Không thấy một mục nghĩa là việc đó chưa được giao cho tài khoản này.
        </p>

        <article id="bat-dau" className="guide-section">
          <h2>1. Vào hệ thống</h2>
          <p>Tài khoản do superadmin hoặc nhân sự cấp. Màn đăng nhập không có nút tự tạo tài khoản.</p>
          <ol>
            <li>Gõ email và mật khẩu. Bấm <b>Đăng nhập</b>. Đợi đến khi vào được.</li>
            <li>Chưa đăng nhập vẫn đọc được <b>Đọc quy định nhà máy</b> ngay dưới nút đăng nhập.</li>
            <li>Sai thì có dòng đỏ. Gõ lại. Quên mật khẩu thì nhờ người cấp tài khoản đặt lại.</li>
            <li>Máy tính: cuối menu trái có <b>Đăng xuất</b>. Điện thoại: nút cửa ra ở góc phải, phía trên.</li>
            <li>Điện thoại có thể ghim trang ra màn hình chính để lần sau mở như một ứng dụng.</li>
          </ol>
        </article>

        <article id="menu" className="guide-section">
          <h2>2. Menu</h2>
          <p>Máy tính: đưa chuột vào chữ <b>Menu</b> ở mép trái. <b>Ghim menu</b> giữ menu đứng yên. <b>Thu menu</b> trả chỗ cho màn làm việc. Dưới logo là câu Honesty · Hardwork · Quality. Mục đầu menu là <b>Quy định nhà máy</b>, ai cũng mở được.</p>
          <p>Điện thoại có hàng nút dưới: <b>Ngày</b>, <b>Tổng</b>, <b>Quản lý</b>, <b>Tài khoản</b>, và <b>Thêm</b>. <b>Thêm</b> mở các mục còn lại.</p>
          <ol>
            <li><b>Thi công</b>: Báo cáo ngày, Thực địa, Quản lý công trình, Sổ công trình, Tiến độ, Chấm công, Hồ sơ vào cổng. Kỹ sư chỉ thấy công trình được giao. Hạng mục và nhật ký chỉ mở sau khi công trình đã chạy. Hồ sơ vào cổng dành cho admin hiện trường, nhân sự và quản lý.</li>
            <li><b>Quản lý</b>: Kho dữ liệu, Kho, Nhà cung cấp và Báo giá mua.</li>
            <li><b>Kế toán</b>: Sổ kế toán và Tiền. Trong Sổ kế toán có Ghi sổ, Xem sổ và Báo cáo. Kiểm soát nằm cuối Báo cáo, chỉ kế toán trưởng và superadmin. Trong Tiền có Sổ quỹ, Thanh toán và Tính lương tháng.</li>
            <li><b>Nhân sự</b>: Người dùng, Điều hành đội, Hồ Sơ Nhân Sự. Ô <b>Admin hiện trường và an toàn</b> mở Hồ sơ vào cổng, không mở lương.</li>
            <li><b>Chung</b>: Tài khoản và Hướng dẫn ai cũng thấy. Kiểm toán chỉ superadmin, để xem ai đã sửa số. Không sửa số ở đó.</li>
          </ol>
          <aside>
            <p>Cửa chưa được giao thì mờ, có chữ <b>Chưa được phân quyền</b>, và không bấm được.</p>
          </aside>
        </article>

        <article id="duong-di" className="guide-section">
          <h2>3. Một công trình đi thế nào</h2>
          <p>Bỏ bước nào chưa cần. Đã có hạng mục thì vào thẳng báo cáo ngày.</p>
          <Path steps={["Giao người", "Mở công trình", "Làm từng ngày", "Chốt số", "Trả tiền"]} />
          <ol>
            <li>Có khách và người trong Kho dữ liệu. Cấp tài khoản và chọn công trình được vào.</li>
            <li>Có ba lối bắt đầu: giao thực địa rồi báo giá; tạo chi tiết dự án rồi chạy; hoặc quản lý đã làm sẵn hạng mục và ngày thì bấm <b>Bắt đầu chạy</b> luôn, kể cả công trình đang thực địa.</li>
            <li>Mỗi ngày, kỹ sư bấm việc, ghi số nếu có, rồi <b>Lưu ngày</b>.</li>
            <li>Người được giao chốt số thì xác nhận. Số nghiệm thu đủ bước mới đưa sang thanh toán.</li>
            <li>Kế toán lập hồ sơ trả tiền và ghi sổ quỹ. Tiền không tự nhảy sang sổ kế toán.</li>
          </ol>
        </article>

        <article id="chon" className="guide-section">
          <h2>4. Chọn khách và công trình</h2>
          <p>Mép phải màn có chữ <b>Công trình</b> viết dọc. Đưa chuột vào, hoặc bấm chữ đó. Mỗi khách là một thư mục, tên in hoa đậm. Bấm tên khách thì công trình của khách đó sổ xuống, thụt vào.</p>
          <CustomerTree />
          <ol>
            <li>Trong thư mục, nhóm <b>Đang chạy</b> ở trên, nhóm <b>Đã xong</b> ở dưới. Công trình mới hơn đứng trước.</li>
            <li>Mỗi công trình có hai dòng: tên, rồi ngày và tình trạng.</li>
            <li>Ở Quản lý công trình cũng có ba cột: Khách hàng, Công trình, Tình trạng. Dưới tên công trình có ba nút: <b>Báo cáo ngày</b>, <b>Báo cáo tổng</b>, <b>Thông tin & Tài liệu</b>.</li>
            <li>Câu <b>Chưa có dự án</b> nghĩa là tài khoản chưa được cho vào công trình đang làm. Nhân sự chọn công trình trong Người dùng.</li>
          </ol>
        </article>

        <article id="ngay" className="guide-section">
          <h2>5. Báo cáo ngày</h2>
          <p>Đây là màn kỹ sư dùng mỗi ngày. Một lần lưu ghi việc, số nếu có, ảnh và người có mặt.</p>
          <ol>
            <li>Mở <b>Báo cáo ngày</b> trên menu, hoặc bấm nút <b>Ngày</b> ở điện thoại. Chỉ hiện công trình đã chạy.</li>
            <li>Với từng việc, bấm <b>Cần làm</b>, <b>Đang làm</b> hoặc <b>Đã xong</b>. Việc trễ phải có lý do thì mới lưu được.</li>
            <li>Có số đã làm thì gõ vào dòng đó. Muốn số dùng để trả tiền thì tích <b>Nghiệm thu</b>. Không gõ số thì chỉ lưu việc trong ngày.</li>
            <li>Ghi chú và ảnh gắn đúng việc. Ảnh và video được thu nhỏ trước khi lưu. Video dài quá 90 giây thì không nhận.</li>
            <li>Bật tên người có mặt. Bấm <b>Lưu ngày</b> và xác nhận. Nút hiện <b>Đang lưu…</b> thì đợi.</li>
          </ol>
          <aside>
            <p>Mất mạng lúc gửi: nhật ký nằm trên máy và tự gửi khi có mạng. Ảnh phải lưu xong trước. Màn hỏi vị trí thì bấm <b>Lấy GPS</b> và cho trình duyệt dùng vị trí.</p>
          </aside>
        </article>

        <article id="chot" className="guide-section">
          <h2>6. Chốt số</h2>
          <p>Số kỹ sư gõ chưa phải số đã chốt. Người được tích <b>Xác nhận số</b>, và được vào đúng công trình, mới chốt được. Mở từ ô Số chờ trên bảng điều khiển. Mục này không nằm trong menu.</p>
          <ol>
            <li>Không tích nghiệm thu: sau khi chốt, số vào cột đã làm, chưa dùng để trả tiền.</li>
            <li>Có tích nghiệm thu: chốt đủ bước thì số mới sang thanh toán.</li>
            <li>Đồng ý thì bấm <b>Duyệt</b>, rồi <b>Xác nhận</b>. Không đồng ý thì bấm <b>Từ chối</b>, viết lý do, rồi gửi. Ô lý do trống thì số chưa bị trả.</li>
          </ol>
        </article>

        <article id="gio" className="guide-section">
          <h2>7. Chấm công</h2>
          <p>Người công ty tự chấm trên điện thoại. Kỹ sư chấm công nhân mình quản lý. Không ghi việc trong ngày.</p>
          <ol>
            <li>Mở <b>Chấm công</b>, tab <b>Của tôi</b>. Chọn <b>Địa điểm làm việc</b>. Bấm nút lớn <b>Vào ca</b>, rồi <b>Tan ca</b>.</li>
            <li>Phải có vị trí mới chấm được. Lần đầu bấm <b>Cho phép vị trí</b>. Đã có phép thì máy tự lấy vị trí, nút đó chỉ hiện khi chưa có phép. Đăng nhập lại thì máy tự lấy vị trí, không hỏi lại. Chấm vào ca hoặc tan ca thành công thì máy phát câu cảm ơn. Chưa lấy được thì làm theo hướng dẫn trên màn rồi bấm <b>Thử lại</b>. Vẫn lỗi thì bấm <b>Gửi yêu cầu chấm bù</b>, kèm ảnh, để người duyệt công xử lý. Đã gửi lúc vào ca thì cuối ngày bấm <b>Báo giờ tan ca</b>. Superadmin xem lý do lỗi ở <b>Tổng kết tháng</b>.</li>
            <li>Làm thêm hôm nay: bấm <b>Đăng ký làm thêm hôm nay</b> ngay màn Chấm, ghi việc làm và giờ từ-đến. Người duyệt công chấp nhận thì giờ mới vào lương.</li>
            <li>Tab <b>Tháng của tôi</b>: bấm một ngày cũ. <b>Đăng ký làm thêm</b> hoặc <b>Yêu cầu sửa đổi</b>. Ô <b>Ảnh minh chứng</b> có khi xin sửa đổi, kể cả hôm nay, và khi xin làm thêm cho ngày trước hôm nay.</li>
            <li>Nếu quên chấm hoặc sai giờ, bấm ngày đó rồi <b>Yêu cầu sửa đổi</b>, ghi lý do và giờ đúng nếu biết.</li>
            <li>Tab <b>Công nhân</b>: chọn khách, rồi công trình. Bấm <b>Có mặt</b> hoặc <b>Vắng</b> trên dòng người.</li>
            <li>Người duyệt công mở <b>Tổng kết tháng</b>, xem một dòng một người, duyệt yêu cầu, tải Excel, rồi chốt tháng.</li>
          </ol>
          <h3>Xin nghỉ</h3>
          <ol>
            <li>Mở <b>Chấm công</b>, tab <b>Xin nghỉ</b>, bấm <b>Xin nghỉ</b>. Chọn từ ngày, đến ngày, lý do: phép năm, hiếu hỉ, ốm, không lương hoặc nghỉ bù. Nghỉ một ngày được chọn cả ngày, sáng hoặc chiều.</li>
            <li>Bấm <b>Gửi đơn nghỉ</b>. Đơn chờ duyệt. Còn chờ thì tự bấm <b>Hủy</b> được.</li>
            <li>Đơn đã nhận hiện trong <b>Tháng của tôi</b> và Tổng kết tháng. Phép năm và hiếu hỉ tính nghỉ có lương. Ốm và không lương không tính lương. Nghỉ bù gắn với Chủ nhật đã làm.</li>
          </ol>
          <h3>Ngày nghỉ (người duyệt công)</h3>
          <ol>
            <li>Tab <b>Ngày nghỉ</b> xem ai nghỉ hôm nay, tuần này, tuần sau.</li>
            <li>Mục <b>Chờ duyệt</b>: bấm <b>Nhận</b> hoặc <b>Không nhận</b> kèm lý do. Đơn nghỉ bù cần ghi Chủ nhật đã làm.</li>
            <li>Mục <b>Nhập hộ</b>: tìm tên, chọn ngày và lý do, bấm <b>Lưu đơn nghỉ</b>. Đơn nhập hộ được nhận ngay.</li>
            <li>Tháng đã chốt thì không gửi, sửa hay hủy đơn nghỉ trong tháng đó.</li>
          </ol>
        </article>

        <article id="mo" className="guide-section">
          <h2>8. Mở công trình</h2>
          <p>Người quản lý bấm <b>Mở công trình mới</b> trên màn Quản lý công trình. Có thể tải file kỹ thuật ngay lúc mở.</p>
          <h3>Đã rõ việc</h3>
          <ol>
            <li>Chọn <b>Tạo chi tiết dự án</b>. Điền mã, tên, khách, địa chỉ và hai ngày.</li>
            <li>Chọn kỹ sư phụ trách và nhân công. Thiếu khách hoặc người thì bấm <b>Tạo mới</b>.</li>
            <li>Thêm hạng mục và ảnh hiện trạng. Khi đã đủ, bấm <b>Bắt đầu chạy</b>.</li>
            <li><b>Tạm dừng</b> giữ việc và ngày, ngừng tính trễ. <b>Chạy lại</b> tiếp tục.</li>
          </ol>
          <h3>Cần đi xem trước</h3>
          <ol>
            <li>Chọn <b>Giao thực địa</b> và chọn kỹ sư đi. Công trình chưa chạy. Kỹ sư chỉ thấy gói thực địa, chưa thấy hạng mục và chưa thấy báo giá.</li>
            <li>Kỹ sư thêm khu vực, vấn đề và ảnh, rồi <b>Gửi kiểm tra</b>. Ảnh khảo sát chỉ nhận ảnh.</li>
            <li>Quản lý bấm <b>Chuyển gói này cho người báo giá</b>, hoặc <b>Kết luận không làm</b>.</li>
            <li>Người được báo giá mở <b>Thực địa</b>, bấm <b>Lập báo giá</b>. Bảng BOQ là chỗ gõ hạng mục, khối lượng và đơn giá. Bấm tên vấn đề dưới hạng mục để mở ảnh, ghi chú và tài liệu bên phải. Bấm <b>Lưu</b> rồi <b>Chốt</b>.</li>
            <li>Khách nhận thì bấm <b>Xác nhận làm</b>. Công trình đã mở lúc giao thực địa được dùng lại. Hạng mục, khối lượng và đơn giá lấy từ khung giá. Trên sổ, sửa khối lượng ngay trên bảng và vẫn mở được ảnh khảo sát. Quản lý bấm <b>Bắt đầu chạy</b> thì kỹ sư mới thấy hạng mục. Khách không nhận thì ghi lý do và hủy.</li>
          </ol>
          <h3>Quản lý đã làm sẵn việc triển khai</h3>
          <ol>
            <li>Dù công trình đang thực địa hay chờ xác nhận, nếu đã có hạng mục, ngày bắt đầu và ngày kết thúc thì quản lý bấm <b>Bắt đầu chạy</b>.</li>
            <li>Sau khi chạy, kỹ sư được giao mới vào báo cáo ngày và xem hạng mục. Đơn giá vẫn chỉ người có quyền báo giá mới thấy.</li>
          </ol>
          <aside>
            <p>Điều hành đội giữ đội, máy, người và hình thức nhận thầu. Chức danh ở đây là nhân công hoặc kỹ sư, để chấm công gọi đúng. Quyền mở màn hình tích ở Người dùng. Giờ ghi ở Chấm công. Số khối lượng chốt ở Xác nhận số. Lương ghi ở Hồ Sơ Nhân Sự.</p>
          </aside>
        </article>

        <article id="so" className="guide-section">
          <h2>9. Thông tin, tài liệu, báo cáo tổng</h2>
          <p>Ba cửa này nằm dưới tên công trình. Đổi cửa không đổi công trình đang mở.</p>
          <ol>
            <li><b>Báo cáo ngày</b> là cửa mặc định, dùng để khai ngày đang làm. <b>Các ngày trước</b> mở ngày cũ để đọc.</li>
            <li><b>Báo cáo tổng</b> để xem các ngày, việc đang làm và việc còn tồn. Bên phải là chỗ xuất file. Người quản lý chọn ngày rồi tải file, hoặc mở <b>Đóng công trình</b> rồi bấm <b>Kết thúc dự án</b> khi đã xong.</li>
            <li><b>Thông tin & Tài liệu</b> giữ thông tin công trình, hạng mục và file. File nhận ảnh, video, PDF và Excel. Ảnh và video được nén. Word và file loại khác không nhận.</li>
            <li>Bảng dự toán hoặc báo giá chỉ hiện với người được báo giá, hoặc superadmin.</li>
            <li>Ngày kế hoạch sửa ở đường <b>Tiến độ</b> khi đang mở sổ. Hiện trường không sửa ngày kế hoạch.</li>
            <li>Mở <b>Tiến độ</b>, chọn công trình, nhập ngày bắt đầu và ngày kết thúc. Đủ ngày thì mỗi hạng mục có một mũi tên theo đúng khoảng ngày. Mũi tên xanh dương là đúng hạn, xanh lá là xong, đỏ là trễ. Thiếu ngày thì dòng ghi <b>Chưa đủ ngày</b>. Bấm <b>Lưu tiến độ</b>. Bấm <b>Xuất PDF</b> để tải file khổ ngang.</li>
          </ol>
        </article>

        <article id="kho" className="guide-section">
          <h2>10. Kho</h2>
          <p>Tồn tăng khi ghi phiếu nhập và giảm khi ghi phiếu xuất. Không gõ số tồn bằng tay.</p>
          <ol>
            <li><b>Địa điểm và hàng</b>: thêm kho và mặt hàng. <b>Thiết bị</b>: thêm máy, tình trạng Sẵn sàng, Đang dùng hoặc Bảo dưỡng.</li>
            <li><b>Nhập xuất</b>: nhập, xuất, chuyển hoặc nhập trả. Nhập ghi ngay. Xuất, chuyển và nhập trả để nháp, bấm <b>Ghi sổ</b> mới đổi tồn.</li>
            <li><b>Tồn</b> xem số còn. <b>Sổ phiếu</b> xem phiếu đã ghi. Sai thì lập phiếu mới, không sửa phiếu cũ.</li>
            <li><b>Nhà cung cấp</b>: chọn khách, bấm hạng mục, xem nhà quanh khách. Mỗi món lưu giá, ghi chú và tối đa 2 ảnh nhỏ. Giá khảo không làm hàng trong kho tăng. Định mức cũ nằm tab phụ.</li>
            <li><b>Báo giá mua</b> là giá nhà cung cấp chào. Chọn một báo giá không tự nhập hàng.</li>
          </ol>
        </article>

        <article id="tien" className="guide-section">
          <h2>11. Tiền</h2>
          <p>Kế toán có hai cửa. <b>Sổ kế toán</b> để ghi bút toán, xem sổ và đọc báo cáo. <b>Tiền</b> để thu chi, thanh toán và ghi lương. Kế toán trưởng và superadmin mới chốt sổ, mở quỹ văn phòng và thấy Kiểm soát.</p>
          <h3>Sổ kế toán</h3>
          <ol>
            <li>Chọn kỳ bằng <b>Tháng này</b>, <b>Quý này</b>, <b>Năm nay</b>, hoặc tự chọn ngày rồi bấm <b>Xem kỳ</b>.</li>
            <li>Ở <b>Ghi sổ</b>, chọn mẫu hoặc tự điền. Nhật ký của kỳ nằm ngay bên dưới. Mỗi dòng có Nợ hoặc Có, không điền cả hai. Bấm <b>Ghi sổ</b>. Dòng đã ghi không sửa. Muốn đổi thì bấm <b>Đảo bút toán</b>.</li>
            <li><b>Xem sổ</b> mở sổ cái, cân đối, công nợ hoặc lãi từng công trình. <b>Báo cáo</b> gom lãi lỗ, tiền, thuế và công trình. Kiểm soát nằm cuối trang này.</li>
            <li>Ảnh hóa đơn chỉ để xem lại. Kế toán tự đọc số và gõ vào. Phần mềm không đọc hộ.</li>
            <li><b>Kết chuyển theo số dư</b> và <b>Cân số dư vào vốn</b> chỉ kế toán trưởng hoặc superadmin.</li>
          </ol>
          <h3>Sổ quỹ và thanh toán</h3>
          <ol>
            <li>Mỗi công trình một quỹ. Quỹ văn phòng chỉ kế toán trưởng hoặc superadmin. Khi chưa có phiếu, nhập tồn đầu và bấm <b>Lưu tồn đầu</b>.</li>
            <li>Phiếu thu, phiếu chi, tạm ứng hoặc hoàn ứng bấm <b>Ghi sổ</b>. Chi quá số đang có thì không nhận. Phiếu đã ghi không xóa. <b>Chuyển quỹ</b> ghi một phiếu chi và một phiếu thu.</li>
            <li>Sổ quỹ và kho không tự ghi sang sổ kế toán. Kế toán ghi riêng khi cần.</li>
            <li>Thanh toán chỉ nhận số nghiệm thu đã chốt và phát sinh đã duyệt. Ghi tạm ứng ở khối riêng. Chọn dòng, bấm <b>Lập hồ sơ</b>, rồi <b>Trình duyệt</b> và <b>Xác nhận</b>. Nháp thì có <b>Hủy nháp</b>. <b>Tải Excel</b> để mang hồ sơ ra file.</li>
          </ol>
          <h3>Lương và hồ sơ</h3>
          <ol>
            <li>Nhân sự mở <b>Hồ Sơ Nhân Sự</b> để lưu mức lương, ngày sinh, người liên hệ và giấy an toàn. Ô <b>Cần xem</b> nhắc hồ sơ thiếu, giấy sắp hết hạn, sinh nhật trong 7 ngày, và ngày chốt lương từ ngày 25.</li>
            <li>Điền lương: chọn <b>Khối</b> ở tab Việc, chọn <b>Loại hợp đồng</b> ở tab Hợp đồng, rồi ở tab Lương điền nhóm ô viền cam. Hộp <b>Cần điền để tính đúng</b> báo ô còn thiếu. BHXH, Cam kết 08, Lưu động, Nền đơn giá và các mục khó khác có nút <b>Giải thích</b> kèm ví dụ.</li>
            <li>Trong lương tháng, ô Phép và Hiện trường tự điền. Đã bấm <b>Lưu tháng</b> thì giữ số đã lưu, đơn nghỉ duyệt sau phải cộng tay. Hệ số K = 0 là không có P3.</li>
            <li>Tab <b>Chấm công tháng</b> xem tổng kết theo khối, duyệt yêu cầu, ghi nghỉ bù, rồi bấm <b>Chốt tháng</b>. Tab <b>Tính lương tháng</b> chỉ tính sau khi công đã chốt.</li>
            <li>Kế toán mở <b>Tiền</b>, tab <b>Tính lương tháng</b>. Kế toán không sửa giấy hiện trường.</li>
            <li>Admin hiện trường mở <b>Hồ sơ vào cổng</b>. Bấm <b>Lấy người và máy đang gắn</b> để điền danh sách. Chụp ảnh, tải ảnh hoặc tải file scan. Tab <b>Theo ngày</b> lấy hạng mục và người có mặt, rồi ghi xe trong ngày. Thiếu giấy không chặn chạy việc.</li>
            <li>Mở <b>Cài đặt lương</b> để sửa ngày công chuẩn, ca, làm thêm, BHXH, thuế và ngày lễ. Mặc định theo luật.</li>
            <li>Hồ sơ và lương xếp theo khối. Tiêu đề khối in hoa, bấm để xổ ra hoặc thu vào. Bấm một dòng để mở cửa sổ rộng, sửa hồ sơ hoặc xem lương tháng.</li>
            <li>Khối quản trị nhận lương cố định, không tính chấm công. Lương nhân viên khác tính theo hồ sơ 3P sau khi chốt chấm công. Công nhân chưa gắn thời vụ giữ công thức tháng hoặc ngày cũ. Chỉ giờ làm thêm đã duyệt mới vào lương.</li>
            <li>Bấm <b>Ghi lương vào sổ cái</b> một lần cho cả tháng. Tháng đã ghi thì không ghi lại.</li>
          </ol>
        </article>

        <article id="nguoi" className="guide-section">
          <h2>12. Người dùng</h2>
          <p>Người dùng là danh sách nhân sự công ty, dùng cho lương và tăng ca. Tài khoản đăng nhập chỉ cấp khi người đó cần vào app. Không tự đổi quyền ở Tài khoản.</p>
          <ol>
            <li>Tab <b>Người dùng</b> hiện tên, email đăng nhập, điện thoại, địa chỉ, CCCD và vị trí. Người chưa có tài khoản thì cột email để trống. Bấm một dòng để sửa. Người đã có tài khoản thì bấm <b>Phân quyền</b>.</li>
            <li>Tab <b>Thêm người</b>: điền họ tên, điện thoại, địa chỉ, CCCD, vị trí. Email và mật khẩu để trống nếu chưa cần đăng nhập. Có email thì mật khẩu ít nhất 6 ký tự.</li>
            <li>Tab <b>Phân quyền</b>: chỉ người đã có tài khoản. Tích theo khu Hệ thống, Hiện trường, Nhân sự, Lương, Kế toán. Ô <b>Superadmin</b> chỉ superadmin tích. Không tự tích cho mình. Người giữ giấy hiện trường tích <b>Admin hiện trường và an toàn</b>. Người duyệt công tích <b>Duyệt công</b>.</li>
            <li>Mỗi công trình tích <b>Được vào</b>, rồi thêm <b>Hiện trường</b> hoặc <b>Sổ</b> nếu cần. Bấm <b>Lưu</b>. Ô mật khẩu để trống nếu giữ mật khẩu cũ. Xóa tài khoản chỉ superadmin. Không xóa chính mình. Xóa tài khoản vẫn giữ hồ sơ nhân sự.</li>
          </ol>
        </article>

        <article id="ket" className="guide-section">
          <h2>13. Khi bị kẹt</h2>
          <ol>
            <li><b>Sai email hoặc mật khẩu.</b> Gõ lại. Quên thì người cấp tài khoản đặt mật khẩu mới.</li>
            <li><b>Bấm nút mà chưa thấy gì.</b> Đợi dòng <b>Đã nhận</b>, rồi <b>Đang xử lý…</b>, đến <b>Đã xử lý</b>.</li>
            <li><b>Tải rất lâu.</b> Tải lại trang. Nhật ký mất mạng vẫn nằm trên máy.</li>
            <li><b>Cửa mờ.</b> Tài khoản chưa được giao việc đó. Phụ trách một công trình không thay quyền chốt số, báo giá hay kế toán.</li>
            <li><b>Chưa có hạng mục</b> khi lưu ngày. Giám đốc thêm hạng mục ở <b>Thông tin & Tài liệu</b>.</li>
            <li><b>Không chốt được số.</b> Cần được giao xác nhận số và được vào đúng công trình.</li>
            <li><b>Ảnh chưa xong.</b> Đợi hết đang lưu. Ảnh lỗi thì xóa và chọn lại.</li>
            <li><b>Tồn kho lệch.</b> Xem sổ phiếu. Sửa bằng một phiếu mới.</li>
          </ol>
        </article>
      </div>
    </div>
  );
}
