// server/services/dislikeService.js
//
// "Dislike this outfit" under the broken heart (the Today page and the
// outfit screen): the outfit is deleted, with its Today entries - always,
// whatever it is (favourite, user-made, worn, planned). It's the user's
// own call, like a mismatch.
//
// A dislike doesn't change any pair score yet: whether (and how) it should
// teach the matching is part of reassessing learning as a whole.

const { Today } = require("../models/AllModels.js");
const { deleteMatches } = require("./matchLifecycleService.js");

// Resolves to true if the outfit was there to delete.
async function dislikeMatch(userId, matchId) {
  const { deletedCount } = await deleteMatches({ _id: matchId, userId });

  if (deletedCount === 0) return false;

  await Today.deleteMany({ userId, matchId });

  return true;
}

module.exports = { dislikeMatch };
