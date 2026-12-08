// The handler is in src/backend/api/coach.ts. Route settings have to be written here, where Next.js reads them.
export const dynamic = 'force-dynamic';
// A check-in waits on Claude, which can take a minute.
export const maxDuration = 120;
export { GET, POST } from '@/backend/api/coach';
