import { relayEvent, statisticsFrom } from '@/statistics/relay';

export const POST = async (request: Request): Promise<Response> =>
  relayEvent(request, statisticsFrom(process.env));
