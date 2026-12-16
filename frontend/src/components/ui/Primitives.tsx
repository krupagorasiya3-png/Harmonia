import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "../../lib/utils";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  hover?: boolean;
}

export const Card: React.FC<CardProps> = ({ children, className, hover = false, ...rest }) => (
  <div
    className={cn(
      "rounded-2xl bg-white border border-[#EBE6F2] shadow-soft",
      hover && "transition-all duration-200 hover:shadow-card hover:-translate-y-0.5",
      className
    )}
    {...rest}
  >
    {children}
  </div>
);

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "soft";
  size?: "sm" | "md" | "lg";
}

export const Button: React.FC<ButtonProps> = ({
  variant = "primary",
  size = "md",
  className,
  children,
  ...rest
}) => {
  const variants = {
    primary:
      "bg-gradient-to-r from-[#8065C7] to-[#987CE8] text-white shadow-sm hover:shadow-md hover:brightness-105 active:scale-[0.99]",
    secondary:
      "bg-white text-[#26232B] border border-[#E4DDF0] hover:bg-[#FAF8FD] hover:border-[#C7B8EA]",
    soft: "bg-[#F3EFFD] text-[#664BB3] hover:bg-[#EAE3FB]",
    ghost: "bg-transparent text-[#5E5768] hover:bg-[#F5F1EC] hover:text-[#26232B]",
    danger: "bg-[#FAF0F3] text-[#9E3F5A] border border-[#EBCBD5] hover:bg-[#F5E0E7]",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-xs rounded-xl",
    md: "px-4 py-2.5 text-sm rounded-xl",
    lg: "px-5 py-3 text-sm rounded-2xl",
  };

  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
        variants[variant],
        sizes[size],
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
};

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  children: React.ReactNode;
  tone?: "lavender" | "sage" | "rose" | "blush" | "neutral" | "amber";
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, tone = "lavender", className, ...rest }) => {
  const tones = {
    lavender: "bg-[#F3EFFD] text-[#6A4FB6] border-[#E4DAFA]",
    sage: "bg-[#EEF3EC] text-[#4C6645] border-[#D9E5D5]",
    rose: "bg-[#FAF0F3] text-[#9C4A63] border-[#EED3DC]",
    blush: "bg-[#F5DCE7]/60 text-[#7A3F57] border-[#ECC8D8]",
    neutral: "bg-[#F5F1EC] text-[#5E5768] border-[#E6DFD6]",
    amber: "bg-[#FDF6E9] text-[#8E6220] border-[#F1DFBA]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tones[tone],
        className
      )}
      {...rest}
    >
      {children}
    </span>
  );
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-lg",
}) => (
  <AnimatePresence>
    {open && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-[#26232B]/30 backdrop-blur-[2px]"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.18 }}
          className={cn(
            "relative z-10 w-full rounded-3xl bg-white border border-[#EBE6F2] shadow-elevated p-6 max-h-[90vh] overflow-y-auto",
            maxWidth
          )}
        >
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h3 className="font-serif text-xl text-[#26232B]">{title}</h3>
              {subtitle && <p className="text-sm text-[#5E5768] mt-0.5">{subtitle}</p>}
            </div>
            <button
              onClick={onClose}
              aria-label="Close dialog"
              className="rounded-xl p-1.5 text-[#5E5768] hover:bg-[#F5F1EC] hover:text-[#26232B] transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          {children}
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({ className, ...props }) => (
  <input
    className={cn(
      "w-full rounded-xl border border-[#E4DDF0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#26232B] placeholder:text-[#8B8396] focus:border-[#8065C7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A78BFA]/20 transition",
      className
    )}
    {...props}
  />
);

export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({ className, ...props }) => (
  <textarea
    className={cn(
      "w-full rounded-xl border border-[#E4DDF0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#26232B] placeholder:text-[#8B8396] focus:border-[#8065C7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A78BFA]/20 transition",
      className
    )}
    {...props}
  />
);

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({ className, ...props }) => (
  <select
    className={cn(
      "w-full rounded-xl border border-[#E4DDF0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#26232B] focus:border-[#8065C7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A78BFA]/20 transition",
      className
    )}
    {...props}
  />
);

export const Switch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
}> = ({ checked, onChange, disabled, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={cn(
      "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#A78BFA]/30 disabled:opacity-50",
      checked ? "bg-[#8065C7]" : "bg-[#DDD6E8]"
    )}
  >
    <span
      className={cn(
        "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200",
        checked ? "translate-x-5" : "translate-x-0"
      )}
    />
  </button>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-10 px-6 rounded-2xl border border-dashed border-[#E2DAEE] bg-[#FAF9F6]">
    <div className="w-11 h-11 rounded-2xl bg-[#F3EFFD] text-[#8065C7] flex items-center justify-center mb-3">
      {icon}
    </div>
    <h4 className="font-medium text-sm text-[#26232B]">{title}</h4>
    <p className="text-xs text-[#5E5768] mt-1 max-w-sm leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const SkeletonCard: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn("rounded-2xl bg-white border border-[#EBE6F2] p-5 animate-pulse", className)}>
    <div className="h-4 w-1/3 bg-[#EFEBF6] rounded mb-3" />
    <div className="h-7 w-1/2 bg-[#F5F1EC] rounded mb-2" />
    <div className="h-3 w-2/3 bg-[#F5F1EC] rounded" />
  </div>
);
