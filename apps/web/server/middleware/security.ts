import { applySecurityHeaders } from "../utils/dramabox";

export default defineEventHandler((event) => {
	applySecurityHeaders(event);
});
