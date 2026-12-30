import { drizzle } from "drizzle-orm/pg-proxy";
import { expect, it, vi } from "vitest";
import { listSmartBookingSpaceOptions } from "./queries";

const query = vi.fn();
const db = drizzle(query);
vi.mock("@/lib/db", () => ({ getDb: () => db }));

it("publica la ficha administrada y asocia solo los horarios activos de cada espacio", async () => {
  const cover = "https://example.org/cover.jpg";
  const gallery = ["https://example.org/photo.jpg"];
  const videos = ["https://youtu.be/abcdefghijk"];
  query.mockImplementation(async (sql: string) => {
    if (sql.includes('from "space_availability_rules"')) {
      return { rows: [["a", 1, "09:00:00", "16:00:00", true]] };
    }
    return { rows: [
      ["a", "Estudio A", "Piano", 5, 2, 1, 6, cover, gallery, videos],
      ["b", "Estudio B", null, null, 1, 2, 4, null, [], []],
    ] };
  });

  const options = await listSmartBookingSpaceOptions();

  expect(query).toHaveBeenCalledTimes(2);
  for (const [sql, params] of query.mock.calls) {
    expect(sql).toContain('"status" = $1');
    expect(params[0]).toBe("active");
    if (sql.includes('from "space_availability_rules"')) {
      expect(sql).toContain('"is_active" = $2');
      expect(params[1]).toBe(true);
    }
  }
  expect(options).toMatchObject([
    {
      id: "a", name: "Estudio A", description: "Piano", capacity: 5,
      hourlyQuotaCost: 2, minBookingHours: 2, maxBookingHours: 6,
      imageUrl: cover, galleryUrls: gallery, videoLinks: videos,
      availabilityRules: [{ dayOfWeek: 1, startTime: "09:00:00", endTime: "16:00:00" }],
    },
    { id: "b", imageUrl: null, galleryUrls: [], videoLinks: [], availabilityRules: [] },
  ]);
});
