import { campaign } from "@/lib/campaign";
import { affiliateCode } from "@/lib/affiliate";

export function attributeVisit(params: URLSearchParams, allowCampaign: boolean) {
  const request = (path: string, data: object) => {
    void fetch(path, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), keepalive: true,
    }).catch(() => {});
  };
  if (allowCampaign) {
    const tags = campaign.safeParse({
      source: params.get("utm_source"), medium: params.get("utm_medium") ?? undefined, name: params.get("utm_campaign") ?? undefined,
    });
    if (tags.success) request("/api/origem/atribuir", tags.data);
  }
  const code = affiliateCode.safeParse(params.get("ref"));
  if (code.success) request("/api/afiliados/atribuir", { code: code.data });
}
