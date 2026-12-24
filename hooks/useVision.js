import { useEffect, useState } from "react";

/*
 * Which models can see images, see lib/llama/vision.js. Asked only
 * while there are images to send, and again for another model.
 */
export default function useVision(hasImages, modelKey) {
  const [vision, setVision] = useState({});

  useEffect(() => {
    if (!hasImages) return;

    let isCurrent = true;

    fetch(`/api/vision?model=${encodeURIComponent(modelKey)}`)
      .then((response) => response.json())
      .then((data) => {
        if (isCurrent) setVision(data.vision || {});
      })
      // Sending the message shows what is wrong.
      .catch(() => {});

    return () => {
      isCurrent = false;
    };
  }, [hasImages, modelKey]);

  return vision;
}
