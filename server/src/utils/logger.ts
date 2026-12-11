const REDACT_PATTERNS: RegExp[] = [
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]*/g, // JWT
  /(api[_-]?key|service[_-]?role|password|secret)["\s:=]+["']?[^\s"',}]{6,}/gi,
];

function redact(value: string): string {
  let result = value;
  for (const pattern of REDACT_PATTERNS) {
    result = result.replace(pattern, '[REDACTED]');
  }
  return result;
}

function format(level: string, message: string, meta?: unknown): string {
  const ts = new Date().toISOString();
  const safe = redact(message);
  const metaStr = meta !== undefined ? ` ${redact(JSON.stringify(meta))}` : '';
  return `[${ts}] [${level}]${metaStr} ${safe}`;
}

export const logger = {
  info: (msg: string, meta?: unknown) => console.log(format('INFO', msg, meta)),
  warn: (msg: string, meta?: unknown) => console.warn(format('WARN', msg, meta)),
  error: (msg: string, meta?: unknown) => console.error(format('ERROR', msg, meta)),
};
