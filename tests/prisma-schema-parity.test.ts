import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function definitions(path: string): Map<string, string> {
  const source = readFileSync(resolve(process.cwd(), path), "utf8").replace(/\r\n/g, "\n");
  const blocks = source.match(/^(?:model|enum) \w+ \{[\s\S]*?^\}/gm) ?? [];
  return new Map(
    blocks.map((block) => {
      const name = /^(?:model|enum) (\w+)/.exec(block)?.[1] ?? block;
      const normalized = block
        .split("\n")
        .map((line) => line.trimEnd())
        .join("\n")
        .trim();
      return [name, normalized];
    }),
  );
}

describe("Prisma schema parity", () => {
  it("keeps models, enums, fields, constraints, and indexes identical across providers", () => {
    const postgres = definitions("prisma/schema.prisma");
    const sqlite = definitions("prisma/sqlite/schema.prisma");

    expect([...sqlite.keys()].sort()).toEqual([...postgres.keys()].sort());
    for (const [name, block] of postgres) {
      expect(sqlite.get(name), `${name} differs between providers`).toBe(block);
    }
  });
});
