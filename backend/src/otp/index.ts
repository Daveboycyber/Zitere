import * as config from '../config.js';
import type { OtpProvider } from '../types/index.js';
import { ConsoleOtpProvider } from './console.js';
import { MessageCentralOtpProvider } from './messagecentral.js';

export { normaliseEmail } from './email.js';

const messageCentralEnabled =
  (config as unknown as { messageCentralEnabled?: boolean }).messageCentralEnabled ?? false;

/** Real email codes via Message Central when backend/.env.local has its keys, else codes print in the terminal. */
export const otpProvider: OtpProvider = messageCentralEnabled
  ? new MessageCentralOtpProvider()
  : new ConsoleOtpProvider();
