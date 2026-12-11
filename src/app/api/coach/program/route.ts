// The handler is in src/backend/api/coachProgram.ts. Route settings have to be written here, where Next.js reads them.
export const dynamic = 'force-dynamic';
// Writing a program waits on Claude, and on one fix if the first try breaks a rule.
export const maxDuration = 300;
export { GET, POST, PATCH } from '@/backend/api/coachProgram';
