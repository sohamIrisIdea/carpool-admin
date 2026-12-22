import { LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import logo from "../assets/logo.png";

export default function Header() {
  const { session, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const initials = session?.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) ?? "A";

  return (
    <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6 flex-shrink-0">
      {/* Left: page branding (kept empty — page title is in content area) */}
      <div className="flex items-center gap-2">
        <img src={logo} alt="" className="w-6 h-6 rounded-md" />
        <span className="text-base font-bold text-[#1B2B4A]">CommuneRide</span>
      </div>

      {/* Right: admin info */}
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium text-gray-700">{session?.name}</span>
        <div className="w-9 h-9 rounded-full bg-[#1B2B4A] flex items-center justify-center text-white text-sm font-semibold">
          {initials}
        </div>
        <button
          onClick={handleLogout}
          className="p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          title="Sign out"
        >
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
}
