// Which video this run builds, and where its files go. Kept free of imports so any module
// (helpers included) can use it without a cycle. DEMO_VIDEO=<id> picks a video registered in
// videos.ts: "office" (default), "crew", "promo" or "teaser". Each writes to demo-output/<id>/.
export const VIDEO_ID = process.env.DEMO_VIDEO || "office";
export const OUT_DIR = `demo-output/${VIDEO_ID}`;
