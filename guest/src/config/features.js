/**
 * Features whose backend endpoints do not exist yet (FRONTEND_PROMPT A5).
 * Routes and buttons stay hidden while a flag is false — nothing is faked.
 */
export const features = {
  inquiries: true, // G-14 so‘rov yuborish — POST /inquiries, GET /me/inquiries
  rewards: true, // G-26 mukofotlar — GET /rewards, POST /rewards/:id/reserve
  aiCompanion: false, // G-30 AI Hamroh chat
  festivalZones: true, // Festival First: zonalar xaritasi, alerts, parking, murojaatlar (GET /festivals/:id/map, SSE /live)
  sessionReminders: false, // G-09 "Eslatma" (F06)
};
