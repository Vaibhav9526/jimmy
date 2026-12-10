import { createHash } from "node:crypto";

interface DesktopEnvironment {
  homeDir: string;
  workspaceDir: string;
  browserProfilesDir: string;
  displayStart: number;
  preservePrimaryDisplay?: boolean;
  portStart?: number;
  bindHost?: string;
}
const DEFAULT_DESKTOP_ENV: DesktopEnvironment = {
  homeDir: "/home/jimmy",
  workspaceDir: "/home/jimmy",
  browserProfilesDir: "/home/jimmy/.browser-profiles",
  displayStart: 1,
  bindHost: "127.0.0.1",
  preservePrimaryDisplay: true,
};

export function shellQuote(value: string) {
  return `'${value.replaceAll("'", `'"'"'`)}'`;
}

function browserKeyForScreen(screenId: string) {
  return createHash("sha256").update(screenId).digest("hex").slice(0, 32);
}

export function browserProfilePathForScreen(screenId: string, env = DEFAULT_DESKTOP_ENV) {
  return `${env.browserProfilesDir}/chromium-bot-${browserKeyForScreen(screenId)}`;
}

function browserRunningFunction(profile: string, pidFile: string) {
  const flag = shellQuote(`--user-data-dir=${profile}`);
  const profileQuoted = shellQuote(profile);
  return [
    // Match the configured flag in either NUL-separated argv or Chromium's one-line
    // setproctitle. Searching for the whole flag keeps spaces and " --" inside the path.
    "  cmdline_text() {",
    "    tr '\\0' '\\n' <\"/proc/$1/cmdline\" 2>/dev/null || true",
    "  }",
    "  has_arg() {",
    '    text=$(cmdline_text "$1")',
    '    if printf \'%s\\n\' "$text" | grep -Fx -- "$2" >/dev/null; then return 0; fi',
    '    if printf \' %s \' "$text" | grep -F -- " $2 " >/dev/null; then return 0; fi',
    "    return 1",
    "  }",
    "  has_prefix() {",
    '    text=$(cmdline_text "$1")',
    "    if [ $# -ge 3 ]; then",
    '      case "$text" in',
    // biome-ignore lint/suspicious/noTemplateCurlyInString: shell parameter expansion
    '        *"$3"*) text="${text%%"$3"*}${text#*"$3"}" ;;',
    "      esac",
    "    fi",
    '    if printf \'%s\\n\' "$text" | grep -e "^$2" >/dev/null; then return 0; fi',
    '    if printf \' %s \' "$text" | grep -F -- " $2" >/dev/null; then return 0; fi',
    "    return 1",
    "  }",
    "  browser_matches() {",
    "    case \"$1\" in ''|0|*[!0-9]*) return 1 ;; esac",
    '    kill -0 "$1" 2>/dev/null || return 1',
    '    case "$(readlink "/proc/$1/exe" 2>/dev/null)" in */bash|*/dash|*/sh|*/timeout) return 1 ;; esac',
    `    if ! has_arg "$1" ${flag}; then return 1; fi`,
    // Browser.close reads --remote-debugging-port from this PID. Renderers inherit
    // --user-data-dir (and sometimes the port) but always carry --type=.
    // Drop the profile flag first so "--type=" or a port inside that path is not a flag.
    `    if ! has_prefix "$1" '--remote-debugging-port=' ${flag}; then return 1; fi`,
    `    if has_prefix "$1" '--type=' ${flag}; then return 1; fi`,
    `    mkdir -p "$(dirname ${pidFile})" 2>/dev/null || true`,
    `    printf %s "$1" >${pidFile} 2>/dev/null || true`,
    "    return 0",
    "  }",
    "browser_running() {",
    `  tracked=$(cat ${pidFile} 2>/dev/null || true)`,
    `  lock=$(readlink ${profileQuoted}/SingletonLock 2>/dev/null || true)`,
    // Pid files and SingletonLock miss the browser after a supervisor restart or a wrapper
    // whose lock does not point at the process that still has --user-data-dir.
    // biome-ignore lint/suspicious/noTemplateCurlyInString: shell parameter expansion
    '  for pid in "$tracked" "${lock##*-}"; do',
    '    if browser_matches "$pid"; then return 0; fi',
    "  done",
    "  if [ -d /proc ]; then",
    "    for proc_dir in /proc/[0-9]*; do",
    // biome-ignore lint/suspicious/noTemplateCurlyInString: shell parameter expansion
    '      pid="${proc_dir#/proc/}"',
    '      if browser_matches "$pid"; then return 0; fi',
    "    done",
    "  fi",
    "  return 1",
    "}",
  ];
}

