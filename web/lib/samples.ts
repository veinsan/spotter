// Shape of web/public/samples/index.json: clips analyzed beforehand with `python -m ml run --backend option1`.
export type Sample = {
  id: string;
  name: string;
  detail: string;
  video: string;
  result: string;
  poster: string;
  seconds: number;
  people: number;
  flagged: number;
};
