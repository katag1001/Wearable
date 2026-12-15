const { checkLoginToken } = require("../services/sessionService.js");

// Lets a request through only with a valid login token that is still the
// user's current login (a password change ends older ones -
// services/sessionService.js). A database error is a 500, never a logout.
exports.authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    console.log(`[auth] ${req.method} ${req.originalUrl} rejected - no token`);
    return res.status(401).json({
      ok: false,
      message: "No token provided",
    });
  }

  let result;

  try {
    result = await checkLoginToken(authHeader.split(" ")[1]);
  } catch (err) {
    console.error(`[auth] ${req.method} ${req.originalUrl} - couldn't check the login:`, err.message);
    return res.status(500).json({ ok: false, message: "Couldn't check your login. Please try again." });
  }

  if (!result.ok) {
    console.log(`[auth] ${req.method} ${req.originalUrl} rejected -`, result.body.code || result.body.message);
    return res.status(result.status).json(result.body);
  }

  req.user = {
    userId: result.decoded.userId,
    email: result.decoded.email,
  };

  next();
};
