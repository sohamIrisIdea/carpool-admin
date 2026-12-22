import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { LayoutDashboard, UserCog, Megaphone, Wallet, Car, LifeBuoy, Gift, RefreshCw, Building2, Sparkles, FolderKanban } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/logo.png";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;
const POLL_INTERVAL_MS = 20000;

type PendingKey = "users" | "communities" | "support";

const navItems: { to: string; label: string; icon: typeof LayoutDashboard; pendingKey?: PendingKey }[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/users", label: "Users", icon: UserCog, pendingKey: "users" },
  { to: "/communities", label: "Communities", icon: Building2, pendingKey: "communities" },
  { to: "/community-folder", label: "Community Folder", icon: FolderKanban },
  { to: "/payments", label: "Payments", icon: Wallet },
  { to: "/rides", label: "Rides", icon: Car },
  { to: "/referrals", label: "Referrals", icon: Gift },
  { to: "/support", label: "Help & Support", icon: LifeBuoy, pendingKey: "support" },
  { to: "/broadcast", label: "Broadcast", icon: Megaphone },
  { to: "/app-update", label: "App Update", icon: RefreshCw },
  { to: "/splash-screen", label: "Splash Screen", icon: Sparkles },
];

export default function Sidebar() {
  const { session } = useAuth();
  const [pendingCounts, setPendingCounts] = useState<Record<PendingKey, number>>({
    users: 0,
    communities: 0,
    support: 0,
  });

  useEffect(() => {
    if (!session?.token) return;
    let cancelled = false;

    async function poll() {
      try {
        const res = await fetch(`${SITE_URL}/admin/pending-counts?sessionToken=${encodeURIComponent(session!.token)}`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled) {
          setPendingCounts({
            users: data.users ?? 0,
            communities: data.communities ?? 0,
            support: data.support ?? 0,
          });
        }
      } catch {
        // non-fatal — badges just stay as-is until the next poll
      }
    }

    poll();
    const interval = setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [session?.token]);

  return (
    <aside className="w-[216px] min-h-screen bg-[#1B2B4A] flex flex-col flex-shrink-0">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <img src={logo} alt="" className="w-8 h-8 rounded-lg" />
          <span className="text-white text-lg font-bold tracking-tight">CommuneRide</span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 px-3 space-y-1">
        {navItems.map(({ to, label, icon: Icon, pendingKey }) => {
          const count = pendingKey ? pendingCounts[pendingKey] : 0;
          return (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#F5C518] text-[#1B2B4A]"
                    : "text-white/70 hover:text-white hover:bg-white/10"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative flex-shrink-0">
                    <Icon size={18} className={isActive ? "text-[#1B2B4A]" : "text-white/60"} />
                    {count > 0 && (
                      <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-500 ring-2 ring-[#1B2B4A]" />
                    )}
                  </span>
                  {label}
                  {count > 0 && (
                    <span className="ml-auto text-[10px] font-semibold bg-red-500 text-white rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                      {count > 99 ? "99+" : count}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
