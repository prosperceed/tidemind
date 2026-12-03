import type { Asset, RouteCandidate, RouteQuote } from "@tidemind/schemas";
import { Stat } from "@/components/ui/stat";
import { assetCode, venueName } from "@/lib/assets";
import { formatAmount, formatBps, formatPrice } from "@/lib/format";
import { t } from "@/lib/i18n";
import { PathDiagram } from "./path-diagram";

type RouteDetailProps = {
  route: RouteCandidate;
  quote: RouteQuote;
  assets: readonly Asset[];
};

export function RouteDetail({ route, quote, assets }: RouteDetailProps) {
  const fromCode = assetCode(quote.request.from, assets);
  const toCode = assetCode(quote.request.to, assets);
  const hops = route.legs.flatMap((leg) => leg.hops);

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
        <Stat label={t("routes.youReceive")} value={`${formatAmount(route.amountOut)} ${toCode}`} />
        <Stat label={t("routes.minReceived")} value={`${formatAmount(route.minAmountOut)} ${toCode}`} hint={`${quote.request.slippageBps / 100}% ${t("routes.slippage").toLowerCase()}`} />
        <Stat
          label={t("routes.priceImpact")}
          value={formatBps(route.priceImpactBps)}
          tone={route.priceImpactBps > 100 ? "warning" : "default"}
        />
        <Stat label={t("routes.fees")} value={formatBps(route.feeBps)} />
        <Stat label={t("routes.effectivePrice")} value={formatPrice(route.effectivePrice)} hint={`${toCode} per ${fromCode}`} />
        <Stat label={t("routes.midPrice")} value={formatPrice(quote.midPrice)} hint={`${toCode} per ${fromCode}`} />
      </dl>

      <section aria-labelledby="route-path">
        <h3 id="route-path" className="mb-2 text-xs font-medium text-fg-muted">
          {t("routes.path")}
        </h3>
        <PathDiagram route={route} assets={assets} />
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="route-fees">
          <h3 id="route-fees" className="mb-2 text-xs font-medium text-fg-muted">
            {t("routes.feeBreakdown")}
          </h3>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-2xs text-fg-faint">
                <th scope="col" className="py-1.5 font-medium">{t("routes.venue")}</th>
                <th scope="col" className="py-1.5 text-right font-medium">{t("routes.feeRate")}</th>
                <th scope="col" className="py-1.5 text-right font-medium">{t("routes.feeAmount")}</th>
              </tr>
            </thead>
            <tbody>
              {route.fees.map((fee) => (
                <tr key={fee.venueId} className="border-b border-line last:border-0">
                  <th scope="row" className="py-1.5 font-normal text-fg">{venueName(fee.venueId)}</th>
                  <td className="num py-1.5 text-right text-fg-muted">{formatBps(fee.feeBps, 0)}</td>
                  <td className="num py-1.5 text-right text-fg-muted">
                    {formatAmount(fee.amountIn)} {fromCode}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="route-hops">
          <h3 id="route-hops" className="mb-2 text-xs font-medium text-fg-muted">
            {t("routes.hopsTable")}
          </h3>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[320px] text-left text-xs">
              <thead>
                <tr className="border-b border-line text-2xs text-fg-faint">
                  <th scope="col" className="py-1.5 font-medium">{t("routes.venue")}</th>
                  <th scope="col" className="py-1.5 text-right font-medium">{t("routes.in")}</th>
                  <th scope="col" className="py-1.5 text-right font-medium">{t("routes.out")}</th>
                  <th scope="col" className="py-1.5 text-right font-medium">{t("routes.impact")}</th>
                </tr>
              </thead>
              <tbody>
                {hops.map((hop, index) => (
                  <tr key={`${hop.poolId}-${index}`} className="border-b border-line last:border-0">
                    <th scope="row" className="py-1.5 font-normal text-fg" title={hop.poolId}>
                      {venueName(hop.venueId)}
                    </th>
                    <td className="num py-1.5 text-right text-fg-muted">
                      {formatAmount(hop.amountIn)} {assetCode(hop.assetIn, assets)}
                    </td>
                    <td className="num py-1.5 text-right text-fg-muted">
                      {formatAmount(hop.amountOut)} {assetCode(hop.assetOut, assets)}
                    </td>
                    <td className="num py-1.5 text-right text-fg-muted">{formatBps(hop.priceImpactBps)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
