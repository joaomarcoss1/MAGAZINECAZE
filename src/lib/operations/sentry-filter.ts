import type { ErrorEvent } from "@sentry/nextjs";

export const errorDataCollection = {
  userInfo: false, cookies: false, httpHeaders: false, httpBodies: [],
  urlQueryParams: false, stackFrameVariables: false, databaseQueryData: false,
};

function sourceFile(value: string | undefined) {
  const file = value?.split(/[?#]/, 1)[0];
  if (!file || file.length > 400 || !/(^|\/)(?:_next\/|\.next\/|node_modules\/|src\/)/.test(file)) return undefined;
  return file;
}

export function keepErrorStack(event: ErrorEvent): ErrorEvent | null {
  const values = event.exception?.values;
  if (!values?.length) return null;

  return {
    type: undefined, event_id: event.event_id, timestamp: event.timestamp, level: event.level, release: event.release,
    environment: event.environment, platform: event.platform,
    exception: { values: values.slice(-5).map((entry) => ({
      type: /^(?:TypeError|RangeError|ReferenceError|SyntaxError|AggregateError)$/.test(entry.type ?? "") ? entry.type : "Error",
      value: "Erro de aplicação",
      stacktrace: { frames: (entry.stacktrace?.frames ?? []).slice(-60).map((frame) => ({
        filename: sourceFile(frame.filename), abs_path: sourceFile(frame.abs_path),
        function: /^[A-Za-z0-9_$.:<>]{1,100}$/.test(frame.function ?? "") ? frame.function : undefined,
        lineno: frame.lineno, colno: frame.colno, in_app: frame.in_app,
      })) },
    })) },
    debug_meta: {
      images: event.debug_meta?.images?.flatMap((entry) => {
        if (entry.type !== "sourcemap") return [];
        const codeFile = sourceFile(entry.code_file);
        return codeFile ? [{ type: "sourcemap" as const, code_file: codeFile, debug_id: entry.debug_id }] : [];
      }),
    },
  };
}
