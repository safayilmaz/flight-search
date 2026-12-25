import { type NextRequest, NextResponse } from "next/server";

export const config = { matcher: "/((?!_next/static).*)" };

export function proxy(request: NextRequest) {
  const nonce = crypto.randomUUID();
  // Next.js needs both of these to show errors and changes during development.
  const isDevelopment = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    `style-src 'self'${isDevelopment ? " 'unsafe-inline'" : ""}`,
    `connect-src 'self' ${process.env.NEXT_PUBLIC_API_URL}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  // Next.js reads the nonce from the request and puts it on its own scripts.
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);

  return NextResponse.next({
    request: { headers },
    headers: {
      "Content-Security-Policy": policy,
      "Permissions-Policy": "camera=(), geolocation=(), microphone=()",
      "Referrer-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
