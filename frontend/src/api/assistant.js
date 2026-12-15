import { api } from "./client";

// Phase 12: the AI assistant. Works without signing in.
// place = { latitude, longitude } or null.
// Signed in: the question and the answer are saved in the conversation of the active profile.
export async function askAssistant(problem, place) {
  const response = await api.post(
    "/assistant",
    place ? { problem, ...place } : { problem },
    // The AI may take up to 15 seconds.
    { timeout: 20000 },
  );
  // { id (null for a visitor), question, reply, provider: "ai" | "keywords",
  //   job_titles: [{ id, name }], providers: [cards + distance_km] }
  return response.data.data;
}

// Phase 26: the saved conversation of my active profile (the last 50, the oldest first).
// [{ id, question, reply, job_titles, providers, created_at }]
export async function getAssistantHistory() {
  const response = await api.get("/me/assistant");
  return response.data.data;
}

// Phase 26: delete my conversation and start a new one.
export async function clearAssistantHistory() {
  await api.delete("/me/assistant");
}
