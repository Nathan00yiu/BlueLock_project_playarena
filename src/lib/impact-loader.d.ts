export interface ImpactLoaderOptions {
  onComplete?: () => void;
  labelInit?: string;
  labelEngaged?: string;
  ariaLabel?: string;
  zIndex?: number;
}

export function playImpactLoader(options?: ImpactLoaderOptions): Promise<void>;
