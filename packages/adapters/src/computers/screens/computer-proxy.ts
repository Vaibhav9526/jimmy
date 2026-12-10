/**
 * Optional outbound proxy for the browser on bot computers.
 *
 * JIMMY_COMPUTER_PROXY names an upstream proxy, with or without credentials:
 *   http://user:pass@proxy.example.com:8080
 *   socks5://user:pass@proxy.example.com:1080
 *
 * Chrome cannot send proxy credentials from policy, so each computer runs tinyproxy on
 * loopback. It forwards to the upstream with the credentials, and a managed Chrome policy points
 * the browser at it. The credentials reach the computer only through the prepare command's
 * environment and a root-only config file, so they stay out of command lines and logs. They are
 * not secret from the computer's users: bot commands run as root, so anyone who can use a bot
 * can read them. The docs tell operators to use a dedicated, usage-capped proxy login.
 */

export const COMPUTER_PROXY_ENV = "JIMMY_COMPUTER_PROXY";
export const COMPUTER_PROXY_PORT = 18_080;

export interface ComputerProxy {
  type: "http" | "socks5" | "socks4";
  host: string;
  port: number;
  username?: string;
  password?: string;
}
