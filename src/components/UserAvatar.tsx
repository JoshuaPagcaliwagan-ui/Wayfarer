import React from 'react';
import { getUserInitials } from '../utils/travelLogic';

interface UserAvatarProps {
  firstName?: string;
  lastName?: string;
  username?: string;
  photoBase64?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  firstName,
  lastName,
  username,
  photoBase64,
  size = 'md',
  className = '',
}) => {
  const initials = getUserInitials(firstName, lastName, username);
  const hasPhoto = Boolean(photoBase64 && photoBase64.startsWith('data:image/'));

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 flex items-center justify-center font-semibold bg-[#0F292E] text-[#F8F7F4] select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      {hasPhoto ? (
        <img
          src={photoBase64}
          alt={`${firstName || username || 'Traveler'} avatar`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
};
