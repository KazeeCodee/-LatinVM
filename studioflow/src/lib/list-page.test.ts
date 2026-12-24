import { parseListParams, searchPattern } from "./list-page";

it("normaliza el número de página y limita el texto de búsqueda", () => {
  for (const page of ["-1", "Infinity", "0", "1.5", "1000000", ["4", "7"]]) {
    expect(parseListParams({ page }).page).toBe(1);
  }
  expect(parseListParams({ page: "3", q: " a  " })).toEqual({ page: 3, query: "a" });
  expect(parseListParams({ q: "b".repeat(200) }).query.length).toBe(100);
});

it("busca comodines como texto literal", () => {
  expect(searchPattern("a%b_")).toBe("%a\\%b\\_%");
});
