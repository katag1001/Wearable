// core/api/client.js
//
// The axios instances both apps use for the Wearable API. Each request
// gets the configured base URL and, when someone is logged in, their
// Bearer token - so no caller has to build the Authorization header.
// `photoApi` is for the calls that touch photo storage (core/api/images.js,
// /items/analyse): the same API unless a development setting points
// photos elsewhere (core/config.js photoApiUrl).

import axios from "axios";

import { isSessionEndedError, reportSessionEnded } from "../auth/sessionEnded.js";
import { getCoreConfig } from "../config.js";
import { STORAGE_KEYS } from "../storageKeys.js";

// An instance whose requests go to the configured URL `urlOf(config)`,
// with the login token.
const createApi = (urlOf) => {
  const instance = axios.create();

  instance.interceptors.request.use((request) => {
    const config = getCoreConfig();

    request.baseURL = urlOf(config);

    const token = config.storage.getItem(STORAGE_KEYS.token);

    if (token && !request.headers.Authorization) {
      request.headers.Authorization = `Bearer ${token}`;
    }

    return request;
  });

  // ACCOUNT: a login the server has ended (password changed elsewhere)
  // logs the app out (core/auth/sessionEnded.js). The error still reaches
  // the caller as before.
  instance.interceptors.response.use(undefined, (error) => {
    if (isSessionEndedError(error)) {
      reportSessionEnded(error.response.data.message);
    }

    return Promise.reject(error);
  });

  return instance;
};

export const api = createApi((config) => config.apiUrl);
export const photoApi = createApi((config) => config.photoApiUrl);
