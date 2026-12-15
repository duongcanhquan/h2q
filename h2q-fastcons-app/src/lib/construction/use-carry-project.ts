"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

export function useCarryProject(project: string) {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!project || /^\/manage\/[^/]+/.test(pathname)) return;
    const next = new URLSearchParams(window.location.search);
    if (next.get("project") === project) return;
    next.set("project", project);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }, [project, pathname, router]);
}