// Browser.close flushes cookies and profile databases; SIGTERM alone can discard recent cookies.
const CLOSE_BROWSER = `import base64, json, os, socket, sys, urllib.request
pid = sys.argv[1]
profile = ''
print_port = False
for arg in sys.argv[2:]:
    if arg == '--print-port':
        print_port = True
    elif not profile:
        profile = arg
data = open('/proc/' + pid + '/cmdline', 'rb').read().replace(b'\\0', b' ')
if profile:
    data = data.replace(b'--user-data-dir=' + profile.encode(), b' ', 1)
key = b'--remote-debugging-port='
start = len(data)
port = None
while True:
    start = data.rfind(key, 0, start)
    if start < 0:
        break
    if start == 0 or data[start - 1:start] == b' ':
        digits = bytearray()
        index = start + len(key)
        while index < len(data) and 48 <= data[index] <= 57:
            digits.append(data[index])
            index += 1
        if digits:
            port = int(digits)
            break
if port is None:
    raise SystemExit(1)
if print_port:
    print(port)
    raise SystemExit(0)
with urllib.request.urlopen('http://127.0.0.1:' + str(port) + '/json/version', timeout=2) as response:
    endpoint = json.load(response)['webSocketDebuggerUrl']
path = '/' + endpoint.split('/', 3)[3]
with socket.create_connection(('127.0.0.1', port), timeout=2) as connection:
    key = base64.b64encode(os.urandom(16)).decode()
    connection.sendall(('GET ' + path + ' HTTP/1.1\\r\\nHost: 127.0.0.1:' + str(port) + '\\r\\nUpgrade: websocket\\r\\nConnection: Upgrade\\r\\nSec-WebSocket-Key: ' + key + '\\r\\nSec-WebSocket-Version: 13\\r\\n\\r\\n').encode())
    response = b''
    while b'\\r\\n\\r\\n' not in response:
        chunk = connection.recv(4096)
        if not chunk: raise RuntimeError('browser debugger disconnected')
        response += chunk
    if b' 101 ' not in response.split(b'\\r\\n')[0]: raise RuntimeError('browser debugger rejected connection')
    payload = b'{"id":1,"method":"Browser.close"}'
    mask = os.urandom(4)
    connection.sendall(bytes([0x81, 0x80 | len(payload)]) + mask + bytes(value ^ mask[index % 4] for index, value in enumerate(payload)))
    connection.recv(4096)
`;

/** Exit status of a browser stop that found a browser open on the profile again. */
const BROWSER_STILL_RUNNING_EXIT = 76;
/** Close one Chromium profile with Browser.close, then SIGTERM, before a checkpoint copies it. */
function stopBrowserProfileCommand(profile: string, pidFile: string) {
  return [
    ...browserRunningFunction(profile, pidFile),
    `if browser_running; then`,
    `  python3 -I -c ${shellQuote(CLOSE_BROWSER)} "$pid" ${shellQuote(profile)} >/dev/null 2>&1 || true`,
    `  for i in $(seq 1 40); do browser_matches "$pid" || break; sleep 0.25; done`,
    `  if browser_matches "$pid"; then kill "$pid" 2>/dev/null || true; for i in $(seq 1 40); do browser_matches "$pid" || break; sleep 0.25; done; fi`,
    `  browser_matches "$pid" && kill -KILL "$pid" 2>/dev/null || true`,
    `fi`,
    // A supervisor may have replaced the selected PID while it was closing.
    // Rediscover once before removing lock state rather than on every close poll.
    `if browser_running; then echo 'browser still running' >&2; exit ${BROWSER_STILL_RUNNING_EXIT}; fi`,
    `rm -f ${pidFile}`,
    `rm -f ${shellQuote(profile)}/SingletonLock ${shellQuote(profile)}/SingletonCookie ${shellQuote(profile)}/SingletonSocket`,
  ].join("\n");
}

function stopProfileDirectoriesCommand(profileList: string) {
  const placeholder = "JIMMY_INTERNAL_PROFILE";
  const stop = stopBrowserProfileCommand(placeholder, '"$pid_file"')
    .replaceAll(shellQuote(`--user-data-dir=${placeholder}`), '"--user-data-dir=$profile"')
    .replaceAll(shellQuote(placeholder), '"$profile"');
  return [
    "set -eu",
    "failed=0",
    "running=0",
    "mkdir -p /tmp/jimmy",
    `for profile in ${profileList}; do`,
    '  [ -d "$profile" ] || continue',
    '  case "$profile" in',
    // biome-ignore lint/suspicious/noTemplateCurlyInString: shell parameter expansion
    "    */chromium-bot-*) hash=${profile##*chromium-bot-} ;;",
    '    *) hash=$(basename -- "$profile") ;;',
    "  esac",
    '  pid_file="/tmp/jimmy/browser-pid-$hash"',
    `  bash -eu -c ${shellQuote(`profile=$1; pid_file=$2;\n${stop}`)} desktop "$profile" "$pid_file" || { [ "$?" -eq ${BROWSER_STILL_RUNNING_EXIT} ] && running=1 || failed=1; }`,
    "done",
    '[ "$failed" -eq 0 ] || exit 1',
    `[ "$running" -eq 0 ] || exit ${BROWSER_STILL_RUNNING_EXIT}`,
  ].join("\n");
}

/**
 * Close every durable Chromium profile before Docker stops the container.
 * Screen assignments live only in the supervisor process, and PID 1 exits as soon as Xvfb
 * dies, so a stop that skips Browser.close SIGKILLs Chrome before cookie databases flush.
 */
export function quiesceBrowserProfilesCommand(env = DEFAULT_DESKTOP_ENV) {
  const root = shellQuote(env.browserProfilesDir);
  return stopProfileDirectoriesCommand(
    `${root}/chromium ${root}/chromium-bot-* ${root}/chromium-screen-*`,
  );
}
