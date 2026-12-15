import { api } from "./client";
import { LANGUAGE } from "../i18n/i18n";
import { setEnglishNames } from "../i18n/names";

// Phase 28: in English, the English names of the cities, areas, job fields and job titles
// (the admin writes them). main.jsx loads them before the first page; the admin Lists page
// loads them again after a change. If they cannot be loaded, src/i18n/names.js is used.
export async function loadEnglishNames() {
  if (LANGUAGE !== "en") return;
  try {
    const response = await api.get("/lookups/names");
    setEnglishNames(response.data.data);
  } catch {
    // The site still works with the built-in list.
  }
}
