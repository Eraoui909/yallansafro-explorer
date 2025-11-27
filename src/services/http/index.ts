export {
  httpClient,
  httpGet,
  httpPost,
  httpPut,
  httpPatch,
  httpDelete,
  setTokenProvider,
  setRefreshTokenHandler,
  setOnAuthFailed,
  type RequestOptions,
} from "./client";

export {
  normalizeHttpError,
  isAppError,
  type AppError,
  type AppErrorCategory,
} from "./errors";
