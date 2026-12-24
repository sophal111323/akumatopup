"use client";

import { useEffect } from "react";

/**
 * Disables all browser zooming mechanisms:
 * - Pinch-to-zoom (iOS Safari gestures & multi-touch move)
 * - Double-tap to zoom
 * - Ctrl + mouse wheel zoom (desktop)
 * - Ctrl + (+, -, 0) keyboard zoom (desktop)
 */
export default function DisableZoom() {
  useEffect(() => {
    // 1. Prevent iOS Safari pinch gesture events
    const handleGesture = (e: Event) => {
      e.preventDefault();
    };
    document.addEventListener("gesturestart", handleGesture as EventListener, {
      passive: false,
    });
    document.addEventListener("gesturechange", handleGesture as EventListener, {
      passive: false,
    });
    document.addEventListener("gestureend", handleGesture as EventListener, {
      passive: false,
    });

    // 2. Prevent multi-finger touch pinch zoom
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    };
    document.addEventListener("touchmove", handleTouchMove, {
      passive: false,
    });

    // 3. Prevent double-tap to zoom on mobile
    let lastTouchEnd = 0;
    const handleTouchEnd = (e: TouchEvent) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 300) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    };
    document.addEventListener("touchend", handleTouchEnd, {
      passive: false,
    });

    // 4. Prevent Ctrl + mouse wheel zoom
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
      }
    };
    document.addEventListener("wheel", handleWheel, {
      passive: false,
    });

    // 5. Prevent keyboard zooming (Ctrl + '+', '-', '=', '0')
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === "+" ||
          e.key === "-" ||
          e.key === "=" ||
          e.key === "0" ||
          e.key === "_")
      ) {
        e.preventDefault();
      }
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("gesturestart", handleGesture as EventListener);
      document.removeEventListener("gesturechange", handleGesture as EventListener);
      document.removeEventListener("gestureend", handleGesture as EventListener);
      document.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("touchend", handleTouchEnd);
      document.removeEventListener("wheel", handleWheel);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return null;
}
