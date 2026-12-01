import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { DICTS, LANGS, type Dict, type Lang } from "./i18n-dict";
import { initMonetization, isProCached } from "./monetization";

type Ctx = {
  lang: Lang; setLang: (l: Lang) => void; t: Dict; rtl: boolean;
  dark: boolean; setDark: (d: boolean) => void;
  pro: boolean; setPro: (p: boolean) => void;
};
const AppCtx = createContext<Ctx | null>(null);

function detectLang(): Lang {
  const saved = localStorage.getItem("vs_lang");
  if (saved && saved in DICTS) return saved as Lang;
  const sys = (navigator.language || "en").slice(0, 2).toLowerCase();
  return (LANGS.find((l) => l.code === sys)?.code ?? "en") as Lang;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  const [dark, setDarkState] = useState(false);
  const [pro, setPro] = useState(false);

  useEffect(() => {
    setLangState(detectLang());
    const d = localStorage.getItem("vs_dark");
    setDarkState(d ? d === "1" : window.matchMedia("(prefers-color-scheme: dark)").matches);
    setPro(isProCached());
    void initMonetization(setPro);
  }, []);

  const rtl = LANGS.find((l) => l.code === lang)?.rtl ?? false;
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = rtl ? "rtl" : "ltr";
  }, [lang, rtl]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const setLang = (l: Lang) => { localStorage.setItem("vs_lang", l); setLangState(l); };
  const setDark = (v: boolean) => { localStorage.setItem("vs_dark", v ? "1" : "0"); setDarkState(v); };

  return (
    <AppCtx.Provider value={{ lang, setLang, t: DICTS[lang], rtl, dark, setDark, pro, setPro }}>
      {children}
    </AppCtx.Provider>
  );
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside AppProvider");
  return c;
}
