import { useState } from "react";
import { UserCog, ShieldCheck } from "lucide-react";
import UsersPage from "./UsersPage";
import IdentityVerificationPage from "./IdentityVerificationPage";

type TopTab = "users" | "verification";

const TOP_TABS: { key: TopTab; label: string; icon: typeof UserCog }[] = [
  { key: "users", label: "Users", icon: UserCog },
  { key: "verification", label: "Identity Verification", icon: ShieldCheck },
];

export default function UsersAndVerificationPage() {
  const [tab, setTab] = useState<TopTab>("users");

  return (
    <div>
      <div className="border-b border-gray-200 px-8 pt-6">
        <nav className="flex gap-1">
          {TOP_TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                tab === key
                  ? "border-[#1B2B4A] text-[#1B2B4A]"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </nav>
      </div>

      {tab === "users" ? <UsersPage /> : <IdentityVerificationPage />}
    </div>
  );
}
