# Bảng tiến độ thi công theo hạng mục

Ngày: 2026-12-31

Người dùng đã chốt bản thiết kế này. Khi làm, lấy bản mới nhất trên GitHub. Không đụng phần chấm công vừa làm ở máy khác.

## Việc cần làm

Người quản lý và hiện trường mở **Tiến độ**, chọn công trình, nhập ngày. Hệ thống đọc hạng mục và ngày đã có, rồi hiện bảng giống file `TIẾN ĐỘ THI CÔNG CÁC GÓI CHỈ THỊ LẮP VÁCH T1 NM4.xlsx`:

- Tiêu đề **TIẾN ĐỘ THI CÔNG** và tên gói / công trình.
- Cột STT, Tên công việc, Bắt đầu, Kết thúc, Số ngày.
- Lịch theo từng ngày, nhóm theo tháng.
- Mỗi hạng mục đủ ngày có một mũi tên ngang đúng khoảng ngày.
- Màu mũi tên đúng trạng thái khi thông tin đủ.
- Nút **Xuất PDF** tải file khổ ngang, chữ và mũi tên đọc được khi in.

Bảng này dùng để gửi nhà máy và nội bộ, không phải tự kẻ lại Excel.

## Hiện trạng

Màn **Tiến độ** (`/schedule`) đã chọn công trình, tải hạng mục, cho nhập bốn ngày, lý do trễ, biện pháp khắc phục, rồi lưu từng dòng. Hiện trường sửa ngày thực tế. Quản lý và superadmin sửa thêm ngày kế hoạch.

Màn đó đang hiện từng thẻ, thanh mỏng, không có lịch ngày, không có mũi tên, không xuất PDF. API tiến độ đã trả `parentId` và `isGroup`, nhưng thẻ không dùng hai trường này. Sắp xếp theo mã dạng chữ, nên `HM-10` đứng trước `HM-2`.

Hạng mục đã nằm trên công trình: tạo từ đầu mục, lấy từ dự toán (`HM-01`, `HM-02`…), hoặc thêm tay trên sổ công trình. Thêm tay hiện chỉ lưu mã và tên, chưa gắn hạng mục cha. Báo cáo ngày đã gom việc theo nhóm khi `isGroup` và `parentId` có sẵn, và không ghi tiến độ lên dòng nhóm.

Luật ngày đang chạy:

- Có ngày kết thúc kế hoạch mới tính trạng thái. Chưa có thì **Chưa lập kế hoạch**.
- Có ngày làm xong thì **Xong**. Xong sau hạn vẫn là Xong, kèm số ngày muộn.
- Chưa xong mà hôm nay đã qua hạn thì **Trễ**, bắt buộc lý do.
- Ngày kết thúc không trước ngày bắt đầu.

Các chỗ khác cũng đọc cùng ngày tiến độ: sổ công trình, báo cáo ngày, bảng tổng admin, báo cáo chi phí. Đổi luật ngày trên Tiến độ mà không giữ các chỗ này sẽ hiện sai.

File Excel mẫu là bảng Gantt một sheet. Cột vàng. Số ngày = kết thúc − bắt đầu + 1. Mũi tên là hình vẽ, không phải chữ trong ô. Một số dòng thiếu ngày kết thúc. Hạng mục 1 ghi năm 2027-12 trong khi các hạng mục khác là tháng 1/2027. Hệ thống vẽ theo ngày đã nhập, không chép lỗi năm của file. Ghi chú file: ngày trên bảng là ngày dự kiến; không gồm nghỉ lễ, tết, mưa bão. File đếm ngày lịch, không trừ Chủ nhật.

App chưa có thư viện PDF. Xuất file hiện có là Excel.

Khung trang nhận `wide` nhưng đang bỏ qua, nên bảng ngang sẽ bị bó nếu không sửa chỗ này.

## Cách đã chọn

