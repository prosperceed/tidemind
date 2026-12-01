import Link from "next/link";
import { Compass } from "lucide-react";
import { StatusMessage } from "@/components/states/status-message";
import { buttonClasses } from "@/components/ui/button";
import { t } from "@/lib/i18n";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4">
      <StatusMessage
        icon={Compass}
        title={t("notFound.title")}
        body={t("notFound.body")}
        action={
          <Link href="/dashboard" className={buttonClasses("secondary", "sm")}>
            {t("notFound.back")}
          </Link>
        }
      />
    </main>
  );
}
