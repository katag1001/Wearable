// core/auth/sessionEnded.js
//
// When the server says a login has ended (401 with code SESSION_ENDED -
// the password was changed on another device, or the account is gone;
// server/services/sessionService.js), core/api/client.js calls the
// handler useAuthSession registers here, which logs out.

export const SESSION_ENDED = "SESSION_ENDED";

let handler = null;

// Returns a function that unregisters it.
export const onSessionEnded = (fn) => {
  handler = fn;

  return () => {
    if (handler === fn) handler = null;
  };
};

export const reportSessionEnded = (message) => {
  handler?.(message);
};

export const isSessionEndedError = (error) =>
  error?.response?.status === 401 && error.response.data?.code === SESSION_ENDED;
