import { useEffect, useState } from "react";

export type WorkrooTheme = "light" | "dark";

export function useWorkrooTheme() {
  const [theme, setTheme] = useState<WorkrooTheme>(() => {
    try {
      return localStorage.getItem("theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }, [theme]);

  const toggleTheme = () => setTheme((current) => (current === "dark" ? "light" : "dark"));
  const logoSrc = theme === "dark" ? "/workroo-logo-dark.svg" : "/workroo-logo.svg";

  return { theme, toggleTheme, logoSrc };
}
