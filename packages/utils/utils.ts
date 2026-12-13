export class PromiseError<T> {
  public error: T;

  constructor(error: T) {
    this.error = error;
  }
}

export const handleError = async <Result, ReturnError = any>(promise: Promise<Result>) => {
  try {
    const res = await promise;

    return res;
  } catch (e: unknown) {
    return new PromiseError(e as ReturnError);
  }
}

export type Prettify<T> = T extends infer O
  ? { [ K in keyof O ]: O[ K ] }
  : never;

export type EntityKind = "group" | "user";

export type Status = "online" | "offline";