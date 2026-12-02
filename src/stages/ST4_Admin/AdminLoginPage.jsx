import React, { useState } from "react";
import { Coffee, LockKeyhole, ArrowLeft, UserRound } from "lucide-react";

export default function AdminLoginPage({ onBack, onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    // Xóa thông báo trước đó
    setMessage("");
    setLoading(true);

    try {
      // Gửi thông tin đăng nhập đến backend TANCA
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      // Đọc phản hồi dưới dạng văn bản trước
      const responseText = await response.text();

      console.log("Login HTTP Status:", response.status);
      console.log("Response có dữ liệu:", responseText.length > 0);

      let data = null;

      // Kiểm tra phản hồi có phải JSON hợp lệ không
      if (responseText.trim()) {
        try {
          data = JSON.parse(responseText);
        } catch {
          throw new Error(
            `Máy chủ trả về dữ liệu không hợp lệ (HTTP ${response.status})`,
          );
        }
      }

      // Kiểm tra mã HTTP
      if (!response.ok) {
        throw new Error(
          data?.message || `Đăng nhập thất bại (HTTP ${response.status})`,
        );
      }

      // Không cho đăng nhập nếu phản hồi rỗng
      if (!data || data.success !== true) {
        throw new Error(
          `Máy chủ không xác nhận đăng nhập (HTTP ${response.status})`,
        );
      }

      // Trường hợp đăng nhập thất bại
      if (!response.ok) {
        throw new Error(data.message || "Đăng nhập thất bại");
      }

      // Backend xác thực thành công -> vào Dashboard
      onLogin();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8F1E7] px-4 py-10">
      <div className="w-full max-w-md rounded-[28px] border border-[#E6D6C5] bg-[#FFFCF8] p-8 shadow-xl">
        <button
          type="button"
          onClick={onBack}
          className="mb-7 flex items-center gap-2 text-sm text-[#92745C] hover:text-[#6B4F3A]"
        >
          <ArrowLeft size={18} />
          Trở về
        </button>

        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#6B4F3A] text-white">
            <Coffee size={30} />
          </div>

          <h1 className="text-2xl font-bold text-[#6B4F3A]">TANCA ADMIN</h1>

          <p className="mt-2 text-sm text-[#A08368]">
            Đăng nhập hệ thống quản trị
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="admin-username"
              className="mb-2 block text-sm font-medium text-[#6B4F3A]"
            >
              Tên đăng nhập
            </label>

            <div className="relative">
              <UserRound
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-[#A08368]"
              />
              <input
                id="admin-username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
                autoComplete="username"
                className="w-full rounded-xl border border-[#E3D1BD] bg-white py-3 pl-11 pr-4 outline-none focus:border-[#6B4F3A]"
                placeholder="Nhập tên đăng nhập"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-2 block text-sm font-medium text-[#6B4F3A]"
            >
              Mật khẩu
            </label>

            <div className="relative">
              <LockKeyhole
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-[#A08368]"
              />
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                autoComplete="current-password"
                className="w-full rounded-xl border border-[#E3D1BD] bg-white py-3 pl-11 pr-4 outline-none focus:border-[#6B4F3A]"
                placeholder="Nhập mật khẩu"
              />
            </div>
          </div>

          {message && (
            <p
              role="status"
              className="rounded-lg bg-[#F5E8D8] p-3 text-sm text-[#76543C]"
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#6B4F3A] py-3 font-semibold text-white disabled:opacity-50"
          >
            {loading ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </form>
      </div>
    </main>
  );
}
