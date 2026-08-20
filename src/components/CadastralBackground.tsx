"use client";

import Script from "next/script";
import { useState } from "react";

export function CadastralBackground() {
  const [geoReady, setGeoReady] = useState(false);

  return (
    <>
      <Script
        id="bacninh-geo"
        src="/vbdlis/js/bacninh-geo.js"
        strategy="afterInteractive"
        onLoad={() => setGeoReady(true)}
      />
      {geoReady && (
        <Script
          id="cadastral-background"
          src="/vbdlis/js/cadastral-background.js"
          strategy="afterInteractive"
        />
      )}
      <canvas
        aria-hidden="true"
        id="tools-cadastral-background"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      />
    </>
  );
}
