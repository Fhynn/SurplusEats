import { Suspense } from "react";

import { CustomerLoginScreen } from "@/components/customer-login-screen";

export default function Home() {
  return (
    <Suspense fallback={null}>
      <CustomerLoginScreen />
    </Suspense>
  );
}
