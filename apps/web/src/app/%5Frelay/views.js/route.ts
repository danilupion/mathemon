import { serveScript, statisticsFrom } from '@/statistics/relay';

// The deployment's settings are there when it runs, not when it's built.
export const dynamic = 'force-dynamic';

export const GET = async (): Promise<Response> => serveScript(statisticsFrom(process.env));
