const configuredBackendOrigin = import.meta.env.VITE_API_BASE_URL?.trim();

if (import.meta.env.PROD && !configuredBackendOrigin) {
  throw new Error("VITE_API_BASE_URL must be configured for production.");
}

if (
  import.meta.env.PROD &&
  !configuredBackendOrigin.startsWith("https://")
) {
  throw new Error("VITE_API_BASE_URL must use HTTPS in production.");
}

export const backendOrigin =
  configuredBackendOrigin?.replace(/\/+$/, "") || "";