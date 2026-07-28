import { Construction } from "lucide-react";

export default function DashboardPage() {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[calc(100vh-56px)] gap-4">
      <div className="w-16 h-16 rounded-2xl bg-[#1B2B4A]/10 flex items-center justify-center">
        <Construction size={32} className="text-[#1B2B4A]" />
      </div>
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
      <p className="text-gray-500 text-sm">Coming soon</p>
    </div>
  );
}
