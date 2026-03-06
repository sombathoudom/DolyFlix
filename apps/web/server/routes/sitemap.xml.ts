export default defineEventHandler((event) => {
	const runtimeConfig = useRuntimeConfig(event);
	const siteUrl = String(
		runtimeConfig.public.siteUrl ?? "http://localhost:3001",
	).replace(/\/$/, "");
	const now = new Date().toISOString();

	const urls = ["/", "/#trending", "/#latest", "/#for-you"];
	const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
	.map(
		(path) =>
			`<url><loc>${siteUrl}${path}</loc><lastmod>${now}</lastmod><changefreq>hourly</changefreq><priority>0.8</priority></url>`,
	)
	.join("\n")}
</urlset>`;

	setHeader(event, "Content-Type", "application/xml; charset=utf-8");
	return body;
});
