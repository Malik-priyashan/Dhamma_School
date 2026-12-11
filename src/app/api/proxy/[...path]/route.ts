import { NextRequest } from 'next/server';
import { recaptchaAction, verifyRecaptcha } from '../../../../lib/recaptcha';

const DEFAULT_PRODUCTION_BACKEND_URL = 'https://dhamma-school-be.vercel.app';
const MAX_PROXY_BODY_BYTES = 8 * 1024 * 1024;

async function isMissingDocumentRoute(response: Response, method: string) {
  if (response.status !== 404) return false;
  if (!response.headers.get('content-type')?.includes('application/json')) return true;
  const body = await response.clone().json().catch(() => null);
  return typeof body?.message === 'string' && body.message.startsWith(`Cannot ${method} /`);
}

async function readBodyWithLimit(req: NextRequest): Promise<ArrayBuffer | null> {
  if (!req.body) return new ArrayBuffer(0);
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_PROXY_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body.buffer;
}

function isLocalBackendUrl(value: string) {
  try {
    const url = new URL(value);
    return ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
  } catch {
    return false;
  }
}

function resolveBackendBaseUrl() {
  const configured = process.env.PROXY_TARGET_BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || '';

  if (configured && (!isLocalBackendUrl(configured) || process.env.NODE_ENV !== 'production')) {
    return configured;
  }

  if (process.env.NODE_ENV === 'production') {
    return DEFAULT_PRODUCTION_BACKEND_URL;
  }

  return configured || DEFAULT_PRODUCTION_BACKEND_URL;
}

export async function GET(req: NextRequest, _args: { params: Promise<{ path: string[] }> }) { return proxyRequest(req, await _args.params); }
export async function POST(req: NextRequest, _args: { params: Promise<{ path: string[] }> }) { return proxyRequest(req, await _args.params); }
export async function PUT(req: NextRequest, _args: { params: Promise<{ path: string[] }> }) { return proxyRequest(req, await _args.params); }
export async function PATCH(req: NextRequest, _args: { params: Promise<{ path: string[] }> }) { return proxyRequest(req, await _args.params); }
export async function DELETE(req: NextRequest, _args: { params: Promise<{ path: string[] }> }) { return proxyRequest(req, await _args.params); }
export async function OPTIONS(req: NextRequest, _args: { params: Promise<{ path: string[] }> }) { return proxyRequest(req, await _args.params); }

