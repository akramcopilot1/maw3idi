"use client";

import { useRouter } from "next/navigation";
import { Languages, Moon, Sun, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase-browser";

function setCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

export default function Toggles({
  lang,
  theme,
  langLabel,
  themeLabel,
}: {
  lang: "fr" | "ar";
  theme: "light" | "dark";
  langLabel: string;
  themeLabel: string;
}) {
  const router = useRouter();

  function toggleLang() {
    setCookie("lang", lang === "fr" ? "ar" : "fr");
    router.refresh();
  }

  function toggleTheme() {
    setCookie("theme", theme === "dark" ? "light" : "dark");
    router.refresh();
  }

  async function logout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const btn =
    "inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-teal-300 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300";

  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={toggleLang} className={btn}>
        <Languages size={16} />
        {langLabel}
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        className={btn}
        aria-label={themeLabel}
        title={themeLabel}
      >
        {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
      </button>
      <button
        type="button"
        onClick={logout}
        className={btn}
        aria-label="Déconnexion"
        title="Déconnexion"
      >
        <LogOut size={16} />
      </button>
    </div>
  );
}