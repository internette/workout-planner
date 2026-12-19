// The handler is in src/backend/api/coachReadiness.ts. Route settings have to be written here, where Next.js reads them.
export const dynamic = 'force-dynamic';
// Waits on Claude.
export const maxDuration = 90;
export { POST } from '@/backend/api/coachReadiness';
