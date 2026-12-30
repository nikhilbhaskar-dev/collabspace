import type { RequestParamHandler, Router } from "express";
import { httpError } from "../lib/errors.js";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const requireUuid: RequestParamHandler = (_req, _res, next, value, name) => {
  next(
    UUID.test(String(value)) ? undefined : httpError(`Invalid ${name}`, 400)
  );
};

// Without this, a malformed id reaches Postgres and surfaces as a 500.
export function validateIdParams(
  router: Pick<Router, "param">,
  names: string[]
) {
  for (const name of names) router.param(name, requireUuid);
}
