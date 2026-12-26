import assert from "node:assert/strict";
import { test } from "node:test";
import {
  customerPatchError,
  directoryWriteError,
  fillFactoryPoint,
  locationSqlHint,
  missingLocation,
  patchCustomerResult,
  savedLocationResult,
  wantsLocation,
} from "./directory-customer.ts";

test("thiếu cột vị trí thì nhận ra để báo chạy SQL nhà máy khách", () => {
  assert.equal(missingLocation("column customers.site_lat does not exist"), true);
  assert.equal(missingLocation("Could not find the 'map_url' column of 'customers' in the schema cache"), true);
  assert.equal(missingLocation("permission denied for table customers"), false);
  assert.equal(missingLocation("relation customers does not exist"), false);
  assert.equal(missingLocation("column workers.kind does not exist"), false);
});

test("lưu GPS khi chưa có cột thì đòi file vị trí khách, không bảo vẫn sửa được", () => {
  assert.equal(wantsLocation({ site_lat: 21.02, site_lng: 105.85, map_url: null, clock_radius_m: 300 }), true);
  assert.equal(wantsLocation({ site_lat: null, site_lng: null, map_url: null, clock_radius_m: 300 }), false);
  assert.match(locationSqlHint(true), /20261225101000_run_customer_location\.sql/);
  assert.equal(locationSqlHint(true).includes("Vẫn sửa được"), false);
  assert.match(locationSqlHint(true), /Quản lý/);
  assert.equal(locationSqlHint(false), "");
});

test("lỗi quyền sửa khách trỏ đúng file vị trí, không nhầm kho dữ liệu", () => {
  assert.match(directoryWriteError("permission denied for table customers"), /20261225101000_run_customer_location\.sql/);
  assert.match(directoryWriteError("new row violates row-level security policy for table customers"), /20261225101000_run_customer_location\.sql/);
  assert.match(directoryWriteError("column customers.site_lat does not exist"), /20261225101000_run_customer_location\.sql/);
  assert.match(directoryWriteError("relation \"customers\" does not exist"), /kho dữ liệu/);
});

test("sửa khách: không thấy dòng thì báo không thấy, dòng có mà không lưu được thì đòi SQL", () => {
  assert.equal(patchCustomerResult({ id: "c1", found: false, updatedIds: [] }), "Không thấy khách hàng.");
  assert.match(patchCustomerResult({ id: "c1", found: true, updatedIds: [] }) || "", /20261225101000_run_customer_location\.sql/);
  assert.equal(patchCustomerResult({ id: "c1", found: true, updatedIds: ["c1"] }), null);
});

test("gửi toạ độ nhà máy mà dòng lưu vẫn trống thì báo chưa lưu được", () => {
  assert.equal(
    savedLocationResult(
      { site_lat: 21.02, site_lng: 105.85 },
      { site_lat: null, site_lng: null },
    ),
    "Chưa lưu được vị trí nhà máy.",
  );
  assert.equal(
    savedLocationResult(
      { site_lat: 21.02, site_lng: 105.85 },
      { site_lat: 21.02, site_lng: 105.85 },
    ),
    null,
  );
  assert.equal(
    savedLocationResult(
      { site_lat: null, site_lng: null },
      { site_lat: null, site_lng: null },
    ),
    null,
  );
});

test("tọa độ nhà máy phải đủ cặp và nằm trong khoảng", () => {
  assert.equal(customerPatchError({ site_lat: "abc", site_lng: "105" }, { site_lat: null, site_lng: 105 }), "Tọa độ nhà máy không hợp lệ.");
  assert.equal(customerPatchError({ site_lat: "21", site_lng: "" }, { site_lat: 21, site_lng: null }), "Nhập đủ vĩ độ và kinh độ nhà máy.");
  assert.equal(customerPatchError({ site_lat: "", site_lng: "" }, { site_lat: null, site_lng: null }), null);
});

test("dán link Google Maps thì lấy được toạ độ nhà máy", () => {
  assert.deepEqual(
    fillFactoryPoint({ site_lat: null, site_lng: null, map_url: "https://www.google.com/maps/place/Meiko+Electronics/@21.007976,105.6284943,17z" }),
    { site_lat: 21.007976, site_lng: 105.6284943 },
  );
  assert.deepEqual(
    fillFactoryPoint({ site_lat: 21.02, site_lng: 105.85, map_url: "https://maps.google.com/?q=10.7,106.7" }),
    { site_lat: 21.02, site_lng: 105.85 },
  );
  assert.deepEqual(
    fillFactoryPoint({ site_lat: null, site_lng: null, map_url: "" }),
    { site_lat: null, site_lng: null },
  );
});
