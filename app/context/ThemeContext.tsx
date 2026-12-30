import React, { createContext, useContext, useState } from "react";
import { useColorScheme as useDeviceColorScheme } from "react-native";

type ThemeMode = "light" | "dark";

interface ThemeContextType {
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
  colors: {
    background: string;
    cardBg: string;
    textPrimary: string;
    textSecondary: string;
    primary: string;
    accent: string;
    border: string;
  };
}

const lightColors = {
  background: "#F7F5F0",
  cardBg: "#FFFFFF",
  textPrimary: "#1E1815",
  textSecondary: "#78716C",
  primary: "#3E2723",
  accent: "#9E7256",
  border: "#E7E2D9",
};

const darkColors = {
  background: "#14110F",
  cardBg: "#1E1916",
  textPrimary: "#F5F2EC",
  textSecondary: "#A8A29E",
  primary: "#9E7256",
  accent: "#D4A373",
  border: "#2E2723",
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const deviceScheme = useDeviceColorScheme();
  const [theme, setTheme] = useState<ThemeMode>(
    deviceScheme === "dark" ? "dark" : "light",
  );

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const isDark = theme === "dark";
  const colors = isDark ? darkColors : lightColors;

  return (
    <ThemeContext.Provider value={{ theme, isDark, toggleTheme, colors }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};

export default function ThemeContextRoute() {
  return null;
}