Giữ màn **Tiến độ** và dữ liệu hạng mục đang có. Đổi phần hiện thành bảng Gantt. Thêm xuất PDF khổ ngang từ cùng dữ liệu. Không làm trang mới, không bắt nhập lại tên việc.

Cách khác đã bỏ:

- Giữ thẻ, thêm bảng bên dưới: điện thoại phải kéo hai lần, nhập và xem tách nhau.
- Trang Gantt riêng: hai chỗ cùng sửa ngày, dễ lệch.
- Chỉ in trình duyệt: người dùng xin file PDF tải về, khổ ngang, chữ rõ.

## Quét thông tin

Khi mở công trình, hệ thống đọc hết hạng mục của công trình đó:

- Mã, tên, nhóm, hạng mục cha.
- Ngày bắt đầu / kết thúc kế hoạch.
- Ngày bắt đầu / kết thúc thực tế.
- Lý do trễ, biện pháp khắc phục.
- Trạng thái theo luật đang chạy, tính theo ngày hôm nay giờ Hồ Chí Minh.

Không bịa ngày. Thiếu ngày bắt đầu hoặc kết thúc kế hoạch thì ô trống, không vẽ mũi tên, ghi thêm **Chưa đủ ngày**. Nhãn trạng thái vẫn theo luật cũ.

Số ngày tự tính khi có đủ bắt đầu và kết thúc: đếm cả ngày đầu và ngày cuối. Người dùng không gõ số ngày.

Lịch lấy từ ngày sớm nhất đến ngày muộn nhất trong các ngày kế hoạch và thực tế đã có, cộng thêm 1 ngày mỗi phía. Chưa có ngày nào thì lịch là tháng hiện tại.

Sắp xếp mã theo số: `1`, `2`, `2.1`, `2.2`, `10`, `HM-2`, `HM-10`. Hạng mục con nằm ngay dưới hạng mục cha.

Gắn cha theo thứ tự:

1. Đã có `parentId` thì dùng cha đó.
2. Chưa gắn cha: cùng quy tắc báo cáo ngày. Mã con bắt đầu bằng `mãCha.` hoặc `mãCha/`. Ví dụ `2.1` thuộc `2`, `HM-01.1` thuộc `HM-01`.

Chỉ suy khi hiện bảng. Không tự ghi lại cơ sở dữ liệu chỉ vì mở màn hình.

## Dòng nhóm và ngày thiếu

Dòng nhóm, kể cả dòng cha chỉ suy từ mã, vẫn hiện trên bảng như file mẫu: in đậm, có ngày, có mũi tên khi đủ ngày kế hoạch. Người có quyền vẫn sửa ngày trên dòng đó ở Tiến độ, như màn thẻ hiện nay.

Báo cáo ngày vẫn không ghi tiến độ lên dòng đã đánh dấu nhóm trong cơ sở dữ liệu. Dòng cha chỉ suy từ mã vẫn chưa phải nhóm trong cơ sở dữ liệu, nên báo cáo ngày giữ cách đang chạy.

Nhãn trạng thái giữ luật cũ, dựa vào ngày kết thúc kế hoạch: **Chưa lập kế hoạch**, **Đúng hạn**, **Trễ**, **Xong**.

Mũi tên chỉ vẽ khi đủ cả ngày bắt đầu và ngày kết thúc kế hoạch. Thiếu một trong hai thì không vẽ mũi tên, ghi thêm **Chưa đủ ngày**. Có hạn mà thiếu ngày bắt đầu: vẫn hiện nhãn theo luật cũ, vẫn không có mũi tên. Luật trễ và bắt buộc lý do không đổi.

## Màn hình

Trên cùng: chọn công trình như hiện nay. Cạnh đó nút **Xuất PDF**.

Dưới nút là bảng, cuộn ngang trên điện thoại. Cột STT và tên việc đứng yên khi cuộn lịch.

