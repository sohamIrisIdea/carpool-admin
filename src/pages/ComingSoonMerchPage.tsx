import logo from "../assets/logo.png";

export default function ComingSoonMerchPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md text-center">
        <div className="flex items-center justify-center gap-2 mb-8">
          <img src={logo} alt="" className="w-10 h-10 rounded-xl" />
          <span className="text-2xl font-bold text-[#1B2B4A]">CommuneRide</span>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
          <h1 className="text-xl font-bold text-gray-900 mb-2">Merchandise store coming soon!</h1>
          <p className="text-gray-500 text-sm">
            Redeem your points for merch here once it launches.
          </p>
        </div>
      </div>
    </div>
  );
}
