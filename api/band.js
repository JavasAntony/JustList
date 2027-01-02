export default async function handler(req, res) {
  const raw = String(req.query.artist || "").trim();
  if (!raw || raw.length > 100) return res.status(400).json({ error: "Artist name is required." });
  const clean = raw.replace(/[<>]/g, "");
  const headers = {
    "User-Agent": "JustList/2.0 (https://github.com/JavasAntony/JustList)",
    "Accept": "application/json"
  };
  const base = "https://musicbrainz.org/ws/2";
  const normalize = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  try {
    const searchUrl = base + "/artist/?" + new URLSearchParams({ query: 'artist:"' + clean + '"', fmt: "json", limit: "5" });
    const searchResponse = await fetch(searchUrl, { headers });
    if (!searchResponse.ok) throw new Error("MusicBrainz search failed: " + searchResponse.status);
    const searchData = await searchResponse.json();
    const artists = searchData.artists || [];
    if (!artists.length) return res.status(404).json({ error: "Band not found in MusicBrainz." });
    const wanted = normalize(clean);
    const chosen = artists.find(item => normalize(item.name) === wanted && (!item.type || item.type === "Group")) || artists.find(item => item.type === "Group") || artists[0];
    await new Promise(resolve => setTimeout(resolve, 1100));
    const lookupResponse = await fetch(base + "/artist/" + encodeURIComponent(chosen.id) + "?" + new URLSearchParams({ inc: "artist-rels", fmt: "json" }), { headers });
    if (!lookupResponse.ok) throw new Error("MusicBrainz lookup failed: " + lookupResponse.status);
    const details = await lookupResponse.json();
    const relations = Array.isArray(details.relations) ? details.relations : [];
    const members = relations
      .filter(rel => rel.artist && /member|personnel/i.test(String(rel.type || "")))
      .map(rel => ({
        id: rel.artist.id || "",
        name: rel.artist.name || "",
        relation: rel.type || "member",
        attributes: Array.isArray(rel.attributes) ? rel.attributes : []
      }))
      .filter((member, index, all) => member.name && all.findIndex(other => normalize(other.name) === normalize(member.name)) === index);
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    res.setHeader("Access-Control-Allow-Origin", "*");
    return res.status(200).json({
      id: details.id,
      name: details.name || chosen.name,
      country: details.country || null,
      type: details.type || chosen.type || null,
      members,
      source: "MusicBrainz",
      fetchedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("JustList MusicBrainz error:", error);
    // Keep the quiz usable when MusicBrainz is temporarily unavailable.
    // Track and album questions can still be generated from the iTunes catalog.
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=3600");
    res.setHeader("Access-Control-Allow-Origin", "*");
    return res.status(200).json({
      id: null,
      name: clean,
      country: null,
      type: "Group",
      members: [],
      source: "fallback",
      warning: "Member data is temporarily unavailable."
    });
  }
}
