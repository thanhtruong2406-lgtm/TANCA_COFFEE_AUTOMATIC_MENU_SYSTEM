import React, { useEffect, useState } from "react";
import AdminDashboard from "./stages/ST4_Admin/AdminDashboard.jsx";
import EntryPage from "./stages/ST0_Entry/EntryPage.jsx";
import CustomerApp from "./CustomerApp.jsx";
import AdminLoginPage from "./stages/ST4_Admin/AdminLoginPage.jsx";

// Điều hướng ở cấp hệ thống, không can thiệp luồng bên trong Menu cũ.
function getCurrentPage() {
  const path = window.location.pathname;

  if (path === "/menu") return "menu";
  if (path === "/admin/login") return "admin-login";
  if (path === "/admin/dashboard") return "admin-dashboard";

  return "entry";
}

export default function App() {
  const [currentPage, setCurrentPage] = useState(getCurrentPage);

  const navigate = (path) => {
    window.history.pushState({}, "", path);
    setCurrentPage(getCurrentPage());
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    const handlePopState = () => setCurrentPage(getCurrentPage());
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  if (currentPage === "menu") {
    return <CustomerApp />;
  }

  if (currentPage === "admin-login") {
    return (
      <AdminLoginPage
        onBack={() => navigate("/")}
        onLogin={() => navigate("/admin/dashboard")}
      />
    );
  }
  // Chỉ Admin có phiên hợp lệ mới xem được Dashboard
  if (currentPage === "admin-dashboard") {
    return <AdminDashboard onLogout={() => navigate("/")} />;
  }

  return (
    <EntryPage
      onSelectMenu={() => navigate("/menu")}
      onSelectAdmin={() => navigate("/admin/login")}
    />
  );
}
