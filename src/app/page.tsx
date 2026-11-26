import { Suspense } from "react";
import { JoinForm } from "@/components/join-form";

export default function Home() {
  return (
    <Suspense>
      <JoinForm />
    </Suspense>
  );
}
