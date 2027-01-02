export default async function handler(req, res) {
  const artist = String(req.query.artist || "").trim();
  if (!artist || artist.length > 100) return res.status(400).json({ error: "Artist name is required." });
  try {
    const url = "https://itunes.apple.com/search?" + new URLSearchParams({ term: artist, entity: "song", limit: "200" });
    const response = await fetch(url, { headers: { "Accept": "application/json", "User-Agent": "JustList/2.0" } });
    if (!response.ok) return res.status(502).json({ error: "Music catalog provider returned " + response.status + "." });
    const payload = await response.json();
    const unique = new Map();
    for (const item of payload.results || []) {
      if (!item.trackId || !item.trackName || !item.collectionName) continue;
      const key = String(item.trackName).toLowerCase() + "::" + String(item.artistName || "").toLowerCase();
      if (!unique.has(key)) unique.set(key, {
        id: item.trackId,
        name: item.trackName,
        album: item.collectionName,
        artist: item.artistName || artist,
        art: String(item.artworkUrl100 || "").replace(/100x100bb/, "600x600bb"),
        preview: item.previewUrl || ""
      });
    }
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    return res.status(200).json({ artist, tracks: [...unique.values()], source: "iTunes Search API" });
  } catch (error) {
    console.error("JustList catalog error:", error);
    return res.status(502).json({ error: "Could not load song catalog right now." });
  }
}
