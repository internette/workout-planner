// The handler is in src/backend/api/coachScan.ts. Route settings have to be written here, where Next.js reads them.
export const dynamic = 'force-dynamic';
// Reading a photo waits on Claude.
export const maxDuration = 90;
export { POST } from '@/backend/api/coachScan';
