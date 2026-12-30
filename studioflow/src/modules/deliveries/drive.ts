// Match the original path before a URL parser can collapse dot segments.
const folderLink =
  /^https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-z0-9_-]{10,256})\/?(?:[?#][^\s\\]*)?$/i;

export function normalizeDriveFolder(raw: string): string | null {
  const value = raw.trim();
  if (value.length > 2048) return null;
  const match = folderLink.exec(value);
  if (!match) return null;

  // Account selection and tracking belong to the sender. Some shared folders
  // need a resource key for a first-time viewer, so keep that parameter only.
  const folder = new URL("https://drive.google.com/drive/folders/" + match[1]);
  for (const [name, key] of new URL(value).searchParams) {
    if (name.toLowerCase() !== "resourcekey") continue;
    if (folder.searchParams.has("resourcekey") || !/^[A-Za-z0-9_-]{1,256}$/.test(key)) return null;
    folder.searchParams.set("resourcekey", key);
  }
  return folder.href;
}
