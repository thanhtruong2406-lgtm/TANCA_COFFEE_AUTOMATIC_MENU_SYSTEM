
import React from "react";
import {
  Coffee,
  ShieldCheck,
  ArrowRight,
  Leaf,
} from "lucide-react";

// Trang đầu tiên: chọn hệ thống Menu hoặc Admin
export default function EntryPage({ onSelectMenu, onSelectAdmin }) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#F8F1E7] text-[#644832]">
      {/* Họa tiết trang trí */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#EBD7BD]/60 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[#E9D1C6]/60 blur-3xl" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-5 py-12">
        {/* Logo và lời chào */}
        <header className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#6B4F3A] text-white shadow-lg">
            <Coffee size={32} strokeWidth={1.6} />
          </div>

          <h1 className="text-4xl font-bold tracking-[0.12em] md:text-5xl">
            TANCA COFFEE
          </h1>

          <p className="mt-3 italic text-[#A08269]">
            A warm cup, a calm moment.
          </p>

          <h2 className="mt-7 text-xl font-semibold md:text-2xl">
            Chào mừng đến với TANCA
          </h2>

          <p className="mt-2 text-sm text-[#91745D]">
            Vui lòng chọn hệ thống bạn muốn truy cập
          </p>
        </header>

        {/* Hai lựa chọn chính */}
        <section className="mx-auto grid w-full max-w-4xl gap-6 md:grid-cols-2">
          {/* Menu khách hàng */}
          <button
            type="button"
            onClick={onSelectMenu}
            className="group rounded-[28px] border border-[#E2D0BC] bg-[#FFFCF8] p-7 text-left shadow-[0_12px_36px_rgba(100,72,50,0.08)] transition-all duration-300 hover:-translate-y-2 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-[#D8BDA1]"
          >
            <div className="mb-6 flex h-44 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F4E1C6] to-[#E9C7A5]">
              <div className="flex flex-col items-center gap-3">
                <Coffee size={66} strokeWidth={1.2} />
                <span className="text-xs tracking-[0.25em]">
                  CUSTOMER EXPERIENCE
                </span>
              </div>
            </div>

            <div className="mb-3 flex items-center gap-2">
              <Leaf size={20} />
              <h3 className="text-2xl font-bold">MENU</h3>
            </div>

            <p className="min-h-14 text-sm leading-6 text-[#927A65]">
              Khám phá thực đơn, tùy chỉnh đồ uống và đặt món tại
              TANCA COFFEE.
            </p>

            <div className="mt-6 flex items-center justify-between rounded-full bg-[#6B4F3A] px-5 py-3 text-white">
              <span className="font-medium">Khám phá Menu</span>
              <ArrowRight
                size={19}
                className="transition-transform group-hover:translate-x-1"
              />
            </div>
          </button>

          {/* Trang dành cho Admin */}
          <button
            type="button"
            onClick={onSelectAdmin}
            className="group rounded-[28px] border border-[#E2D0BC] bg-[#FFFCF8] p-7 text-left shadow-[0_12px_36px_rgba(100,72,50,0.08)] transition-all duration-300 hover:-translate-y-2 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-[#D8BDA1]"
          >
            <div className="mb-6 flex h-44 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E6D8C8] to-[#D7C0A7]">
              <div className="flex flex-col items-center gap-3">
                <ShieldCheck size={66} strokeWidth={1.2} />
                <span className="text-xs tracking-[0.25em]">
                  MANAGEMENT SYSTEM
                </span>
              </div>
            </div>

            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck size={20} />
              <h3 className="text-2xl font-bold">ADMIN</h3>
            </div>

            <p className="min-h-14 text-sm leading-6 text-[#927A65]">
              Đăng nhập hệ thống quản lý, thêm sản phẩm và xử lý đơn
              hàng của quán.
            </p>

            <div className="mt-6 flex items-center justify-between rounded-full bg-[#6B4F3A] px-5 py-3 text-white">
              <span className="font-medium">Đăng nhập Admin</span>
              <ArrowRight
                size={19}
                className="transition-transform group-hover:translate-x-1"
              />
            </div>
          </button>
        </section>

        <footer className="mt-10 text-center text-xs text-[#A58B75]">
          © TANCA COFFEE — Japanese-inspired Coffee Experience
        </footer>
      </div>
    </main>
  );
}
