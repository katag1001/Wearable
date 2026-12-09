// core/wardrobe/processItemPhoto.js
//
// Turning one picked photo into an item photo and (with AI allowed) what
// the item is - the work behind adding an item from a photo, shared by
// adding one (core/hooks/usePhotoAnalysis.js) and adding several at once
// (core/hooks/useMultiPhotoAnalysis.js).
//
// The phone cuts the garment out first (`cutOut`:
// mobile/src/platform/garmentCutout.js), uploads the cut-out (or, if it
// couldn't, the photo as taken - then Cloudflare removes the background on
// the server), and the server makes the item photo (two stored sizes) and
// fills in everything else - clothing or footwear, name, type, colours,
// pattern, fabric, tags (server/controllers/analysisControllers.js).
// `useAi` false: nothing goes to Gemini; the server only makes the photo.
//
// Never throws. Resolves to one of
//   { status: "ok", image, kind, fields }    - analysed
//   { status: "multiple" | "none", image }    - more than one item / none
//   { status: "manual", image }               - no AI: the user fills it in
//   { status: "failed", image, error }        - couldn't analyse; `image`
//                                               may be null (no photo made)
// `image` is the item photo the server made ({ imageKey, removedBy }) or
// null. Whoever calls this owns it: save an item with it or discard it
// (core/api/images.js discardPhotos).

import { analyseItemPhoto } from "../api/analysis.js";
import { getErrorMessage } from "../api/errors.js";
import { processPhoto, uploadPhoto } from "../api/images.js";

// Why the analysis failed, when the photo itself was made.
const failureMessage = (err, useAi) => {
  const code = err.response?.data?.code;

  if (code === "daily_limit") return getErrorMessage(err, "");
  if (code === "ai_opted_out") return "AI analysis is turned off in Settings. You can fill in the details yourself.";

  return useAi
    ? "We couldn't analyse this photo. You can fill in the details yourself."
    : "We couldn't process this photo. You can fill in the details yourself.";
};

export const processItemPhoto = async (picked, { useAi = true, cutOut = null } = {}) => {
  let uploaded = false;

  try {
    // The phone's cut-out, if it can.
    let phoneCutout = null;
    let failure = null;

    if (cutOut) {
      const attempt = await cutOut(picked);

      phoneCutout = attempt.image;
      failure = attempt.image ? null : attempt.failure || { reason: "unknown" };
    }

    const uploadKey = await uploadPhoto(phoneCutout || picked);
    uploaded = true;

    // What the server does about the background: keep the phone's
    // cut-out, or Cloudflare removes it (with why the phone couldn't).
    const options = phoneCutout ? { background: "phone" } : { ...(failure && { cutoutFailure: failure }) };

    if (!useAi) {
      const made = await processPhoto(uploadKey, options);

      return { status: "manual", image: made?.imageKey ? made : null };
    }

    const analysis = await analyseItemPhoto(uploadKey, options);
    const image = analysis.image?.imageKey ? analysis.image : null;

    if (analysis.status !== "ok") {
      return { status: analysis.status === "none" ? "none" : "multiple", image };
    }

    return { status: "ok", image, kind: analysis.kind, fields: analysis.fields };
  } catch (err) {
    console.error("Photo analysis error:", err, err.response?.data);

    // The photo may have been made before the analysis failed.
    const made = err.response?.data?.image;
    const image = made?.imageKey ? made : null;

    return {
      status: "failed",
      image,
      error: image
        ? failureMessage(err, useAi)
        : getErrorMessage(
            err,
            uploaded ? "Couldn't process the photo. Please try again." : "Couldn't upload the photo. Please try again."
          ),
    };
  }
};
