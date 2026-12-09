import type { Request, Response } from 'express';
import type { ApiPath, ApiRoutes } from '@zitere/shared';

/**
 * Typed request/response for a POST endpoint. The body is `Partial` because
 * clients can send anything; handlers must validate before trusting it.
 */
export type ApiRequest<P extends ApiPath> = Request<
  Record<string, never>,
  ApiRoutes[P]['res'],
  Partial<ApiRoutes[P]['req']>
>;

export type ApiResponse<P extends ApiPath> = Response<ApiRoutes[P]['res']>;

/** Response for an endpoint behind `requireAuth`: `res.locals.phone` is the signed-in user. */
export type AuthedResponse<P extends ApiPath> = Response<ApiRoutes[P]['res'], { phone: string }>;
