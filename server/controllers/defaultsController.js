import { CYLINDER_DEFAULTS } from "../data/cylinderDefaults.js";

export const getDefaults = (req, res) => {
  const list = [];

  for (const type in CYLINDER_DEFAULTS) {
    const info = CYLINDER_DEFAULTS[type];

    // ...info copies all its fields (label, days, range and so on)
    const item = {
      type: type,
      ...info
    };

    list.push(item);
  }

  res.json(list);
};