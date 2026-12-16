import { useEffect, useState } from "react";

import { fetchTrendImage } from "@core/api/trends.js";

// TREND-IMAGE (new): a trend's optional picture on the /trends form - the
// one picked (`file`, not uploaded yet) or the one it has (`imageKey`),
// with a way to pick another and to take it off. The app shows it in the
// Trends bubble on Today, above the note.
const ACCEPT = "image/jpeg,image/png,image/webp";

const TrendImagePicker = ({ imageKey, file, onPick, onRemove }) => {
  const [preview, setPreview] = useState(null);

  // The picture to show: the picked file, else the saved one (fetched with
  // the login token).
  useEffect(() => {
    let url = null;
    let cancelled = false;

    if (file) {
      url = URL.createObjectURL(file);
      setPreview(url);
    } else if (imageKey) {
      fetchTrendImage(imageKey)
        .then((blob) => {
          if (cancelled) return;
          url = URL.createObjectURL(blob);
          setPreview(url);
        })
        .catch(() => !cancelled && setPreview(null));
    } else {
      setPreview(null);
    }

    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, imageKey]);

  const hasPicture = Boolean(file || imageKey);

  return (
    <div className="trends-field">
      <span>Picture (optional - shown above the note in the app)</span>

      {hasPicture && (
        <div className="trends-image">
          {preview ? <img src={preview} alt="The trend's picture" /> : <span>Loading...</span>}
        </div>
      )}

      <div className="trends-actions">
        <label className="trends-link trends-file">
          {hasPicture ? "Choose another picture" : "Choose a picture"}
          <input
            type="file"
            accept={ACCEPT}
            onChange={(event) => {
              const [picked] = event.target.files || [];
              if (picked) onPick(picked);
              event.target.value = "";
            }}
          />
        </label>
        {hasPicture && (
          <button type="button" className="trends-link trends-link--danger" onClick={onRemove}>
            Remove picture
          </button>
        )}
      </div>
    </div>
  );
};

export default TrendImagePicker;
