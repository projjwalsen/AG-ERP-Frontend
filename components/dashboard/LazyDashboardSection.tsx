"use client";

import * as React from "react";

export function LazyDashboardSection({ children, fallback, className = "", minHeight = 0 }: {
  children: React.ReactNode;
  fallback: React.ReactNode;
  className?: string;
  minHeight?: number;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const node = containerRef.current;
    if (!node || visible) return;
    if (typeof IntersectionObserver === "undefined") {
      const timer = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(timer);
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "220px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return <div ref={containerRef} className={className} style={{ minHeight }}>
    {visible ? children : fallback}
  </div>;
}
