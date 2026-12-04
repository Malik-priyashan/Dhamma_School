const protectedPaths: Record<string, string> = {
  "auth/login": "login",
  "auth/registration-email/send": "registration_email_send",
};

export function recaptchaAction(method: string, path: string[]) {
  return method === "POST" ? protectedPaths[path.join("/")] : undefined;
}

export async function verifyRecaptcha(token: string, requestHostname: string, expectedAction: string): Promise<boolean> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  const isDevelopment = process.env.NODE_ENV === "development";
  if (!secret || !token) {
    if (isDevelopment) {
      console.warn("reCAPTCHA verification skipped:", { hasSecret: Boolean(secret), hasToken: Boolean(token) });
    }
    return false;
  }

  const body = new URLSearchParams({ secret, response: token });
  const timeoutMs = isDevelopment && requestHostname === "localhost" ? 15_000 : 5_000;
  try {
    const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      if (isDevelopment) console.warn("reCAPTCHA HTTP error:", response.status);
      return false;
    }
    const result = await response.json() as {
      success?: boolean;
      hostname?: string;
      action?: string;
      score?: number;
      "error-codes"?: string[];
    };
    if (isDevelopment) {
      console.log("reCAPTCHA response:", result, { requestHostname, expectedAction });
    }
    return result.success === true &&
      result.hostname?.toLowerCase() === requestHostname.toLowerCase() &&
      result.action === expectedAction &&
      typeof result.score === "number" && result.score >= 0.5 &&
      !result["error-codes"]?.includes("Over free quota.");
  } catch (error) {
    if (isDevelopment) {
      console.warn("reCAPTCHA verification request failed:", error instanceof Error ? error.name : "Unknown error", { timeoutMs });
    }
    return false;
  }
}
