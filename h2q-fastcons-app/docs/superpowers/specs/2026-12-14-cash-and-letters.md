# Sổ quỹ và sổ công văn

FaceID không làm. Sổ kế toán chi tiết có tài khoản đối ứng (mẫu S07a-DN, tài khoản 111) không làm. Phần đó thuộc phần mềm kế toán tổng hợp.

## Sổ quỹ

Theo Thông tư 200/2014/TT-BTC: phiếu thu mẫu 01-TT, phiếu chi mẫu 02-TT, sổ quỹ mẫu S07-DN. Mỗi quỹ một sổ. App có quỹ văn phòng và một quỹ cho mỗi công trình.

Mỗi dòng đã ghi có:

- Ngày ghi sổ và ngày chứng từ, dạng `YYYY-MM-DD`
- Số phiếu: thu là `PT-00001`, chi là `PC-00001`, đánh riêng trong từng quỹ, tăng liên tục
- Diễn giải
- Tiền thu hoặc tiền chi, VND, `Math.round`, lớn hơn 0
- Tồn sau dòng đó

Tồn = tồn đầu + tổng thu − tổng chi, theo ngày ghi sổ rồi đến thứ tự ghi. Tồn cuối một ngày là tồn sau dòng cuối của ngày đó.

Chi khi số tiền lớn hơn tồn thì từ chối: `Không đủ tiền trong quỹ.` Ngày ghi sổ trước ngày tồn đầu thì từ chối. Phiếu đã ghi không sửa và không xóa. Muốn sửa thì lập phiếu ngược lại.

Tồn đầu chỉ sửa khi quỹ chưa có phiếu. Tồn đầu là số nguyên không âm.

Người có ô Kế toán ghi sổ quỹ công trình và sửa tồn đầu. Quỹ văn phòng chỉ admin xem và ghi. Quyền ghi lấy theo `2026-12-14-duties.md`.

## Sổ công văn

Cột lấy theo sổ đăng ký văn bản đến và văn bản đi, Phụ lục IV Nghị định 30/2020/NĐ-CP. Nghị định viết cho cơ quan. Nhà thầu dùng cùng các cột để không mất công văn với chủ đầu tư, cơ quan nhà nước và thầu phụ. Không làm dấu mật, ký số, hay hệ thống văn thư nhà nước.

Số đến và số đi mỗi năm một dãy, bắt đầu từ 1, không trùng. Năm lấy theo ngày đến hoặc ngày ban hành, không lấy theo ngày gõ vào máy.

Văn bản đến: ngày đến, số đến, nơi gửi, số ký hiệu của nơi gửi, ngày văn bản, trích yếu, người nhận, ghi chú, tệp, công trình nếu có.

Văn bản đi: số đi và ký hiệu ghép thành `15/H2Q-CV`, ngày ban hành, trích yếu, người ký, nơi nhận, số bản, ngày chuyển, ghi chú, tệp, công trình nếu có. Số bản ít nhất là 1. Ký hiệu do người dùng nhập, số đi do sổ cấp.

Đã cấp số thì không xóa và không đổi số. Người có ô Quản lý ghi sổ công văn. Người đã đăng nhập và có ô đó được xem.
