import React, { useState } from 'react';
import { Compass } from 'lucide-react';
import type { CoverKey } from '../types/travel';

const COVER_URLS: Record<CoverKey, string> = {
  coastal: '/src/assets/images/hero_coastal_journey_1796232572048.jpg',
  kyoto: '/src/assets/images/trip_card_kyoto_1796232571510.jpg',
  alpine: '/src/assets/images/trip_card_alpine_1796232571957.jpg',
};

interface TripCoverImageProps {
  coverKey: CoverKey;
  alt: string;
  className?: string;
}

export const TripCoverImage: React.FC<TripCoverImageProps> = ({
  coverKey,
  alt,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`bg-gradient-to-br from-[#0F292E] via-[#1C474F] to-[#D95D39]/75 flex items-center justify-center text-[#F8F7F4]/80 ${className}`}
      >
        <Compass className="w-8 h-8" />
      </div>
    );
  }

  return (
    <img
      src={COVER_URLS[coverKey] || COVER_URLS.coastal}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};
