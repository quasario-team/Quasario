import { api } from "./client";

// Phase 9: my account tells the admins that something breaks the rules.
// targetType = "profile" | "event" | "post"; targetId = its number; reason = 5..500 letters.
export async function sendReport(targetType, targetId, reason) {
  const response = await api.post("/reports", {
    target_type: targetType,
    target_id: targetId,
    reason,
  });
  return response.data.data; // { id, status: "pending" }
}
