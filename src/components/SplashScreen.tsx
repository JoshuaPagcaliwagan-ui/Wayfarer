import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setFading(true), 1250);
    const t2 = window.setTimeout(() => onFinish(), 1550);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [onFinish]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0F292E] text-[#F8F7F4] transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center text-center px-6">
        <div className="w-24 h-24 rounded-3xl overflow-hidden bg-[#F8F7F4] p-2 shadow-xl">
          <img
            src="/src/assets/images/app_icon_wayfarer_1796232569140.jpg"
            alt="Wayfarer compass icon"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover rounded-2xl"
          />
        </div>
        <h1 className="mt-6 text-4xl font-bold tracking-tight font-display">Wayfarer</h1>
        <p className="mt-2 text-sm text-[#F8F7F4]/75 max-w-xs">
          Shared routes, daily itineraries, and kindred travelers.
        </p>
        <button
          type="button"
          onClick={onFinish}
          className="mt-8 text-xs font-medium text-[#F8F7F4]/70 hover:text-white underline underline-offset-4 min-h-[44px] px-4"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
