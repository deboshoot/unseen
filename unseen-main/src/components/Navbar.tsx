import React, { useEffect, useState } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { User, LogOut } from "lucide-react";
import { supabase } from "@/supabaseClient";
import LanguageSwitcher from "./LanguageSwitcher";
import { useI18n } from "@/i18n/I18nProvider";
import { championshipCopy } from "@/i18n/championship-copy";
import { profileCopy } from "@/i18n/profile-copy";

const Navbar = () => {
  const location = useLocation();
  const { t, locale } = useI18n();
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  useEffect(() => { setProfileOpen(false); }, [location.pathname]);

  const navItems = [
    { label: t("nav.home"), path: "/" },
    { label: t("nav.arena"), path: "/arena" },
    { label: championshipCopy[locale].title, path: "/campionato" },
    { label: t("nav.gallery"), path: "/gallery" },
    { label: t("nav.rules"), path: "/regolamento" },
    { label: t("nav.submit"), path: "/submit" },
  ];

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    })();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  return (
    <motion.nav
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className="site-navbar fixed top-0 left-0 right-0 z-50"
    >
      <div className="site-navbar-inner mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <Link to="/" className="site-brand flex min-w-0 items-center gap-2 font-display text-base font-semibold tracking-[0.18em] text-foreground sm:gap-2.5 sm:text-lg sm:tracking-[0.22em]">
          <img src="/unseen-logo-transparent.png" alt="" className="h-7 w-7 shrink-0 object-contain sm:h-8 sm:w-8" />
          <span>UNSEEN</span>
        </Link>
        <div className="site-nav-links hidden items-center gap-5 lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`site-nav-link relative font-body text-sm tracking-wider uppercase transition-colors duration-300 ${
                (location.pathname === item.path || (item.path === "/arena" && location.pathname.startsWith("/arena/")))
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
              {(location.pathname === item.path || (item.path === "/arena" && location.pathname.startsWith("/arena/"))) && (
                <motion.div
                  layoutId="nav-indicator"
                  className="absolute -bottom-1 left-0 right-0 h-[2px] bg-primary"
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}
            </Link>
          ))}
          <LanguageSwitcher />
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border/60 text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                aria-label={t("nav.profile")}
                aria-expanded={profileOpen}
              >
                <User size={18} />
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-12 min-w-48 rounded-xl border border-border/60 bg-background/95 p-2 shadow-xl backdrop-blur-sm">
                  <p className="truncate px-3 py-2 text-xs text-muted-foreground">{user.email}</p>
                  <Link
                    to="/profilo"
                    onClick={() => setProfileOpen(false)}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-foreground/10"
                  >
                    <User size={16} />{profileCopy[locale].title}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      void handleSignOut();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-foreground/10"
                  >
                    <LogOut size={16} />
                    {t("nav.logout")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/auth"
              className="flex items-center gap-2 font-body text-sm tracking-wider uppercase text-muted-foreground hover:text-foreground transition-colors"
            >
              <User size={16} />
              <span>{t("nav.login")}</span>
            </Link>
          )}
        </div>
        <div className="site-mobile-actions flex shrink-0 items-center gap-1.5 sm:gap-3 lg:hidden">
          <LanguageSwitcher />
          <MobileMenu user={user} onSignOut={handleSignOut} navItems={navItems} />
        </div>
      </div>
    </motion.nav>
  );
};

const MobileMenu = ({ user, onSignOut, navItems }: { user: SupabaseUser | null; onSignOut: () => Promise<void>; navItems: { label: string; path: string }[] }) => {
  const location = useLocation();
  const { t, locale } = useI18n();
  const [open, setOpen] = React.useState(false);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`site-menu-trigger p-2 text-foreground${open ? " is-open" : ""}`}
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={open}
      >
        <div className="space-y-1.5">
          <motion.span
            animate={open ? { rotate: 45, y: 6 } : { rotate: 0, y: 0 }}
            className="block w-6 h-[2px] bg-foreground"
          />
          <motion.span
            animate={open ? { opacity: 0 } : { opacity: 1 }}
            className="block w-6 h-[2px] bg-foreground"
          />
          <motion.span
            animate={open ? { rotate: -45, y: -6 } : { rotate: 0, y: 0 }}
            className="block w-6 h-[2px] bg-foreground"
          />
        </div>
      </button>
      <motion.div
        initial={false}
        animate={open ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 }}
        className="site-mobile-panel absolute left-0 right-0 top-full overflow-hidden"
      >
        <div className="site-mobile-panel-inner flex flex-col">
          {navItems.map((item) => {
            const active = location.pathname === item.path || (item.path === "/arena" && location.pathname.startsWith("/arena/"));
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setOpen(false)}
                className={`site-mobile-link font-body text-sm tracking-wider uppercase${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
          {user ? (
            <>
              <Link
                to="/profilo"
                onClick={() => setOpen(false)}
                className="site-mobile-action flex items-center gap-2 border-t border-border/40 pt-4 text-left font-body text-sm tracking-wider uppercase text-muted-foreground hover:text-foreground"
                aria-current={location.pathname === '/profilo' ? 'page' : undefined}
              >
                <User size={16} />{profileCopy[locale].title}
              </Link>
              <button
              type="button"
              onClick={() => {
                setOpen(false);
                void onSignOut();
              }}
              className="site-mobile-action flex items-center gap-2 border-t border-border/40 pt-4 text-left font-body text-sm tracking-wider uppercase text-muted-foreground hover:text-foreground"
              aria-label="Logout"
            >
              <LogOut size={16} />
              <span>Logout</span>
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              onClick={() => setOpen(false)}
              className={`site-mobile-action flex items-center gap-2 border-t border-border/40 pt-4 font-body text-sm tracking-wider uppercase${location.pathname === "/auth" ? " is-active" : ""}`}
              aria-current={location.pathname === "/auth" ? "page" : undefined}
            >
              <User size={16} />
              <span>{t("nav.loginOrRegister")}</span>
            </Link>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default Navbar;
