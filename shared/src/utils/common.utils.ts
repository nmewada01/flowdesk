import { IError } from "../interface/error.interface";

export const getError = (error: unknown) => {
  const errorObj = error as IError;
  return errorObj.error;
};

export const LOCAL_URL = "http://localhost:3000";
