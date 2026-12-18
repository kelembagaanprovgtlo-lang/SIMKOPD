import { useState } from 'react';

export function GorontaloLogo({ className = 'w-11 h-11' }: { className?: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} rounded-lg bg-[#0B2545] border border-[#E2B842] flex items-center justify-center text-[10px] font-bold text-[#E2B842]`}
        aria-label="Lambang Provinsi Gorontalo"
      >
        GTL
      </div>
    );
  }

  return (
    <img
      src="/assets/aistudio/provinsi_3ef3f1fb.png"
      alt="Lambang Pemerintah Provinsi Gorontalo"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-contain shrink-0 select-none`}
    />
  );
}
