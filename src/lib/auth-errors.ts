export function friendlyAuthError(error: {
  message?: string;
  status?: number;
  code?: string;
} | null): string {
  const message = (error?.message ?? "").toLowerCase();
  const code = (error?.code ?? "").toLowerCase();
  if (
    error?.status === 429 ||
    code.includes("over_request_rate_limit") ||
    code.includes("rate_limit") ||
    message.includes("rate limit") ||
    message.includes("too many")
  ) {
    return "Too many attempts. Wait a minute, then try again.";
  }
  if (
    message.includes("invalid login") ||
    message.includes("invalid credentials") ||
    code === "invalid_credentials"
  ) {
    return "That email or password doesn't match. Try again.";
  }
  if (message.includes("email not confirmed") || code.includes("email_not_confirmed")) {
    return "Confirm your email first, then sign in.";
  }
  if (
    message.includes("already registered") ||
    message.includes("already been registered") ||
    code.includes("user_already_exists")
  ) {
    return "An account with that email already exists. Sign in instead.";
  }
  if (message.includes("password") && (message.includes("6") || message.includes("least") || message.includes("weak"))) {
    return "Use a password of at least 6 characters.";
  }
  if (message.includes("same password") || message.includes("should be different")) {
    return "Choose a password that's different from the current one.";
  }
  if (message.includes("network") || message.includes("failed to fetch")) {
    return "Pöü couldn't reach sign-in just now. Try again in a moment.";
  }
  return "That didn't work. Check the details and try again.";
}
