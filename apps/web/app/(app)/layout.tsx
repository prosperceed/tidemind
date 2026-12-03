import { AppShell } from "@/components/layout/app-shell";
import { WalletGate } from "@/components/wallet/wallet-gate";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <WalletGate>
      <AppShell>{children}</AppShell>
    </WalletGate>
  );
}
