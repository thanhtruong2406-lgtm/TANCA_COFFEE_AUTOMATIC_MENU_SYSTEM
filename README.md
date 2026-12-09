::: {align="center"}
# ☕ TANCA COFFEE

### Japanese-inspired Automatic Menu & Coffee Ordering System

**Website quản lý và đặt đồ uống trực tuyến**
:::

------------------------------------------------------------------------

## 🔐 THÔNG TIN KIỂM THỬ DÀNH CHO GIẢNG VIÊN

> Điền thông tin tài khoản Admin đã được nhóm cấp trước khi gửi bản
> README riêng cho giảng viên.

  Thông tin                   Nội dung
  --------------------------- ---------------------------------
 **Website** | [Truy cập TANCA Coffee](https://tanca-coffee-automatic-menu-system-gilt.vercel.app) |
|**Trang đăng nhập Admin** | [Đăng nhập tại đây](https://tanca-coffee-automatic-menu-system-gilt.vercel.app/admin/login) |
  **Tài khoản Admin**         | `tanca_admin` |
  **Mật khẩu Admin**          | `TNHLC@246696` |

**Cách vào trang kiểm thử:**

1.  Mở đường dẫn đăng nhập Admin ở trên.
2.  Nhập tài khoản và mật khẩu được cung cấp.
3.  Nhấn **Đăng nhập** để truy cập trang quản trị.
4.  Sau khi kiểm thử xong, nhấn **Đăng xuất**.

⚠️ **Lưu ý bảo mật:** Không commit hoặc push mật khẩu thật, cookie đăng
nhập, JWT secret hay API key lên GitHub công khai. Hãy điền thông tin
thật trong bản README gửi riêng cho giảng viên; trên repository chỉ giữ
các dòng placeholder.

------------------------------------------------------------------------

## 📌 MỤC LỤC

-   [1. Giới thiệu dự án](#-1-giới-thiệu-dự-án)
-   [2. Chức năng chính](#-2-chức-năng-chính)
-   [3. Công nghệ sử dụng](#-3-công-nghệ-sử-dụng)
-   [4. Cấu trúc thư mục](#-4-cấu-trúc-thư-mục)
-   [5. Hướng dẫn chạy dự án tại máy](#-5-hướng-dẫn-chạy-dự-án-tại-máy)
-   [6. Hướng dẫn kiểm thử Admin](#-6-hướng-dẫn-kiểm-thử-admin)
-   [7. Các API quản trị chính](#-7-các-api-quản-trị-chính)
-   [8. Triển khai](#-8-triển-khai)
-   [9. Lưu ý khi đánh giá](#-9-lưu-ý-khi-đánh-giá)

------------------------------------------------------------------------

## ☕ 1. GIỚI THIỆU DỰ ÁN

**TANCA Coffee** là website menu và đặt đồ uống trực tuyến, được xây
dựng theo phong cách Nhật Bản với tông màu be và nâu. Website hỗ trợ
khách hàng xem menu, tùy chỉnh đồ uống, đặt hàng; đồng thời cung cấp khu
vực Admin để quản lý hoạt động của cửa hàng.

Dự án được chia thành các phần giao diện chính:

-   **ST1 -- Trang giới thiệu:** Trang mở đầu và điều hướng vào website.
-   **ST2 -- Menu:** Hiển thị danh mục và sản phẩm, xem thông tin và tùy
    chỉnh món.
-   **ST3 -- Giỏ hàng / Checkout:** Kiểm tra món đã chọn và gửi thông
    tin đặt hàng.
-   **ST4 -- Admin:** Quản lý sản phẩm, danh mục, đơn hàng và theo dõi
    thống kê.

------------------------------------------------------------------------

## ✨ 2. CHỨC NĂNG CHÍNH

### 🧋 Dành cho khách hàng

  Chức năng           Mô tả
  ------------------- ---------------------------------------------------
  Xem menu            Xem các nhóm đồ uống và sản phẩm đang được bán
  Xem chi tiết món    Xem hình ảnh, mô tả, nguyên liệu và giá
  Tùy chỉnh đồ uống   Chọn các tùy chọn phù hợp với sản phẩm
  Giỏ hàng            Thêm món, thay đổi số lượng và kiểm tra tổng tiền
  Đặt hàng            Nhập thông tin người nhận và gửi đơn hàng
  Chatbot             Hỗ trợ khách hàng tra cứu và hỏi đáp về menu

### 🛠️ Dành cho Admin

  -----------------------------------------------------------------------
  Khu vực                             Chức năng
  ----------------------------------- -----------------------------------
  **Tổng quan**                       Theo dõi số lượng sản phẩm, đơn
                                      hàng, đơn đang xử lý, doanh thu đã
                                      xác nhận và sản phẩm được đặt nhiều

  **Quản lý sản phẩm**                Thêm, xem, chỉnh sửa, xóa sản phẩm;
                                      bật hoặc tắt trạng thái kinh doanh

  **Quản lý danh mục**                Thêm, sửa tên và mô tả, tải logo,
                                      ẩn hoặc hiện danh mục

  **Quản lý đơn hàng**                Xem thông tin đơn, xác nhận thanh
                                      toán sau khi kiểm tra và cập nhật
                                      trạng thái hoàn tất

  **Đăng nhập / Đăng xuất**           Xác thực tài khoản và bảo vệ các
                                      chức năng quản trị
  -----------------------------------------------------------------------

### 🔒 Cơ chế bảo vệ Admin

-   Mật khẩu Admin được băm bằng **bcrypt** trước khi lưu vào SQLite.
-   Sau khi đăng nhập, Backend cấp JWT trong cookie `HttpOnly`.
-   Thời hạn phiên đăng nhập: **4 giờ**.
-   Các API quản trị được bảo vệ bằng middleware `requireAdmin`.
-   API đăng nhập giới hạn số lần thử để giảm nguy cơ dò mật khẩu.

------------------------------------------------------------------------

## 🧰 3. CÔNG NGHỆ SỬ DỤNG

  Thành phần            Công nghệ
  --------------------- -------------------------------------------
  Frontend              React 19, Vite
  Giao diện             Tailwind CSS 3.4
  Biểu đồ thống kê      Recharts
  Backend               Node.js, Express
  Cơ sở dữ liệu         SQLite
  Xác thực              bcryptjs, JSON Web Token, HttpOnly Cookie
  Tải và xử lý ảnh      Multer, Sharp
  Triển khai Frontend   Vercel
  Triển khai Backend    Railway

------------------------------------------------------------------------

## 📁 4. CẤU TRÚC THƯ MỤC

``` text
TANCA_COFFEE_AUTOMATIC_MENU_SYSTEM/
│
├── public/                     # Hình ảnh và tài nguyên tĩnh
│
├── src/
│   ├── stages/
│   │   ├── ST1_Intro/           # Trang giới thiệu
│   │   ├── ST2_Menu/            # Menu và chi tiết sản phẩm
│   │   ├── ST3_Cart/            # Giỏ hàng và đặt hàng
│   │   └── ST4_Admin/           # Khu vực quản trị
│   │       ├── pages/           # Các trang quản trị
│   │       ├── components/      # Thành phần giao diện Admin
│   │       └── services/        # Gọi API quản trị
│   │
│   ├── App.jsx
│   └── main.jsx
│
├── server/
│   ├── admin-auth.mjs           # Đăng nhập và phân quyền Admin
│   ├── admin-db.mjs             # Khởi tạo và kết nối SQLite
│   ├── products.mjs             # API sản phẩm
│   ├── categories.mjs           # API danh mục
│   ├── orders.mjs               # API đơn hàng
│   ├── upload-images.mjs        # API tải ảnh
│   ├── create-admin.mjs         # Tạo tài khoản Admin
│   ├── change-admin-password.mjs# Đổi mật khẩu Admin
│   └── mindx-server.mjs         # Điểm khởi chạy Backend
│
├── package.json
├── vite.config.js
├── vercel.json
└── README.md
```

------------------------------------------------------------------------

## 🚀 5. HƯỚNG DẪN CHẠY DỰ ÁN TẠI MÁY

### 5.1. Yêu cầu môi trường

-   Node.js có hỗ trợ module `node:sqlite`.
-   npm.
-   Git (nếu clone source từ GitHub).

### 5.2. Cài đặt thư viện

Mở Terminal tại thư mục gốc của dự án:

``` bash
npm install
```

### 5.3. Cấu hình Backend

Tạo file `server/.env`:

``` env
PORT=4000
ADMIN_JWT_SECRET=THAY_BANG_CHUOI_BI_MAT_DAI_VA_KHO_DOAN
```

Nếu sử dụng tích hợp MindX, bổ sung `MINDX_API_KEY` theo cấu hình được
cấp. Không đưa nội dung file `.env` lên GitHub.

### 5.4. Khởi chạy Backend

Mở Terminal thứ nhất tại thư mục gốc:

``` bash
node server/mindx-server.mjs
```

Backend chạy tại:

``` text
http://localhost:4000
```

Kiểm tra Backend bằng đường dẫn:

``` text
http://localhost:4000/api/health
```

Kết quả bình thường có dạng:

``` json
{
  "ok": true,
  "service": "TANCA API"
}
```

### 5.5. Khởi chạy Frontend

Mở Terminal thứ hai tại thư mục gốc:

``` bash
npm run dev
```

Mở địa chỉ Vite hiển thị trong Terminal, thông thường là:

``` text
http://localhost:5173
```

Vite đã được cấu hình proxy `/api` và `/uploads` về Backend tại
`localhost:4000`.

### 5.6. Các lệnh khác

  Lệnh                Mục đích
  ------------------- ----------------------------
  `npm run dev`       Chạy môi trường phát triển
  `npm run build`     Build Frontend
  `npm run preview`   Xem thử bản build
  `npm run lint`      Kiểm tra ESLint

### 5.7. Tạo tài khoản Admin khi chạy local

Nếu database local chưa có tài khoản Admin, có thể tạo bằng script có
sẵn.

**PowerShell:**

``` powershell
$env:TANCA_SETUP_PASSWORD = "TNHLC@246696"
node server/create-admin.mjs
```

-   Tên tài khoản mặc định: `tanca_admin`.
-   Mật khẩu phải có ít nhất 12 ký tự.
-   Script lưu tài khoản vào database SQLite local tại
    `server/data/tanca.sqlite`.
-   Nếu tài khoản đã tồn tại, script sẽ thông báo và không tạo trùng.

Đây là hướng dẫn tạo tài khoản cho môi trường local. Tài khoản trên
website Production phải được tạo trong database mà Backend Railway đang
sử dụng.

------------------------------------------------------------------------

## 🧪 6. HƯỚNG DẪN KIỂM THỬ ADMIN

Giảng viên có thể thực hiện lần lượt các bước sau.

### Bước 1 -- Đăng nhập

1.  Truy cập đường dẫn Admin ở phần **Thông tin kiểm thử dành cho giảng
    viên** đầu README.
2.  Nhập tài khoản và mật khẩu được nhóm cung cấp.
3.  Đăng nhập và kiểm tra tên tài khoản hiển thị trên Dashboard.

**Mong đợi:** Tài khoản hợp lệ truy cập được Dashboard. Tài khoản hoặc
mật khẩu không đúng bị từ chối.

### Bước 2 -- Kiểm tra Tổng quan

Mở tab **Tổng quan**.

Kiểm tra các thông tin: - Số lượng sản phẩm. - Tổng số đơn hàng. - Số
đơn đang xử lý. - Doanh thu đã xác nhận thanh toán. - Biểu đồ đơn hàng
trong 7 ngày. - Sản phẩm được đặt nhiều.

### Bước 3 -- Kiểm tra Quản lý danh mục

1.  Mở **Quản lý danh mục**.
2.  Nhấn **Thêm danh mục**.
3.  Tạo danh mục có tên `TEST - Danh mục`.
4.  Nhập mô tả, thử tải logo nếu cần.
5.  Lưu danh mục.
6.  Thử chỉnh sửa tên hoặc mô tả.
7.  Thử ẩn rồi hiện lại danh mục.

**Mong đợi:** Danh mục được lưu và trạng thái hiển thị thay đổi tương
ứng. Không thể xóa danh mục vẫn còn sản phẩm liên kết.

### Bước 4 -- Kiểm tra Quản lý sản phẩm

1.  Mở **Quản lý sản phẩm**.
2.  Thêm sản phẩm có tên `TEST - Sản phẩm Admin`.
3.  Chọn danh mục vừa tạo hoặc một danh mục đang hiển thị.
4.  Nhập giá bán hợp lệ và tải ảnh nếu cần.
5.  Lưu sản phẩm.
6.  Chỉnh sửa tên hoặc giá.
7.  Thử tạm ngừng bán rồi mở bán lại.
8.  Xóa sản phẩm kiểm thử sau khi hoàn tất.

**Mong đợi:** Các thay đổi được lưu và hiển thị lại trong danh sách
Admin.

### Bước 5 -- Kiểm tra Quản lý đơn hàng

1.  Mở website ở chế độ khách.
2.  Chọn sản phẩm đang bán và thêm vào giỏ.
3.  Đi đến Checkout, nhập thông tin người nhận thử nghiệm.
4.  Chọn COD để tránh phát sinh giao dịch chuyển khoản thật.
5.  Xác nhận đặt hàng.
6.  Quay lại Admin, mở **Quản lý đơn hàng**.
7.  Kiểm tra đơn vừa tạo và thử thao tác **Hoàn tất đơn**.

**Mong đợi:** Đơn hàng hiển thị thông tin khách, sản phẩm, số lượng,
tổng tiền, phương thức thanh toán và trạng thái.

> Chỉ nhấn **Xác nhận đã nhận tiền** khi đã kiểm tra và thực sự nhận
> được tiền. Không cần thực hiện giao dịch ngân hàng thật để kiểm thử
> chức năng quản trị.

### Bước 6 -- Kiểm tra đăng xuất và phân quyền

1.  Nhấn **Đăng xuất**.
2.  Truy cập lại `/admin/dashboard`.
3.  Thử gọi API quản trị khi không có phiên đăng nhập, ví dụ
    `GET /api/admin/products`.

**Mong đợi:** Người chưa đăng nhập bị chuyển về trang đăng nhập; API
quản trị từ chối yêu cầu chưa xác thực (HTTP 401).

------------------------------------------------------------------------

## 🔌 7. CÁC API QUẢN TRỊ CHÍNH

Các API quản trị yêu cầu cookie phiên Admin hợp lệ, ngoại trừ API đăng
nhập và đăng xuất.

  -------------------------------------------------------------------------------
  Phương thức             Endpoint                        Chức năng
  ----------------------- ------------------------------- -----------------------
  `POST`                  `/api/admin/login`              Đăng nhập Admin

  `GET`                   `/api/admin/me`                 Kiểm tra phiên đăng
                                                          nhập

  `POST`                  `/api/admin/logout`             Đăng xuất

  `GET`                   `/api/admin/products`           Lấy danh sách sản phẩm

  `POST`                  `/api/admin/products`           Thêm sản phẩm

  `PATCH`                 `/api/admin/products/:id`       Cập nhật sản phẩm

  `DELETE`                `/api/admin/products/:id`       Xóa sản phẩm

  `GET`                   `/api/admin/categories`         Lấy danh mục trong
                                                          Admin

  `POST`                  `/api/admin/categories`         Thêm danh mục

  `PATCH`                 `/api/admin/categories/:slug`   Cập nhật danh mục

  `DELETE`                `/api/admin/categories/:slug`   Xóa danh mục

  `POST`                  `/api/admin/upload-image`       Tải ảnh sản phẩm/logo

  `GET`                   `/api/admin/analytics`          Lấy dữ liệu thống kê

  `GET`                   `/api/admin/orders`             Lấy danh sách đơn hàng

  `PATCH`                 `/api/admin/orders/:id`         Cập nhật thông
                                                          tin/trạng thái đơn
  -------------------------------------------------------------------------------

Một số API công khai phục vụ Menu:

  Phương thức   Endpoint                  Chức năng
  ------------- ------------------------- ----------------------------
  `GET`         `/api/products`           Lấy sản phẩm đang bán
  `GET`         `/api/categories`         Lấy danh mục đang hiển thị
  `GET`         `/api/catalog/products`   Lấy catalog sản phẩm
  `POST`        `/api/customer/orders`    Tạo đơn hàng từ phía khách
  `GET`         `/api/health`             Kiểm tra Backend

------------------------------------------------------------------------

## 🌐 8. TRIỂN KHAI

Dự án được cấu hình theo mô hình tách Frontend và Backend:

``` text
Khách hàng / Giảng viên
          │
          ▼
     Vercel (React)
          │
          │ /api/* và /uploads/*
          ▼
     Railway (Express API)
          │
          ▼
       SQLite
```

-   **Vercel:** triển khai giao diện React.
-   **Railway:** chạy Backend Express và xử lý API.
-   **SQLite:** lưu tài khoản Admin, sản phẩm, danh mục và đơn hàng.
-   **Railway Volume:** lưu database và ảnh tải lên để dữ liệu được duy
    trì qua các lần khởi động lại.

Đường dẫn Backend Production được cấu hình trong `vercel.json`. Frontend
gửi request qua các đường dẫn `/api` và `/uploads`.

------------------------------------------------------------------------

## ⚠️ 9. LƯU Ý KHI ĐÁNH GIÁ

1.  Nên dùng dữ liệu có tiền tố `TEST -` để dễ nhận biết dữ liệu kiểm
    thử.
2.  Không xóa hoặc sửa các sản phẩm/danh mục gốc nếu chưa được nhóm đồng
    ý.
3.  Không thực hiện thanh toán ngân hàng thật chỉ để minh họa.
4.  Chỉ xác nhận thanh toán sau khi đã kiểm tra giao dịch thực tế.
5.  Khi kết thúc, xóa sản phẩm kiểm thử trước, sau đó xóa danh mục kiểm
    thử nếu danh mục không còn sản phẩm liên kết.
6.  Nếu website không tải được dữ liệu, kiểm tra Backend qua
    `/api/health`.
7.  Không chia sẻ file `.env`, mật khẩu, cookie phiên hoặc JWT secret.

------------------------------------------------------------------------

::: {align="center"}
**TANCA COFFEE -- Automatic Menu System**

*README và hướng dẫn kiểm thử dành cho giảng viên.*
:::
