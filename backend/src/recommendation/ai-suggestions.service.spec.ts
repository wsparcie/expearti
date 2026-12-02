import { parseSuggestions } from "./ai-suggestions.service";

describe("parseSuggestions", () => {
  it("reads a JSON array surrounded by prose", () => {
    const raw =
      'Sure!\n[{"name":"Old Town","description":"Walk"},{"name":" ","description":"x"},{"description":"no name"}]\nEnjoy';
    expect(parseSuggestions(raw, "place")).toEqual([
      { type: "place", name: "Old Town", description: "Walk" },
    ]);
  });

  it("returns nothing for invalid output", () => {
    expect(parseSuggestions("no json here", "food")).toEqual([]);
    expect(parseSuggestions("[not json]", "food")).toEqual([]);
  });

  it("caps the list at five and trims long text", () => {
    const items = Array.from({ length: 8 }, (_, index) => ({
      name: `n${index}`,
      description: "d".repeat(500),
    }));
    const result = parseSuggestions(JSON.stringify(items), "event");
    expect(result).toHaveLength(5);
    expect(result[0].description).toHaveLength(300);
  });
});
