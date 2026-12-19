import { merchantFeed } from "@/lib/catalog/merchant-feed";

export function GET() {
  return merchantFeed("google");
}
