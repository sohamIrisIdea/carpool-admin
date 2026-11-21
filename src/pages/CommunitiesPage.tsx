import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Building2, ShieldCheck } from "lucide-react";
import AddCommunityPage from "./AddCommunityPage";
import CommunityVerificationPage from "./CommunityVerificationPage";

type TopTab = "communities" | "verification";

const TOP_TABS: { key: TopTab; label: string; icon: typeof Building2 }[] = [
  { key: "communities", label: "Communities", icon: Building2 },
  { key: "verification", label: "Community Verification", icon: ShieldCheck },
];

export default function CommunitiesPage() {
  const location = useLocation();
  const [tab, setTab] = useState<TopTab>("communities");

  // The "Edit" action from the Verification tab (and from CommunityDetailsPage)
  // navigates here with an `edit` state, which only the Communities tab's
  // form knows how to render — jump there so the edit form is visible.
  useEffect(() => {
    if ((location.state as { edit?: unknown } | null)?.edit) setTab("communities");
  }, [location.state]);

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

      {tab === "communities" ? <AddCommunityPage /> : <CommunityVerificationPage />}
    </div>
  );
}
