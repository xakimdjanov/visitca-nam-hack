/**
 * Console features whose backend endpoints do not exist yet (FRONTEND_PROMPT B7).
 * While false the menu items / buttons are hidden — nothing is faked.
 */
export const features = {
  partnerKpis: true, // H-01 KPI — GET /partner/kpis
  redeem: true, // H-03 — POST /partner/redeem
  guideRequests: true, // H-04 — /admin/inquiries scoped to the guide's own requests by the backend
  festivalZones: true, // Festival First: control centre, zones/POI, alerts, incidents, parking, programme status
};
