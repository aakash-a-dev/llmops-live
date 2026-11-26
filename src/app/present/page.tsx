"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PresenterApp } from "@/components/presenter-app";

function Presenter() {
  return <PresenterApp hostKey={useSearchParams().get("key") ?? ""} />;
}

export default function PresentPage() {
  return (
    <Suspense>
      <Presenter />
    </Suspense>
  );
}
