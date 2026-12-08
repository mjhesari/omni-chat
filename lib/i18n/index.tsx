"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import english from "./en.json";
export type Language = "fa" | "en";
const translations: Record<string, string> = english;
export function translate(
  language: Language,
  source: string | undefined,
  values?: Record<string, unknown> | string,
) {
  if (source === undefined) return "";
  const key = source.replace(/\s+/g, " ").trim();
  let result =
    language === "en"
      ? typeof values === "string"
        ? values
        : (translations[key] ?? source)
      : source;
  if (values && typeof values === "object")
    result = result.replace(/\{(\w+)\}/g, (match, name: string) =>
      values[name] === undefined ? match : String(values[name]),
    );
  return result;
}
const Context = createContext<{
  language: Language;
  setLanguage: (value: Language) => void;
}>({ language: "fa", setLanguage: () => {} });
export function I18nProvider({
  initialLanguage,
  children,
}: {
  initialLanguage: Language;
  children: ReactNode;
}) {
  const [language, setLanguage] = useState(initialLanguage);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
    document.cookie = `omnidesk-language=${language}; path=/; max-age=31536000; SameSite=Lax`;
  }, [language]);
  const value = useMemo(() => ({ language, setLanguage }), [language]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useI18n() {
  const { language, setLanguage } = useContext(Context);
  const t = useCallback(
    (source: string | undefined, values?: Record<string, unknown> | string) =>
      translate(language, source, values),
    [language],
  );
  const locale = language === "fa" ? "fa-IR" : "en-US";
  const number = useCallback(
    (value?: number) =>
      value === undefined
        ? t("نامشخص", "Unknown")
        : value.toLocaleString(locale, { maximumFractionDigits: 1 }),
    [locale, t],
  );
  return {
    language,
    setLanguage,
    t,
    locale,
    number,
    dir: language === "fa" ? ("rtl" as const) : ("ltr" as const),
  };
}
