import path from "path";
import fs from "fs/promises";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/backend/app";
import { InMemoryPackageStore } from "../../src/data/packages";

const basePayload = {
  style: "Traditional",
  tier: "Essentials",
  interiorDoors: 20,
  exteriorDoors: 3,
  windows: 15,
  sqFt: 2200,
  includeInstallation: false,
  salesTaxRate: 0.0975,
};

describe("backend app", () => {
  let store: InMemoryPackageStore;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    store = new InMemoryPackageStore();
    app = createApp(store);
  });

  afterAll(async () => {
    await fs.rm(path.resolve(process.cwd(), "uploads"), { recursive: true, force: true });
  });

  it("returns catalog data", async () => {
    const response = await request(app).get("/api/catalog").expect(200);
    expect(response.body.catalog).toBeDefined();
    expect(Object.keys(response.body.catalog)).toContain("Traditional");
  });

  it("calculates pricing via the estimate endpoint", async () => {
    const response = await request(app).post("/api/estimate").send(basePayload).expect(200);
    const { estimate } = response.body;
    expect(estimate.materialSubtotal).toBeCloseTo(5326.75, 2);
    expect(estimate.total).toBeCloseTo(5846.1, 1);
  });

  it("propagates component price updates", async () => {
    await request(app)
      .patch("/api/configuration/component")
      .send({
        style: "Traditional",
        tier: "Essentials",
        componentId: "int_door_trad_ess",
        price: 120,
      })
      .expect(200);

    const response = await request(app).post("/api/estimate").send(basePayload).expect(200);
    expect(response.body.estimate.materialSubtotal).toBeGreaterThan(5326.75);
  });

  it("updates installation rates", async () => {
    await request(app)
      .patch("/api/configuration/installation")
      .send({
        style: "Traditional",
        tier: "Essentials",
        rateKey: "trimLF",
        value: 3.25,
      })
      .expect(200);

    const response = await request(app)
      .post("/api/estimate")
      .send({ ...basePayload, includeInstallation: true })
      .expect(200);

    expect(response.body.estimate.installationSubtotal).toBeGreaterThan(10103.75);
  });

  it("accepts blueprint uploads", async () => {
    const buffer = Buffer.from("sample blueprint");
    const response = await request(app)
      .post("/api/blueprints")
      .attach("blueprint", buffer, "blueprint.pdf")
      .expect(200);

    expect(response.body.status).toBe("uploaded");
    expect(response.body.originalName).toBe("blueprint.pdf");
    expect(response.body.size).toBe(buffer.length);
  });
});
