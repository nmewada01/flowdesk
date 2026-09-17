/**
 * How a user proved their identity when their account was created / how they log in.
 * Kept here (not just in the backend) because the frontend will eventually need to
 * know this too — e.g. to decide whether to show a "set a password" option for a
 * Google-only account.
 */
export enum AuthProvider {
  LOCAL = "local",
  GOOGLE = "google",
}
