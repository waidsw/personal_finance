import log from 'electron-log';
import path from 'node:path';
import { logsDir } from './paths';

export function initLogging(): typeof log {
  log.transports.file.resolvePathFn = () => path.join(logsDir(), 'main.log');
  log.transports.file.maxSize = 5 * 1024 * 1024;
  log.transports.console.level = 'debug';
  log.transports.file.level = 'info';
  return log;
}
