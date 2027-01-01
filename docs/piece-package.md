# Florifly piece package

Ask the model for one zip file. Import that zip in Admin. You can edit every field on the website after import.

The zip must contain:

- `piece.json` — name, description, price, how many are available, sizes, and customizations
- the model named in `piece.json`, usually `model.step`
- an optional stone model named by `stone` in `piece.json`. The site draws that file as a gem.

A STEP model can hold its own gems instead. Name those parts after a gem, such as `ruby-1` or `diamond-2`, or `enamel-1` for an enamel panel, and give them a color. All other parts are drawn as metal.

`.step`, `.stp`, and `.stl` models are accepted. Units are millimeters.

## piece.json

```json
{
  "format": "florifly-piece",
  "version": 1,
  "name": "Ridgewood Band",
  "kind": "ring",
  "description": "A plain band with a comfort fit.",
  "priceUsd": 480,
  "quantity": 3,
  "model": "model.step",
  "stone": "stone.stl",
  "units": "mm",
  "modeledSize": { "system": "US", "size": "7", "innerDiameterMm": 17.35 },
  "sizes": [
    { "id": "6", "label": "6", "innerDiameterMm": 16.51 },
    { "id": "7", "label": "7", "innerDiameterMm": 17.35 },
    { "id": "8", "label": "8", "innerDiameterMm": 18.19 }
  ],
  "customizations": [
    {
      "id": "metal",
      "label": "Metal",
      "type": "choice",
      "default": "gold",
      "options": [
        { "id": "gold", "label": "14k gold" },
        { "id": "silver", "label": "Sterling silver" }
      ]
    },
    {
      "id": "engraving",
      "label": "Engraving",
      "type": "text",
      "maxLength": 18,
      "default": ""
    }
  ]
}
```

`kind` is `ring`, `necklace`, `bracelet`, or `earrings`.

A customization `type` is `choice`, `text`, or `number`. A number field may include `min`, `max`, `step`, and `unit`.

For a ring, `modeledSize.innerDiameterMm` is the inner diameter of the model you imported. Each size can carry its own `innerDiameterMm`. The preview scales the model from the modeled diameter to the selected size.
