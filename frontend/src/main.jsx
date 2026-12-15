import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
// The fonts are saved in the project (src/assets/fonts): no internet link needed.
import "./styles/fonts.css";
import "./styles/index.css";
import App from "./App.jsx";
import { loadEnglishNames } from "./api/englishNames";
import { AuthProvider } from "./auth/AuthProvider";
import { applyLanguage } from "./i18n/i18n";
import { applyTheme } from "./i18n/theme";

// Phase 19: the language (dir="rtl" for Arabic) and the colors, before the first paint.
applyLanguage();
applyTheme();

// Phase 28: the English names the admin wrote, before the first page (English only).
loadEnglishNames().then(() => {
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </StrictMode>,
  );
});
