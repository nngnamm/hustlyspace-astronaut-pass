import type {
  GoalType,
  HealthResponse,
  JoinCrewRequest,
  JoinCrewResponse,
  OnboardResponse,
  OrganizerFleetRadarResponse,
  PeerReviewRequest,
  PeerReviewResponse,
  RecalculateRequest,
  ReviewHistoryResponse,
  SampleCVOption,
  StructuredApiErrorBody,
  TimeBand,
} from '../types/api';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

export class ApiError extends Error {
  public readonly status: number;
  public readonly errorCode?: string;
  public readonly retryAfter?: number;
  public readonly isNetworkError: boolean;

  constructor(options: {
    message: string;
    status: number;
    errorCode?: string;
    retryAfter?: number;
    isNetworkError?: boolean;
  }) {
    super(options.message);
    this.name = 'ApiError';
    this.status = options.status;
    this.errorCode = options.errorCode;
    this.retryAfter = options.retryAfter;
    this.isNetworkError = Boolean(options.isNetworkError);
  }
}

async function parseErrorBody(response: Response): Promise<StructuredApiErrorBody | null> {
  try {
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    return (await response.json()) as StructuredApiErrorBody;
  } catch {
    return null;
  }
}

function extractErrorMessage(body: StructuredApiErrorBody | null, status: number): string {
  if (body?.message) return body.message;
  if (typeof body?.detail === 'string') return body.detail;
  if (Array.isArray(body?.detail) && body.detail.length > 0) {
    return body.detail.map((item) => item.msg).join('; ');
  }
  return `Lỗi máy chủ HTTP ${status}. Vui lòng thử lại.`;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError({
      message: 'Không thể kết nối tới máy chủ API.',
      status: 0,
      isNetworkError: true,
    });
  }

  if (!response.ok) {
    const body = await parseErrorBody(response);
    const retryAfterRaw = response.headers.get('retry-after');
    const retryAfter = retryAfterRaw ? Number.parseInt(retryAfterRaw, 10) : undefined;
    throw new ApiError({
      message: extractErrorMessage(body, response.status),
      status: response.status,
      errorCode: body?.error_code,
      retryAfter: Number.isFinite(retryAfter) ? retryAfter : undefined,
      isNetworkError: false,
    });
  }

  return (await response.json()) as T;
}

export async function getHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/v1/health', { method: 'GET' });
}

export async function getSamples(): Promise<SampleCVOption[]> {
  return requestJson<SampleCVOption[]>('/api/v1/samples', { method: 'GET' });
}

export async function onboardAstronaut(params: {
  file?: File | null;
  sample_id?: string | null;
  goal: GoalType;
  hours_per_week: TimeBand;
}): Promise<OnboardResponse> {
  const formData = new FormData();
  if (params.file) {
    formData.append('file', params.file);
  } else if (params.sample_id) {
    formData.append('sample_id', params.sample_id);
  }
  formData.append('goal', params.goal);
  formData.append('hours_per_week', params.hours_per_week);

  return requestJson<OnboardResponse>('/api/v1/astronaut/onboard', {
    method: 'POST',
    body: formData,
  });
}

export async function getAstronaut(astronautId: string): Promise<OnboardResponse> {
  return requestJson<OnboardResponse>(
    `/api/v1/astronaut/${encodeURIComponent(astronautId)}`,
    { method: 'GET' }
  );
}

export async function recalculateMatch(payload: RecalculateRequest): Promise<OnboardResponse> {
  return requestJson<OnboardResponse>('/api/v1/match/recalculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function joinCrew(
  crewId: string,
  astronautId: string,
  note = ''
): Promise<JoinCrewResponse> {
  const body: JoinCrewRequest = { astronaut_id: astronautId, note };
  return requestJson<JoinCrewResponse>(`/api/v1/crews/${encodeURIComponent(crewId)}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function submitPeerReview(payload: PeerReviewRequest): Promise<PeerReviewResponse> {
  return requestJson<PeerReviewResponse>('/api/v1/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function getPeerReviews(astronautId: string): Promise<ReviewHistoryResponse> {
  return requestJson<ReviewHistoryResponse>(
    `/api/v1/reviews/${encodeURIComponent(astronautId)}`,
    { method: 'GET' }
  );
}

export async function getOrganizerFleetRadar(): Promise<OrganizerFleetRadarResponse> {
  return requestJson<OrganizerFleetRadarResponse>('/api/v1/organizer/fleet-radar', {
    method: 'GET',
  });
}
