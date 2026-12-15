import { useCallback, useEffect, useState } from "react";

import { login as loginRequest, verifyToken } from "../api/auth.js";
import {
  clearSession,
  readSession,
  saveSession,
  saveSessionEmail,
  saveSessionFirstName,
} from "../auth/session.js";
import { onSessionEnded } from "../auth/sessionEnded.js";
import { checkNeedsStyleQuiz } from "../auth/styleQuizStatus.js";

/*
 * Who's logged in, for the whole app (web: App.jsx, mobile: the root
 * layout).
 *
 * On start it restores the saved login: the token is checked with the
 * server, and the style quiz status loaded, while `isCheckingToken` is
 * true (show a loading / splash screen until then). A token the server
 * rejects is cleared. If the server can't be reached at all, the saved
 * login is kept - the screens will show their own load errors - so
 * opening the app offline doesn't log you out. `firstName` is for the
 * greeting: "" for an account without one.
 *
 * ACCOUNT (context/account-and-passwords-plan.md): when the server ends
 * the login (password changed on another device), the app logs out and
 * `sessionMessage` says why, for the login screen. `startSession` logs
 * in with a login-shaped answer (a password reset logs straight in).
 */
export const useAuthSession = () => {
  const [isCheckingToken, setIsCheckingToken] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [needsStyleQuiz, setNeedsStyleQuiz] = useState(false);
  const [sessionMessage, setSessionMessage] = useState("");

  const refreshStyleQuizStatus = useCallback(async () => {
    const needed = await checkNeedsStyleQuiz();

    if (needed !== null) {
      setNeedsStyleQuiz(needed);
    }
  }, []);

  /* -------------------- RESTORE SESSION -------------------- */
  useEffect(() => {
    const restoreSession = async () => {
      const { token, email, firstName: savedFirstName } = readSession();

      if (!token) {
        setIsCheckingToken(false);
        return;
      }

      try {
        const data = await verifyToken();
        const verifiedEmail = data.decoded?.email || email || "";

        saveSessionEmail(verifiedEmail);
        setUserEmail(verifiedEmail);

        // An older server sends no name: keep the saved one.
        const verifiedFirstName = data.firstName ?? savedFirstName;

        saveSessionFirstName(verifiedFirstName);
        setFirstName(verifiedFirstName);

        await refreshStyleQuizStatus();

        setLoggedIn(true);
      } catch (err) {
        if (err.response) {
          // The server answered: the token is invalid or expired.
          clearSession();
        } else {
          // No answer (offline): carry on with the saved login.
          setUserEmail(email || "");
          setFirstName(savedFirstName);
          setLoggedIn(true);
        }
      } finally {
        setIsCheckingToken(false);
      }
    };

    restoreSession();
  }, [refreshStyleQuizStatus]);

  /* -------------------- LOGIN -------------------- */
  // { token, email, firstName } from login, or a password reset.
  const startSession = useCallback(
    async (data, email = "") => {
      if (!data?.token) {
        throw new Error("Login failed");
      }

      const signedInEmail = data.email || email;
      const signedInFirstName = data.firstName || "";

      saveSession(data.token, signedInEmail, signedInFirstName);

      await refreshStyleQuizStatus();

      setUserEmail(signedInEmail);
      setFirstName(signedInFirstName);
      setSessionMessage("");
      setLoggedIn(true);
    },
    [refreshStyleQuizStatus]
  );

  // Throws on failure - the form shows the message (core/api/errors.js).
  const login = useCallback(
    async (email, password) => startSession(await loginRequest(email, password), email),
    [startSession]
  );

  /* -------------------- LOGOUT -------------------- */
  const logout = useCallback(() => {
    clearSession();

    setLoggedIn(false);
    setUserEmail("");
    setFirstName("");
    setNeedsStyleQuiz(false);
    setSessionMessage("");
  }, []);

  // ACCOUNT: the server ended this login (core/api/client.js).
  useEffect(
    () =>
      onSessionEnded((message) => {
        logout();
        setSessionMessage(message || "Please log in again.");
      }),
    [logout]
  );

  const completeStyleQuiz = useCallback(() => {
    setNeedsStyleQuiz(false);
  }, []);

  return {
    isCheckingToken,
    loggedIn,
    userEmail,
    firstName,
    needsStyleQuiz,
    sessionMessage,
    login,
    startSession,
    logout,
    completeStyleQuiz,
  };
};
