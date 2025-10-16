import express, { Request, Response, NextFunction } from "express";
import path from "path";
import multer from "multer";
import fs from "fs/promises";
import {
  InMemoryPackageStore,
  InstallationRates,
  StyleName,
  TierName,
  sharedPackageStore,
} from "../data/packages";
import { EstimateParameters, calculateEstimate } from "../pricing/calculateEstimate";

type ComponentUpdateRequest = {
  style: StyleName;
  tier: TierName;
  componentId: string;
  price: number;
};

type InstallationUpdateRequest = {
  style: StyleName;
  tier: TierName;
  rateKey: keyof InstallationRates;
  value: number;
};

const ensureUploadsDirectory = async (directory: string) => {
  try {
    await fs.mkdir(directory, { recursive: true });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Unable to create uploads directory", error);
    throw error;
  }
};

const resolveUploadPath = () => path.resolve(process.cwd(), "uploads");

const configureMulter = (uploadsPath: string) =>
  multer({
    storage: multer.diskStorage({
      destination: uploadsPath,
      filename: (_req, file, cb) => {
        const timestamp = Date.now();
        cb(null, `${timestamp}-${file.originalname}`);
      },
    }),
    limits: {
      fileSize: 10 * 1024 * 1024, // 10 MB
    },
  });

const parseEstimateParameters = (payload: Record<string, unknown>): EstimateParameters => {
  const requiredKeys: Array<keyof EstimateParameters> = [
    "style",
    "tier",
    "interiorDoors",
    "exteriorDoors",
    "windows",
    "sqFt",
  ];

  for (const key of requiredKeys) {
    if (payload[key] === undefined || payload[key] === null) {
      throw new Error(`Missing required field: ${key}`);
    }
  }

  return {
    style: payload.style as StyleName,
    tier: payload.tier as TierName,
    interiorDoors: Number(payload.interiorDoors),
    exteriorDoors: Number(payload.exteriorDoors),
    windows: Number(payload.windows),
    sqFt: Number(payload.sqFt),
    mainLivingSqFt:
      payload.mainLivingSqFt !== undefined ? Number(payload.mainLivingSqFt) : undefined,
    includeInstallation: Boolean(payload.includeInstallation),
    salesTaxRate: payload.salesTaxRate !== undefined ? Number(payload.salesTaxRate) : undefined,
    wasteFactor: payload.wasteFactor !== undefined ? Number(payload.wasteFactor) : undefined,
  };
};

const createErrorHandler = () =>
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  (error: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(400).json({ message: error.message });
  };

export const createApp = (store: InMemoryPackageStore = sharedPackageStore) => {
  const app = express();
  const uploadsPath = resolveUploadPath();
  const uploader = configureMulter(uploadsPath);

  void ensureUploadsDirectory(uploadsPath);

  app.use(express.json());

  const publicDir = path.resolve(__dirname, "../../public");
  app.use(express.static(publicDir));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/catalog", (_req, res) => {
    res.json({ catalog: store.getCatalog() });
  });

  app.post("/api/estimate", (req, res, next) => {
    try {
      const params = parseEstimateParameters(req.body ?? {});
      const estimate = calculateEstimate(store, params);
      res.json({ estimate });
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/configuration/component", (req, res, next) => {
    try {
      const { style, tier, componentId, price } = req.body as ComponentUpdateRequest;
      const updated = store.updateComponentPrice(style, tier, componentId, Number(price));
      res.json({ tier: updated });
    } catch (error) {
      next(error as Error);
    }
  });

  app.patch("/api/configuration/installation", (req, res, next) => {
    try {
      const { style, tier, rateKey, value } = req.body as InstallationUpdateRequest;
      const updated = store.updateInstallationRate(style, tier, rateKey, Number(value));
      res.json({ installation: updated });
    } catch (error) {
      next(error as Error);
    }
  });

  app.post("/api/blueprints", uploader.single("blueprint"), async (req, res, next) => {
    try {
      if (!req.file) {
        throw new Error("No blueprint file uploaded");
      }
      res.json({
        status: "uploaded",
        fileName: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
      });
    } catch (error) {
      next(error as Error);
    }
  });

  app.use(createErrorHandler());
  return app;
};

export default createApp;
