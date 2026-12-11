/**
 * One error type for everything the backend can refuse.
 *
 * `code` is machine-readable. Database functions raise the same codes
 * (see supabase/migrations), so the app can show a specific message.
 */

export type BackendErrorCode =
  // connection
  | 'network'
  | 'not_configured'
  // session
  | 'not_authenticated'
  | 'invalid_credentials'
  | 'sign_in_cancelled'
  | 'sign_in_failed'
  // profile
  | 'no_profile'
  | 'profile_exists'
  | 'age_not_confirmed'
  | 'terms_not_accepted'
  | 'invalid_username'
  | 'invalid_display_name'
  | 'invalid_avatar'
  | 'name_not_allowed'
  | 'username_taken'
  // needs
  | 'rate_limited'
  // friends
  | 'user_not_found'
  | 'cannot_friend_self'
  | 'cannot_block_self'
  | 'cannot_report_self'
  | 'blocked_by_you'
  | 'friend_limit_reached'
  | 'their_friend_limit_reached'
  | 'too_many_pending_requests'
  | 'request_not_found'
  | 'invalid_report'
  | 'too_many_reports'
  | 'unknown';

const KNOWN_CODES: ReadonlySet<string> = new Set<BackendErrorCode>([
  'network',
  'not_configured',
  'not_authenticated',
  'invalid_credentials',
  'sign_in_cancelled',
  'sign_in_failed',
  'no_profile',
  'profile_exists',
  'age_not_confirmed',
  'terms_not_accepted',
  'invalid_username',
  'invalid_display_name',
  'invalid_avatar',
  'name_not_allowed',
  'username_taken',
  'rate_limited',
  'user_not_found',
  'cannot_friend_self',
  'cannot_block_self',
  'cannot_report_self',
  'blocked_by_you',
  'friend_limit_reached',
  'their_friend_limit_reached',
  'too_many_pending_requests',
  'request_not_found',
  'invalid_report',
  'too_many_reports',
  'unknown',
]);

export class BackendError extends Error {
  readonly code: BackendErrorCode;

  constructor(code: BackendErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'BackendError';
    this.code = code;
  }
}

export function isBackendErrorCode(value: unknown): value is BackendErrorCode {
  return typeof value === 'string' && KNOWN_CODES.has(value);
}

const MESSAGES: Record<BackendErrorCode, string> = {
  network: "Can't reach the server. Check your connection and try again.",
  not_configured: 'This build is not connected to a server yet.',
  not_authenticated: 'Please sign in again.',
  invalid_credentials: 'Wrong email or password.',
  sign_in_cancelled: 'Sign-in was cancelled.',
  sign_in_failed: "Sign-in didn't work. Please try again.",
  no_profile: 'Finish setting up your profile first.',
  profile_exists: 'You already have a profile.',
  age_not_confirmed: 'You need to be 13 or older to use this app.',
  terms_not_accepted: 'Please accept the terms to continue.',
  invalid_username: 'Usernames are 3–20 characters: lowercase letters, numbers and underscores.',
  invalid_display_name: 'Display names are 1–30 characters.',
  invalid_avatar: 'Please pick one of the avatars shown.',
  name_not_allowed: "That name isn't allowed. Please choose another.",
  username_taken: 'That username is taken.',
  rate_limited: 'Saving too quickly — trying again in a moment.',
  user_not_found: "Couldn't find that person.",
  cannot_friend_self: "That's you!",
  cannot_block_self: "You can't block yourself.",
  cannot_report_self: "You can't report yourself.",
  blocked_by_you: "You've blocked this person. Unblock them first.",
  friend_limit_reached: "You've reached the friend limit.",
  their_friend_limit_reached: 'They have reached their friend limit.',
  too_many_pending_requests: 'You have too many pending requests. Wait for some to be answered.',
  request_not_found: 'That request is no longer there.',
  invalid_report: "That report couldn't be sent. Please check it and try again.",
  too_many_reports: "You've sent a lot of reports today. Please try again tomorrow.",
  unknown: 'Something went wrong. Please try again.',
};

/** Text that is safe to show to a person. */
export function errorMessage(error: unknown): string {
  if (error instanceof BackendError) return MESSAGES[error.code];
  return MESSAGES.unknown;
}

export function errorCode(error: unknown): BackendErrorCode {
  return error instanceof BackendError ? error.code : 'unknown';
}
