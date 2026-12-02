/**
 * Evaluates the piecewise-linear ffmpeg expressions the renderer writes
 * (`gte(x,a)*lt(x,b)*(v+(x-a)*k)` pieces plus a held `gte(x,a)*v` tail), so
 * tests can check values without ffmpeg.
 */
const number = String.raw`-?[\d.]+`;

export const evaluatePieces = ({
  expression,
  value,
  variable,
}: {
  readonly expression: string;
  readonly value: number;
  readonly variable: string;
}) => {
  const piece = new RegExp(
    String.raw`gte\(${variable},(?<from>${number})\)(?:\*lt\(${variable},(?<to>${number})\))?\*(?:\((?<base>${number})\+\(${variable}-(?<start>${number})\)(?<op>[*/])(?<rate>${number})\)|(?<hold>${number}))`,
    "gu"
  );
  let total = 0;
  for (const { groups } of expression.matchAll(piece)) {
    const from = Number(groups?.from);
    const to = groups?.to === undefined ? Infinity : Number(groups.to);
    if (value < from || value >= to) {
      continue;
    }
    if (groups?.hold !== undefined) {
      total += Number(groups.hold);
      continue;
    }
    const offset = value - Number(groups?.start);
    const rate = Number(groups?.rate);
    total += Number(groups?.base) + (groups?.op === "*" ? offset * rate : offset / rate);
  }
  return total;
};
