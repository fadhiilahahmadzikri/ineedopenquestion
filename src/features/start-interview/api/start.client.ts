import { fetchJson } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';
import {
  startSessionResponseSchema,
  type StartSessionRequest,
  type StartSessionResponse,
} from './contracts';

export async function startSessionClient(
  payload: StartSessionRequest,
): Promise<StartSessionResponse> {
  return fetchJson(API_ROUTES.SESSIONS, startSessionResponseSchema, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
