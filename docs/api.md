# API Reference

Base URL: `http://localhost:3000`

## Health check

`GET /health`

```
200 OK
{
  "status": "ok"
}
```

## Catalogue

`GET /api/catalog`

Returns the full package catalogue (styles → tiers → components).

```
200 OK
{
  "catalog": {
    "Traditional": {
      "Essentials": {
        "components": { ... },
        "installation": { ... },
        "options": { ... }
      },
      ...
    },
    ...
  }
}
```

## Estimate pricing

`POST /api/estimate`

Calculate material, installation, and tax totals.

**Request body**

```
{
  "style": "Traditional",
  "tier": "Essentials",
  "interiorDoors": 20,
  "exteriorDoors": 3,
  "windows": 15,
  "sqFt": 2200,
  "mainLivingSqFt": 800,        // optional
  "includeInstallation": true,  // optional (default false)
  "salesTaxRate": 0.0975,       // optional (defaults to 9.75%)
  "wasteFactor": 0.10           // optional (defaults to 10%)
}
```

**Response**

```
{
  "estimate": {
    "materialSubtotal": 5326.75,
    "installationSubtotal": 10103.75,
    "salesTax": 1504.47,
    "total": 16934.97,
    "linearFootage": {
      "baseboard": 2420,
      "casing": 720.5,
      "crown": 0,
      "generalTrim": 121
    },
    "doorCounts": {
      "interior": 20,
      "exterior": 3
    }
  }
}
```

## Update component pricing

`PATCH /api/configuration/component`

```
{
  "style": "Traditional",
  "tier": "Essentials",
  "componentId": "int_door_trad_ess",
  "price": 120
}
```

Returns the updated tier snapshot.

## Update installation rates

`PATCH /api/configuration/installation`

```
{
  "style": "Traditional",
  "tier": "Essentials",
  "rateKey": "trimLF",  // one of: intDoor | extDoor | trimLF
  "value": 3.25
}
```

Returns the updated installation block.

## Blueprint upload

`POST /api/blueprints`

Multipart form-data with a single field `blueprint`.

**Response**

```
{
  "status": "uploaded",
  "fileName": "169748473-plan.pdf",
  "originalName": "plan.pdf",
  "size": 48210
}
```

Files are stored in the `uploads/` directory and should be cleaned up through scheduled jobs in production deployments.
