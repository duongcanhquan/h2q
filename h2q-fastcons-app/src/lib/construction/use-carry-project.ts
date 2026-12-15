"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function useCarryProject(project: string) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  useEffect(() => {
    if (!project || params.get("project") === project) return;
    const next = new URLSearchParams(params.toString());
    next.set("project", project);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }, [project, pathname, params, router]);
}
