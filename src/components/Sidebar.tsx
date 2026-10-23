import { NavLink } from "react-router-dom";
import { LayoutDashboard, ShieldCheck, Users, Megaphone, Wallet, Car, LifeBuoy, Gift, RefreshCw, Building2, Smartphone } from "lucide-react";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/identity-verification", label: "Identity Verification", icon: ShieldCheck },
  { to: "/community-verification", label: "Community Verification", icon: Users },
  { to: "/add-community", label: "Add Community", icon: Building2 },
  { to: "/payments", label: "Payments", icon: Wallet },
  { to: "/direct-pay-reviews", label: "Direct-Pay Reviews", icon: Smartphone },
  { to: "/rides", label: "Rides", icon: Car },
  { to: "/referrals", label: "Referrals", icon: Gift },
  { to: "/support", label: "Help & Support", icon: LifeBuoy },
  { to: "/broadcast", label: "Broadcast", icon: Megaphone },
  { to: "/app-update", label: "App Update", icon: RefreshCw },
];

export default function Sidebar() {
  return (
    <aside className="w-[216px] min-h-screen bg-[#1B2B4A] flex flex-col flex-shrink-0">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🚌</span>
          <span className="text-white text-lg font-bold tracking-tight">Ridepool</span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 px-3 space-y-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-[#F5C518] text-[#1B2B4A]"
                  : "text-white/70 hover:text-white hover:bg-white/10"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={18} className={isActive ? "text-[#1B2B4A]" : "text-white/60"} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
