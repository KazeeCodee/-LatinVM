import { describe, expect, it } from "vitest";
import { normalizeDriveFolder } from "./drive";

const id = "1Aa_Bb-0123456789CdEfGhIjKlMnOpQr";
const folder = "https://drive.google.com/drive/folders/" + id;

describe("normalizeDriveFolder", () => {
  it("conserva el ID y quita la selección de cuenta, los parámetros de seguimiento y el fragmento", () => {
    expect(normalizeDriveFolder(folder)).toBe(folder);
    expect(normalizeDriveFolder("  " + folder + "/?usp=sharing#vista  ")).toBe(folder);
    expect(normalizeDriveFolder("https://DRIVE.GOOGLE.COM/drive/u/0/folders/" + id)).toBe(folder);
    expect(normalizeDriveFolder("https://drive.google.com/drive/u/12/folders/" + id + "?usp=drive_link")).toBe(
      folder,
    );
  });

  it("conserva solo la clave de acceso y devuelve un enlace estable", () => {
    const result = normalizeDriveFolder(folder + "?usp=sharing&resourcekey=0-My_Key&authuser=0#vista");
    expect(result).toBe(folder + "?resourcekey=0-My_Key");
    expect(normalizeDriveFolder(result!)).toBe(result);
  });

  it.each([
    "",
    "http://drive.google.com/drive/folders/" + id,
    "//drive.google.com/drive/folders/" + id,
    "https://user:pass@drive.google.com/drive/folders/" + id,
    "https://drive.google.com@other.example/drive/folders/" + id,
    "https://drive.google.com.example.org/drive/folders/" + id,
    "https://drive.google.com:8443/drive/folders/" + id,
    "https://drive.google.com/file/d/" + id + "/view",
    "https://drive.google.com/open?id=" + id,
    "https://drive.google.com/drive/folders/short",
    "https://drive.google.com/drive/other/../folders/" + id,
    "https://drive.google.com/drive/u/me/folders/" + id,
    folder + "/view",
    folder + "%2Ffile",
    folder + "?resourcekey=",
    folder + "?resourcekey=first&resourceKey=second",
    folder + "?resourcekey=one%26redirect%3Dother",
    folder + "?tracking=" + "x".repeat(2048),
  ])("rechaza el enlace no válido del caso %#", (link) => {
    expect(normalizeDriveFolder(link)).toBeNull();
  });
});
