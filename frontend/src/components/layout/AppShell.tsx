import React, { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Bell,
  BookHeart,
  CalendarHeart,
  ChevronLeft,
  ChevronRight,
  FileHeart,
  Globe,
  HeartHandshake,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  MessageCircleHeart,
  Search,
  Settings,
  Utensils,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../lib/api";
import { LANGUAGES, cn } from "../../lib/utils";
import type { NotificationItem } from "../../types";
import { Badge } from "../ui/Primitives";
import { HarmoniaLogo } from "./HarmoniaLogo";

const NAV_ITEMS = [
  { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
  { label: "Cycle Tracker", path: "/cycle", icon: CalendarHeart },
  { label: "AI Companion", path: "/companion", icon: MessageCircleHeart },
  { label: "Mood Journal", path: "/mood", icon: BookHeart },
  { label: "Nutrition & Diet", path: "/nutrition", icon: Utensils },
  { label: "Wellness Tracker", path: "/wellness", icon: Activity },
  { label: "Health Insights", path: "/insights", icon: LineChart },
  { label: "Health Records", path: "/records", icon: FileHeart },
  { label: "Partner Connect", path: "/partner", icon: HeartHandshake },
  { label: "Settings", path: "/settings", icon: Settings },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, language, setLanguage, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Global search
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{ type: string; title: string; subtitle: string; route: string }>>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Notifications
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const notifRef = useRef<HTMLDivElement>(null);

  // Profile menu
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const loadNotifications = async () => {
    try {
      const res = await apiRequest<{ notifications: NotificationItem[] }>("/api/notifications");
      setNotifications(res.notifications || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [location.pathname]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{ results: Array<{ type: string; title: string; subtitle: string; route: string }> }>(
          `/api/search?q=${encodeURIComponent(q)}`
        );
        setSearchResults(res.results || []);
        setSearchOpen(true);
      } catch {
        setSearchResults([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkAllRead = async () => {
    await apiRequest("/api/notifications/read-all", { method: "POST" });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const handleNotifClick = async (n: NotificationItem) => {
    if (!n.is_read) {
      await apiRequest(`/api/notifications/${n.id}/read`, { method: "POST" });
      setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, is_read: true } : item)));
    }
    setNotifOpen(false);
    if (n.action_route) navigate(n.action_route);
  };

  const initials = (user?.full_name || "H")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#26232B] flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col border-r border-[#EBE6F2] bg-white/95 backdrop-blur-sm sticky top-0 h-screen transition-all duration-200 z-30 shrink-0",
          collapsed ? "w-[78px]" : "w-[252px]"
        )}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#F2EEF8]">
          <HarmoniaLogo collapsed={collapsed} size="sm" />
          <button
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-xl text-[#5E5768] hover:bg-[#F5F1EC] hover:text-[#26232B] transition"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150",
                    isActive
                      ? "bg-gradient-to-r from-[#F3EFFD] to-[#FAF0F3]/60 text-[#664BB3] shadow-xs border border-[#E5DCFA]"
                      : "text-[#5E5768] hover:bg-[#F5F1EC]/80 hover:text-[#26232B]",
                    collapsed && "justify-center px-2"
                  )
                }
                title={collapsed ? item.label : undefined}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="p-3 m-3 rounded-2xl bg-gradient-to-br from-[#F3EFFD] to-[#FAF0F3] border border-[#E8DFF6]">
            <p className="text-xs font-medium text-[#26232B]">Your privacy comes first</p>
            <p className="text-[11px] text-[#5E5768] mt-0.5 leading-relaxed">
              Your logs and AI chats stay private unless you explicitly choose to share.
            </p>
          </div>
        )}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-[#26232B]/30 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="fixed inset-y-0 left-0 w-72 bg-white border-r border-[#EBE6F2] flex flex-col shadow-elevated z-10"
            >
              <div className="h-16 px-4 flex items-center justify-between border-b border-[#F2EEF8]">
                <HarmoniaLogo size="sm" />
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-xl text-[#5E5768] hover:bg-[#F5F1EC]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={({ isActive }) =>
                        cn(
                          "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
                          isActive
                            ? "bg-[#F3EFFD] text-[#664BB3] border border-[#E5DCFA]"
                            : "text-[#5E5768] hover:bg-[#F5F1EC]"
                        )
                      }
                    >
                      <Icon className="w-[18px] h-[18px]" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 sticky top-0 z-20 bg-[#FAF9F6]/90 backdrop-blur-md border-b border-[#EBE6F2] px-4 lg:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-xl bg-white border border-[#EBE6F2] text-[#26232B]"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Search */}
            <div ref={searchRef} className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#8B8396] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
                placeholder="Search pages, symptoms, meals, medicines..."
                className="w-full rounded-xl border border-[#E6E0EE] bg-white pl-10 pr-3.5 py-2 text-sm text-[#26232B] placeholder:text-[#8B8396] focus:border-[#8065C7] focus:outline-none focus:ring-2 focus:ring-[#A78BFA]/20 transition"
              />
              {searchOpen && searchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white border border-[#EBE6F2] shadow-elevated py-2 z-40 max-h-80 overflow-y-auto">
                  {searchResults.map((res, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery("");
                        navigate(res.route);
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#FAF8FD] flex items-center justify-between gap-3 transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#26232B] truncate">{res.title}</p>
                        <p className="text-xs text-[#5E5768] truncate">{res.subtitle}</p>
                      </div>
                      <Badge tone="neutral">{res.type}</Badge>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {user?.is_demo && (
              <Badge tone="lavender" className="hidden md:inline-flex">
                Demo Mode
              </Badge>
            )}

            {/* Language Selector */}
            <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-[#E6E0EE] bg-white px-2.5 py-1.5">
              <Globe className="w-3.5 h-3.5 text-[#8065C7]" />
              <select
                aria-label="Preferred language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="bg-transparent text-xs font-medium text-[#26232B] focus:outline-none cursor-pointer"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative p-2 rounded-xl border border-[#E6E0EE] bg-white text-[#5E5768] hover:text-[#26232B] hover:border-[#C7B8EA] transition"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#8065C7] text-white text-[10px] font-semibold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-[#EBE6F2] shadow-elevated p-4 z-40"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-serif text-base text-[#26232B]">Notifications</h4>
                      {unreadCount > 0 && (
                        <button
                          onClick={handleMarkAllRead}
                          className="text-xs font-medium text-[#8065C7] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[#5E5768] py-4 text-center">You're all caught up.</p>
                    ) : (
                      <div className="space-y-2 max-h-72 overflow-y-auto">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            onClick={() => handleNotifClick(n)}
                            className={cn(
                              "w-full text-left p-3 rounded-xl border transition",
                              n.is_read
                                ? "bg-[#FAF9F6] border-[#F0ECF6]"
                                : "bg-[#F3EFFD]/60 border-[#DED2FA]"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#26232B]">{n.title}</span>
                              {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#8065C7]" />}
                            </div>
                            <p className="text-xs text-[#5E5768] mt-1 leading-relaxed">{n.message}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Settings Shortcut */}
            <button
              onClick={() => navigate("/settings")}
              aria-label="Settings shortcut"
              className="hidden sm:flex p-2 rounded-xl border border-[#E6E0EE] bg-white text-[#5E5768] hover:text-[#26232B] hover:border-[#C7B8EA] transition"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* User Avatar */}
            <div ref={profileRef} className="relative">
              <button
                onClick={() => setProfileMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-xl border border-[#E6E0EE] bg-white pl-1.5 pr-2.5 py-1 hover:border-[#C7B8EA] transition"
              >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#A78BFA] to-[#D9A6B5] text-white text-xs font-semibold flex items-center justify-center">
                  {initials}
                </div>
                <span className="hidden md:inline text-xs font-medium text-[#26232B] max-w-[110px] truncate">
                  {user?.full_name?.split(" ")[0]}
                </span>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#EBE6F2] shadow-elevated p-2 z-40">
                  <div className="px-3 py-2 border-b border-[#F2EEF8] mb-1">
                    <p className="text-xs font-semibold text-[#26232B] truncate">{user?.full_name}</p>
                    <p className="text-[11px] text-[#5E5768] truncate">{user?.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate("/settings");
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs text-[#26232B] hover:bg-[#F5F1EC] flex items-center gap-2"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#8065C7]" /> Account & Privacy Settings
                  </button>
                  <button
                    onClick={() => {
                      setProfileMenuOpen(false);
                      logout();
                      navigate("/auth");
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs text-[#9E3F5A] hover:bg-[#FAF0F3] flex items-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-[1400px] w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {children}
          </motion.div>
        </main>

        {/* Mobile Bottom Quick Bar */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-[#EBE6F2] px-2 py-1.5 flex items-center justify-around z-30">
          {[
            { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
            { label: "Cycle", path: "/cycle", icon: CalendarHeart },
            { label: "Harmonia", path: "/companion", icon: MessageCircleHeart },
            { label: "Mood", path: "/mood", icon: BookHeart },
            { label: "Wellness", path: "/wellness", icon: Activity },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-medium transition",
                    isActive ? "text-[#8065C7]" : "text-[#5E5768]"
                  )
                }
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
