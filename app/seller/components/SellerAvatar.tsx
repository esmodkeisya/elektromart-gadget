"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { PROFILE_UPDATED_EVENT, type ProfileUpdateData } from "@/lib/localAuth";

export default function SellerAvatar({ className = "h-9 w-9" }: { className?: string }) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const loadAvatar = () => {
      void api<{ profile: { avatar_url?: string | null } }>("/api/profile")
        .then(({ profile }) => {
          if (mounted) setAvatarUrl(profile.avatar_url ?? null);
        })
        .catch(() => {
          if (mounted) setAvatarUrl(null);
        });
    };
    const handleProfileUpdated = (event: Event) => {
      const profile = (event as CustomEvent<ProfileUpdateData>).detail;
      if (profile && Object.hasOwn(profile, "avatar_url")) {
        setAvatarUrl(profile.avatar_url ?? null);
      } else {
        loadAvatar();
      }
    };

    loadAvatar();
    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    return () => {
      mounted = false;
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    };
  }, []);

  if (avatarUrl) {
    return <img src={avatarUrl} alt="Profil seller" onError={() => setAvatarUrl(null)} className={`rounded-full object-cover ${className}`} />;
  }

  return (
    <span className={`inline-flex overflow-hidden rounded-full bg-[#dbe7ff] ${className}`} aria-hidden>
      <svg viewBox="0 0 36 36" className="h-full w-full">
        <circle cx="18" cy="18" r="18" fill="#C9D8F8" />
        <circle cx="18" cy="14" r="6.2" fill="#F4C7A8" />
        <path d="M8 32c1.6-7 6.2-10.5 10-10.5S26.4 25 28 32" fill="#0A1C47" />
        <path d="M10.5 13.5c2.2-4.2 12.8-4.2 15 0-2.4-5.8-12.6-5.8-15 0Z" fill="#1B2A4A" />
      </svg>
    </span>
  );
}
