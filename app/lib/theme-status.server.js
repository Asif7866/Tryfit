// Reads the live (MAIN) theme to see whether the card badge embed and the try-on block are switched on.
// Needs read_themes. Without it (merchant hasn't approved the new scope yet) returns null → UI falls back to setup.
const strip = (s) => (s || "").replace(/^\s*\/\*[\s\S]*?\*\/\s*/, "");
const parse = (s) => { try { return JSON.parse(strip(s)); } catch (e) { return null; } };

export async function getThemeStatus(admin) {
  try {
    const r = await admin.graphql(`{
      themes(first: 1, roles: [MAIN]) { nodes { id name
        files(filenames: ["config/settings_data.json", "templates/product*.json"], first: 25) {
          nodes { filename body { ... on OnlineStoreThemeFileBodyText { content } } }
        }
      } }
    }`);
    const j = await r.json();
    if (j.errors?.length) return null;
    const theme = j.data?.themes?.nodes?.[0];
    if (!theme) return null;
    let badge = false, block = false;
    for (const f of theme.files?.nodes || []) {
      const d = parse(f.body?.content);
      if (!d) continue;
      if (f.filename === "config/settings_data.json") {
        const cur = typeof d.current === "string" ? d.presets?.[d.current] : d.current;
        badge = Object.values(cur?.blocks || {}).some((b) => /\/blocks\/card-badge\//.test(b?.type || "") && b.disabled !== true);
      } else if (!block) {
        block = Object.values(d.sections || {}).some((s) => s?.disabled !== true &&
          Object.values(s?.blocks || {}).some((b) => /\/blocks\/try-on\//.test(b?.type || "") && b.disabled !== true));
      }
    }
    return { badge, block, themeName: theme.name };
  } catch (e) {
    return null;
  }
}
