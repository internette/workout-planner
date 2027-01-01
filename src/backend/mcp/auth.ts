import 'server-only';
import { auth0Issuer, claimsProblem, signedClaims } from '@/backend/auth0/jwt';
import { vendorOn } from '@/shared/vendors';

// Who is calling the connector. Claude signs the person in with Moonshot's Auth0 tenant (OAuth), then sends the Auth0
// access token it got on every request. This checks that token: signed by the tenant, for this connector, and not
// expired. Server only.

/** The connector's own address, which its tokens must name as their audience (the Auth0 API's identifier). */
export const mcpResource = () =>
  process.env.MCP_RESOURCE_URL || `${(process.env.APP_BASE_URL || '').replace(/\/$/, '')}/api/mcp`;

// Other code imports the issuer from here too.
export { auth0Issuer };

export const MCP_CONFIGURED = () => !!process.env.AUTH0_DOMAIN && !!process.env.APP_BASE_URL && !!process.env.SUPABASE_SERVICE_ROLE_KEY;

/** Whether any assistant is switched on in vendors.config.ts. With none, the connector is off. */
export const MCP_ON = () => vendorOn('claude') || vendorOn('chatgpt');

/** Which assistant a token's Auth0 application belongs to: each signs in through its own (see the README). */
export type Assistant = 'claude' | 'chatgpt' | 'assistant';
export function assistantFor(clientId: string | undefined): Assistant {
  if (clientId && clientId === process.env.NEXT_PUBLIC_CHATGPT_OAUTH_CLIENT_ID) return 'chatgpt';
  if (clientId && clientId === process.env.NEXT_PUBLIC_CLAUDE_OAUTH_CLIENT_ID) return 'claude';
  return 'assistant';
}

/** Who the token was issued to (their Auth0 user id, "google-oauth2|1234") and through which assistant, or null if the
 * token isn't good for this connector. */
export async function verifyAccessToken(token: string): Promise<{ sub: string; assistant: Assistant } | null> {
  try {
    const claims = await signedClaims(token);
    if (!claims) return null;
    if (claimsProblem(claims, { issuer: auth0Issuer(), audience: mcpResource(), now: Date.now() / 1000 })) return null;
    // An assistant switched off in vendors.config.ts can't use the connector, even with a token it already holds.
    const assistant = assistantFor(claims.azp ?? claims.client_id);
    if (assistant !== 'assistant' && !vendorOn(assistant)) return null;
    return { sub: claims.sub as string, assistant };
  } catch (e) {
    console.error('Connector token check failed:', e instanceof Error ? e.message : e);
    return null;
  }
}
