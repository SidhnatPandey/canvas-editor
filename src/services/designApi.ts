import type { SuggestionRequest, SuggestionResponse } from "@/types/design";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

export async function getDesignSuggestions(
  request: SuggestionRequest,
): Promise<SuggestionResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/suggestions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    let errorMessage = `API request failed (${response.status})`;

    try {
      const errorData = await response.json();

      if (typeof errorData.detail === "string") {
        errorMessage = errorData.detail;
      } else if (errorData.detail) {
        errorMessage = JSON.stringify(errorData.detail);
      }
    } catch {
      // Keep the default error message.
    }

    throw new Error(errorMessage);
  }

  return (await response.json()) as SuggestionResponse;
}
