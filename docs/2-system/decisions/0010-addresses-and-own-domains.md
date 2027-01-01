# 0010. Addresses: one name for each shop, the seller on a separate host

**State:** accepted for the two kinds of links (founder, 1 January 2027). The rest is proposed.

**Why now:** the founder chose `thezeroapp.store/<shop>` for buyers and `seller.thezeroapp.store/<shop>` for sellers, and wants shops to use their own domain.

**Decision**

1. Buyers on `thezeroapp.store`, sellers on `seller.thezeroapp.store`, the founder on `desk.thezeroapp.store`. Cookies are never shared between them.
2. One shop has one name, used on both sides. Old names lead on for ever.
3. An own domain shows the shop, the items and the bag. Paying, orders and signing in stay on `thezeroapp.store`.
4. We recommend a name in front (`shop.`). One CNAME record with the shop's own code points to us and proves whose it is.
5. Certificates come by themselves, and only for domains that our database allows.

**We give up:** a payment page on the seller's own domain, and AWS's usual load balancer for own domains.

**Look again when:** a second server is needed, or sellers ask for payment on their own domain.

Details: [plan 56](../plans/platform/56-addresses-and-own-domains.md).
