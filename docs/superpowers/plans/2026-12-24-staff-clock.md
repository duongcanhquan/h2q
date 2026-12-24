# Chấm công nhân viên và chốt tháng

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Người công ty tự chấm trên điện thoại; kỹ sư vẫn chấm công nhân; admin và nhân sự xem bảng tháng theo tab; admin phủ quyết thì dòng không tính; định vị gắn từng dòng nhân viên và chỉ admin hệ thống thấy.

**Architecture:** Luật giờ, GPS, phủ quyết nằm trong `staff-clock.ts`. Lần tự chấm lưu `staff_punches`. Tọa độ lưu `staff_punch_gps`, RLS chỉ admin. Sổ `attendance` vẫn là nguồn ngày công. Màn `/attendance` chia tab.

**Tech Stack:** Next.js 16, Supabase, `node --experimental-strip-types --test`

## Global Constraints

- Công nhân do kỹ sư quản lý dự án chấm.
- Người công ty tự bấm: Vào ca, Tan ca, Tăng ca vào, Kết thúc tăng ca.
- Dòng mặc định đồng ý. Phủ quyết thì không cộng tổng và không vào lương.
- GPS gắn dòng nhân viên: khớp, lệch mét, thiếu vị trí, nghi ảo.
- Chỉ `app_role = admin` thấy định vị.
- Không commit trừ khi người dùng yêu cầu.
- SQL mới, không sửa file gốc.

## Review Focus

- Nhân sự mở bảng tháng: thấy giờ, không thấy mét lệch.
- Tài khoản an toàn mở `/attendance`: tự chấm được, không thấy tab định vị.
- Tháng đã chốt: bấm chấm bị từ chối.
- Tăng ca 17:30–19:00 của người tự chấm: 1,5 giờ tăng ca, không thành ngày công thứ hai.
- Hai lần chấm cùng người cách nhau vài phút mà nhảy hàng trăm km: dòng ghi nghi ảo.
