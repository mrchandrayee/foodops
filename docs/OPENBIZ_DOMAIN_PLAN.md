# OpenBiz domain and route plan

Root marketplace: https://iapfsai.com/

Directory: https://iapfsai.com/#software

Shared workspace (existing FoodOps app): https://iapfsai.com/workspace

## Product route strategy

Every product has a canonical route at `/software/{slug}`. FoodBiz has a dedicated richer landing page at `/foodbiz`. The Next.js proxy maps a matching product subdomain's root request to its canonical route.

Example:
- `foodbiz.iapfsai.com/` → `/foodbiz`
- `gst.iapfsai.com/` → `/software/gst`
- `clinic.iapfsai.com/` → `/software/clinic`

The 44 product subdomains are defined in `data/openbiz-products.ts` and follow `{slug}.iapfsai.com`.

## DNS and deployment checklist

1. Add the root domain to the hosting platform and configure its required DNS records.
2. Add a wildcard DNS record for `*.iapfsai.com` pointing to the same application origin.
3. Enable wildcard hostnames / certificates at the hosting or Cloudflare layer.
4. Configure the production deployment to preserve the incoming Host header so `proxy.ts` can resolve product subdomains.
5. Verify the root marketplace, all 44 subdomains, `/workspace`, and product deep links after deployment.

DNS records and certificates are intentionally not changed by this source-code branch. Confirm domain ownership and the target hosting origin before applying DNS changes.

## Product catalogue and release truth

The catalogue records product name, category, audience, proposed subdomain and capability themes. The product pages are launch-ready presentation pages. Capability lists are marked as planned; they do not imply that every listed workflow is implemented. FoodBiz links to the existing FoodOps workspace, whose README documents its current demo/starter status and known limitations.
