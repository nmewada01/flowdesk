import { IError } from "../interface/error.interface";

const FALLBACK_ERROR: IError = {
  status: 500,
  success: false,
  data: [],
  error: "UnknownError",
  message: "Something went wrong. Please try again.",
};

export const getError = (error: unknown): IError => {
  const httpError = error as { error?: IError };
  return httpError.error ?? FALLBACK_ERROR;
};

export const LOCAL_URL = "http://localhost:3000";