async function proxyRequest(req: NextRequest, _params: { path: string[] }) {
  // Keep backend base path (for example "/api") and retry common hosted variants.
  const targetHost = resolveBackendBaseUrl();
  const pathSegments = (_params.path || []).filter(Boolean);
  const isDocumentRequest = pathSegments[0] === 'student' && pathSegments[2] === 'uploads';
  const isContactReplyPath = pathSegments[0] === 'contact-us' && pathSegments[pathSegments.length - 1] === 'reply';
  const forwardPath = isContactReplyPath ? 'contact-us' : pathSegments.join('/');

  const configured = new URL(targetHost);
  const configuredBasePath = configured.pathname.replace(/\/$/, '');
  const candidateBasePaths = Array.from(new Set([
    configuredBasePath,
    ...(configuredBasePath ? [] : ['/api']),
    ...(configuredBasePath === '/api' ? [''] : []),
  ]));

  const candidateUrls = candidateBasePaths.map((basePath) => {
    const candidate = new URL(targetHost);
    const mergedPath = `${basePath}/${forwardPath}`.replace(/\/+/g, '/');
    candidate.pathname = mergedPath.startsWith('/') ? mergedPath : `/${mergedPath}`;
    candidate.search = req.nextUrl.search;
    return candidate.toString();
  });

  const headers = new Headers(req.headers);
  headers.delete('host'); // Let fetch set the correct host header
  headers.delete('connection');
  const captchaToken = headers.get('x-recaptcha-token') || '';
  headers.delete('x-recaptcha-token');

  const captchaAction = recaptchaAction(req.method, pathSegments);
  if (captchaAction) {
    const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
    const secret = process.env.RECAPTCHA_SECRET_KEY;
    if (siteKey || secret) {
      if (!siteKey || !secret) {
        return Response.json({ message: 'reCAPTCHA is not fully configured.' }, { status: 503 });
      }
      if (!await verifyRecaptcha(captchaToken, req.nextUrl.hostname, captchaAction)) {
        return Response.json({ message: 'reCAPTCHA verification failed. Please try again.' }, { status: 400 });
      }
    }
  }

  try {
    const isBodyAllowed = !['GET', 'HEAD'].includes(req.method);
    const declaredLength = Number(req.headers.get('content-length'));
    if (isBodyAllowed && declaredLength > MAX_PROXY_BODY_BYTES) {
      return new Response('Request body too large', { status: 413 });
    }
    const requestBody = isBodyAllowed ? await readBodyWithLimit(req) : undefined;
    if (requestBody === null) {
      return new Response('Request body too large', { status: 413 });
    }
    let response: Response | null = null;

    for (let i = 0; i < candidateUrls.length; i++) {
      const candidateUrl = candidateUrls[i];
      const attempted = await fetch(candidateUrl, {
        method: req.method,
        headers,
        body: requestBody,
        redirect: 'manual',
        ...(['notifications', 'contact-us', 'registration-payment'].includes(pathSegments[0]) ? { cache: 'no-store' as RequestCache } : {}),
      });

      response = attempted;
      if (isDocumentRequest) {
        if (!(await isMissingDocumentRoute(attempted, req.method))) break;
        if (i === candidateUrls.length - 1) {
          return Response.json(
            { code: 'DOCUMENT_ROUTE_UNAVAILABLE' },
            { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
          );
        }
        continue;
      }
      if (attempted.status !== 404 || i === candidateUrls.length - 1) {
        break;
      }
    }

    if (!response) {
      return new Response(JSON.stringify({ error: 'Proxy Request Failed', details: 'No response from backend candidates' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const proxyHeaders = new Headers(response.headers);
    proxyHeaders.delete('content-encoding');
    proxyHeaders.delete('content-length');
    proxyHeaders.delete('transfer-encoding');
    proxyHeaders.delete('connection');
    if (['auth', 'marks', 'student', 'student-request', 'prefect', 'announcing', 'contact-us', 'notifications', 'users', 'registration-payment'].includes(pathSegments[0])) {
      proxyHeaders.set('Cache-Control', 'private, no-store');
    }
    
    // THIS IS THE CRUCIAL PART FOR SAFARI:
    // Strip the "Domain=..." restriction from Set-Cookie headers 
    // so Safari accepts it as a first-party cookie on the frontend domain.
    const setCookieHeaders = response.headers.getSetCookie();
    if (setCookieHeaders && setCookieHeaders.length > 0) {
      proxyHeaders.delete('set-cookie');
      for (const cookie of setCookieHeaders) {
        let newCookie = cookie.replace(/Domain=[^;]+;?\s*/gi, '');
        newCookie = newCookie.replace(/SameSite=None;?\s*/gi, 'SameSite=Lax; '); // Safari favors Lax for first-party
        proxyHeaders.append('set-cookie', newCookie);
      }
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: proxyHeaders,
    });
  } catch (error) {
    console.error('Proxy Error:', error);
    const cause = error instanceof Error ? error.cause as NodeJS.ErrnoException | undefined : undefined;
    if (process.env.NODE_ENV === 'development' && isLocalBackendUrl(targetHost) && cause?.code === 'ECONNREFUSED') {
      return Response.json({
        error: 'Proxy Request Failed',
        message: 'Cannot reach the local backend. Start the backend and check its database connection.',
      }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
    return new Response(JSON.stringify({ error: 'Proxy Request Failed' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' }
    });
  }
  
}