```
TIẾN ĐỘ THI CÔNG
Gói thầu: [tên công trình]

STT  Tên công việc              Bắt đầu     Kết thúc    Số ngày | Th12 |     Th1 ...
                                                      | 29 30 31| 1  2  3  4 ...
1    Khu ép lớp: Chuyển vách    29/12/2027  05/01/2028  8      | [====mũi tên====]
2    Cải tạo phòng...           04/01/2027  25/01/2027  22     |     [========]
2.1    Hoàn thành vách...       04/01/2027  08/01/2027  5      |     [===]
8    Phòng tái sinh CUC12...    —           —           —      | Chưa đủ ngày

Ghi chú:
- Ngày trên bảng là ngày dự kiến. Tiến độ thi công tính từ khi nhà máy chính thức phát hành.
- Ngày trên bảng không gồm ngày nghỉ lễ, tết, mưa bão.
```

Dòng nhóm in đậm, vẫn có ngày và mũi tên nếu đủ ngày. Dòng con thụt vào. Cột ngày cuối tuần nền xám nhạt. Cột hôm nay có viền.

Màu mũi tên khi đã đủ ngày bắt đầu và kết thúc kế hoạch:

| Trạng thái | Màu |
|---|---|
| Đúng hạn, chưa xong | Xanh dương `#00B0F0` như file mẫu |
| Xong | Xanh lá |
| Trễ | Đỏ |
| Chưa đủ ngày | Không vẽ mũi tên |

Xong muộn vẫn xanh lá, nhãn **Xong** kèm số ngày muộn. Trễ chưa xong thì đỏ, kèm số ngày trễ.

Bấm một dòng mở phần nhập ngay dưới dòng đó, không tách sang thẻ khác:

- Quản lý / superadmin: bắt đầu kế hoạch, kết thúc kế hoạch, bắt đầu thực tế, kết thúc thực tế, lý do trễ, biện pháp.
- Hiện trường: chỉ bốn ô thực tế và hai ô ghi chú. Ngày kế hoạch chỉ xem.
- Người chỉ xem: không hiện nút lưu.

Nút **Lưu tiến độ** lưu các dòng đã sửa. Hỏi xác nhận trước khi lưu. Lưu xong báo đã lưu, tải lại bảng, mũi tên và màu đổi theo ngày mới.

Quản lý thêm được hạng mục trên chính màn này: mã, tên, chọn hạng mục cha nếu là việc con. Có việc con thì dòng cha thành nhóm. Thêm hạng mục vẫn làm được trên sổ công trình như hiện nay.

Công trình chưa có hạng mục: câu **Công trình chưa có hạng mục**, không hiện bảng trống giả.

Trên điện thoại: bảng vẫn đủ cột, nút to, chữ tối trên nền sáng. Phần nhập nằm dưới dòng đang chọn, không thu nhỏ thành chữ khó đọc.

## PDF

Nút **Xuất PDF** tải file thật, không mở hộp thoại in rồi bảo người dùng tự lưu.

- Khổ A3 ngang. Lề nhỏ. Một công trình một file.
- Tên file: `tien-do-[mã công trình].pdf`.
- Nội dung giống bảng trên màn: tiêu đề, tên công trình, cột thông tin, lịch ngày, mũi tên, màu, ghi chú.
- Nếu nhiều ngày quá một trang, lịch sang trang sau, cột STT và tên việc lặp lại.
- Chỉ người mở được **Tiến độ** và xem được công trình đó mới tải được.
- Thiếu ngày thì PDF cũng không vẽ mũi tên cho dòng đó.

Font PDF phải hiện đủ tiếng Việt có dấu.

## Luật giữ nguyên

