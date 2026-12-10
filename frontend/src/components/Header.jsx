import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Flame, Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

const NAV_ITEMS = [
  { label: "Home", to: "/", match: (p) => p === "/" },
  {
    label: "Map Explorer",
    to: "/map",
    match: (p) => p === "/map" || p.startsWith("/map/"),
  },
  {
    label: "Model Performance",
    to: "/model",
    match: (p) => p === "/model" || p.startsWith("/model/"),
  },
];

export default function Header() {
  const { pathname } = useLocation();
  const { dark, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navClass = (active) =>
    `px-2 lg:px-3.5 py-2 rounded-lg text-xs lg:text-sm font-medium whitespace-nowrap transition-all duration-200 ${
      active
        ? "bg-[#A95732] text-[#F5EBDD] shadow-sm"
        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[#A95732]/15"
    }`;

  return (
    <header
      className="sticky top-0 z-50 border-b border-[var(--border-panel)] backdrop-blur-md"
      style={{
        background: dark
          ? "linear-gradient(90deg, rgba(41,28,23,0.97) 0%, rgba(56,40,32,0.96) 100%)"
          : "linear-gradient(90deg, rgba(245,235,221,0.97) 0%, rgba(234,219,200,0.96) 100%)",
      }}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 lg:gap-4">
        {/* Brand Logo & Title */}
        <Link to="/" className="flex items-center gap-2.5 lg:gap-3 min-w-0 group shrink-0">
          <div className="w-9 h-9 rounded-lg bg-[#A95732] group-hover:bg-[#E4A46B] group-hover:text-[#291C17] flex items-center justify-center text-[#F5EBDD] shrink-0 shadow-sm transition-colors duration-200">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm lg:text-lg font-bold tracking-tight leading-tight whitespace-nowrap">
              Mysuru{" "}
              <span className={dark ? "text-[#E4A46B]" : "text-[#A95732]"}>
                Heat Explorer
              </span>
            </div>
            <div className="text-xs text-[var(--text-secondary)] truncate hidden lg:block">
              Thermal-Optical Remote Sensing &amp; XGBoost
            </div>
          </div>
        </Link>

        {/* Desktop & Tablet Navigation */}
        <nav className="hidden md:flex items-center gap-1.5" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={navClass(active)}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls: Theme toggle + mobile menu */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            className="p-2 rounded-lg border border-[var(--border-panel)] hover:border-[#E4A46B] text-[var(--text-primary)] transition-colors"
            title={dark ? "Light mode (Cream)" : "Dark mode (Espresso)"}
          >
            {dark ? <Sun className="w-4 h-4 text-[#E4A46B]" /> : <Moon className="w-4 h-4 text-[#A95732]" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="md:hidden p-2 rounded-lg border border-[var(--border-panel)] text-[var(--text-primary)]"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation */}
      {mobileOpen && (
        <nav
          className="md:hidden border-t border-[var(--border-panel)] px-4 py-3 space-y-1.5 bg-[var(--bg-panel)]"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={`block ${navClass(active)}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
