import React from "react";

export const HarmoniaLogo: React.FC<{ collapsed?: boolean; size?: "sm" | "md" | "lg" }> = ({
  collapsed = false,
  size = "md",
}) => {
  const iconSize = size === "lg" ? "w-10 h-10" : size === "sm" ? "w-8 h-8" : "w-9 h-9";
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`${iconSize} rounded-2xl bg-gradient-to-br from-[#A78BFA] via-[#8065C7] to-[#D9A6B5] flex items-center justify-center shadow-sm shrink-0`}
      >
        <svg viewBox="0 0 32 32" className="w-5 h-5 text-white" fill="none">
          <path
            d="M16 5C12.5 9 10 12.8 10 17C10 20.866 12.686 24 16 24C19.314 24 22 20.866 22 17C22 12.8 19.5 9 16 5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16 12C14.2 14.5 13.5 16.5 13.5 18.5C13.5 20.2 14.6 21.5 16 21.5C17.4 21.5 18.5 20.2 18.5 18.5C18.5 16.5 17.8 14.5 16 12Z"
            fill="currentColor"
            fillOpacity="0.35"
          />
          <path
            d="M8 25.5C10.5 26.8 13.2 27.5 16 27.5C18.8 27.5 21.5 26.8 24 25.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!collapsed && (
        <div className="leading-none">
          <span className="font-serif text-xl tracking-wide text-[#26232B] block">HARMONIA</span>
          <span className="text-[10px] tracking-[0.14em] uppercase text-[#8065C7] font-medium">
            Wellness Companion
          </span>
        </div>
      )}
    </div>
  );
};