- Ngày không hợp lệ thì không lưu.
- Kết thúc không trước bắt đầu, cả kế hoạch lẫn thực tế.
- Hạng mục trễ phải có lý do mới lưu.
- Hiện trường không ghi đè ngày kế hoạch.
- Công trình chưa giao, người không được phân công, người không có quyền **Tiến độ**: không xem, không lưu, không xuất PDF.
- Báo cáo ngày vẫn ghi ngày thực tế như hiện nay. Sau khi lưu báo cáo ngày, mở lại Tiến độ phải thấy ngày mới và màu mới.
- Dòng nhóm không bị báo cáo ngày ghi tiến độ, như hiện nay.
- Bảng tổng admin và báo cáo chi phí vẫn đếm trễ theo ngày kết thúc kế hoạch và ngày làm xong.

## Việc liên quan phải đúng sau khi làm

- Lưu trên Tiến độ rồi mở sổ công trình / báo cáo ngày: cùng ngày.
- Lưu báo cáo ngày rồi mở Tiến độ: mũi tên và màu khớp.
- Hạng mục chưa có ngày kết thúc kế hoạch: không bị gọi là trễ, không có mũi tên.
- Hạng mục xong đúng hạn, xong muộn, đang trễ, chưa lập kế hoạch: nhãn và màu khớp luật.
- Mã `2` và `2.1`, hoặc `HM-01` và `HM-01.1`: con nằm dưới cha, số ngày đúng.
- Dòng nhóm đủ ngày: vẫn có mũi tên, vẫn sửa ngày được trên Tiến độ.
- Có hạn nhưng thiếu ngày bắt đầu: nhãn theo luật cũ, không có mũi tên, ghi **Chưa đủ ngày**.
- Đổi công trình: bảng đổi theo, không giữ mũi tên công trình trước.
- Xuất PDF khi chưa chọn công trình: không tải file rỗng.
- Người hiện trường không sửa được ngày kế hoạch trên bảng lẫn khi lưu.

## Bản mới song song

Ngày 2026-12-31 máy khác đưa lên nhánh `cursor/clock-accuracy-guard-161a` (PR #2): chặn chấm công khi sai số vị trí trên 2000 m. Việc đó chưa vào `main`, chưa lên production. Production `cons.h2q.com.vn` vẫn là bản ngày 2026-12-29. GitHub `main` đang ở GPS fail, nghỉ phép, quyền đọc lương.

Làm Tiến độ trên `main` mới nhất. Không sửa file chấm công, GPS, tổng kết tháng. Nếu PR #2 đã vào `main` trước lúc làm, giữ nguyên câu SQL sai số trong `docs/HE_THONG.md` và `supabase/README.md`.

## Không làm trong lần này

- Nhập cả file Excel mẫu vào hệ thống.
- Tự nối ngày hạng mục sau với ngày hạng mục trước như công thức Excel.
- Trừ Chủ nhật hay ngày lễ khỏi số ngày.
- Sửa lương, chấm công, hay các màn không đọc tiến độ hạng mục.

## Các chỗ đã chốt khi viết bản này

Người viết bản thiết kế tự chốt, người dùng sửa được khi đọc:

- Dòng nhóm vẫn có ngày, mũi tên và chỗ sửa trên Tiến độ, giống file mẫu.
- Nhãn trạng thái giữ luật cũ. **Chưa đủ ngày** chỉ nói mũi tên chưa vẽ được.
- Suy cha từ mã dùng cùng quy tắc báo cáo ngày: `mã.` hoặc `mã/`.
- Cha chỉ suy từ mã thì hiện như nhóm, chưa đổi cờ nhóm trong cơ sở dữ liệu.

## Cách làm, phần giao cho người xây

- Tính lịch, số ngày, màu mũi tên, thứ tự mã: một chỗ dùng chung cho màn hình và PDF.
- PDF: thêm thư viện vẽ được tiếng Việt, chạy trên máy chủ. Không dùng cửa sổ in.
- Kiểm thử trước: số ngày, đủ ngày mới có mũi tên, màu theo trạng thái, thứ tự `2.1` dưới `2`, PDF khổ ngang, quyền lưu và quyền tải.
- Hướng dẫn trong app, mục Tiến độ: nhập ngày, đọc màu, xuất PDF.
