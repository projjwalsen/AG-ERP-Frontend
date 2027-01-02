"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, LockKeyhole, RefreshCcw, ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppDispatch, useAppSelector } from "@/app/store/hooks";
import { fetchUserAccess } from "@/app/store/authSlice";
import { canOpenPage, firstAllowedPage } from "@/lib/modules";

function Notice({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: React.ElementType;
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="mb-4 rounded-full bg-gray-100 p-4">
        <Icon className="h-8 w-8 text-gray-500" />
      </div>
      <h1 className="text-lg font-semibold text-gray-900">{title}</h1>
      <p className="mt-1 max-w-sm text-sm text-gray-500">{text}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

/** Renders the page only when the user has been given access to it. */
export function PageAccess({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, permissions, accessStatus } = useAppSelector((state) => state.auth);

  const home = firstAllowedPage(permissions);
  const allowed = canOpenPage(permissions, pathname);
  // Many links lead to the dashboard, so send users without it to their first page.
  const redirectTo =
    accessStatus === "ready" && !allowed && pathname === "/dashboard" ? home : null;

  React.useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  if (user && accessStatus === "failed") {
    return (
      <Notice icon={RefreshCcw} title="Could not load your access" text="Check your connection and try again.">
        <Button onClick={() => dispatch(fetchUserAccess(user.id))}>Try again</Button>
      </Notice>
    );
  }
  if (!user || accessStatus !== "ready" || redirectTo) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Loading">
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }
  if (!home) {
    return (
      <Notice
        icon={LockKeyhole}
        title="No accesses are given yet"
        text="Your account is active, but no module has been assigned to you. Please contact your administrator."
      />
    );
  }
  if (!allowed) {
    return (
      <Notice icon={ShieldX} title="Access denied" text="You don't have access to this page.">
        <Button variant="outline" onClick={() => router.push(home)}>Go to my home page</Button>
      </Notice>
    );
  }
  return <>{children}</>;
}
